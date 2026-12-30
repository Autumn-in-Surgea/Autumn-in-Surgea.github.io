import { describe, expect, it } from "vitest";
import {
  ACTIVE_TECHNOLOGIES, BUILDINGS, TECHNOLOGIES, UNITS, applyAction, canApplyAction, getBuildingCost,
  getNavalUpgradeOrderCost, getRecoveryAmount, getTechCost, getTrainingOrderCost, getUpcomingIncome, tileAt,
  type Action, type GameState,
} from "../../src/game";
import {
  closeTideRound, inspiration, tideAdjustment, tideEffects, tideForecast, tideGrant, tideMaskLimit, tideRadii, tideWarThresholds, worldTide,
} from "../../src/game/rules/tides";
import { advanceCampaign, getCampaignIncome } from "../../src/game/story/campaign";
import { createEditorDraft } from "../../src/game/map/editorDraft";
import { deserializeGame, readTurnUndo, serializeGame } from "../../src/store/save";
import type { NationId } from "../../src/nations/types";
import { addUnit, newGame } from "./helpers";

const start = (civilization: NationId = "imperia") => newGame({scenario: "story", civilization, quickMode: false});
function play(s: GameState, action: Action) {
  const {ok, error, state} = applyAction(s, action);
  expect(ok, error).toBe(true);
  return state;
}
function tick(s: GameState, pending = 0) {
  s.tides!.pending |= pending;
  closeTideRound(s);
  s.round++;
}
function fullRound(s: GameState) {
  for (let i=0; i<s.players.length; i++) s = play(s, {type:"END_TURN"});
  return s;
}
function pushed(id: NationId, mask = 5) {
  const s = start(id);
  tick(s,mask);
  tick(s);
  return s;
}
const normal = (s: GameState) => ({...s, tides:undefined});

describe("圆盘、潮历和公报", () => {
  it("开局温床，随机趋势每十二轮换向，不靠时钟指定相位或强行出圈", () => {
    const s = start(), angles = new Set<number>();
    expect(worldTide(s)).toMatchObject({x:0,y:0,phase:"cradle",steps:[]});
    for (let n=1;n<=120;n++) {
      const current = worldTide(s);
      angles.add(current.trend!);
      expect(current.amp).toBeLessThan(tideRadii.cradle);
      expect(current.phase).toBe("cradle");
      const locked = worldTide(s,1);
      if (n%12) expect(locked.trend).toBe(current.trend);
      else expect(locked.trend).not.toBe(current.trend);
      if (n%12===11) expect(worldTide(s,2).trend).toBeNull();
      tick(s);
      expect(worldTide(s)).toEqual(locked);
      expect(locked.baseX).toBe(current.x);
      expect(locked.baseY).toBe(current.y);
    }
    expect(angles.size).toBe(10);
    expect(worldTide(start()).trend).toBe([...angles][0]);
  });

  it("只有换轮才推进，缔约和互设使馆不改变本轮或锁定的下一轮，余波减半", () => {
    let s = start();
    const before = [0,1,2].map(i=>worldTide(s,i));
    for (const p of s.players.slice(0,2)) {
      p.technologies = TECHNOLOGIES.map(t=>t.id);
      p.resources = 100;
      p.embassies = []; p.peaceOffers = []; p.peaceWith = [];
    }
    s = play(s,{type:"PEACE",targetPlayer:1});
    s = play(s,{type:"EMBASSY",targetPlayer:1});
    expect(s.tides!.pending).toBe(0);
    s = play(s,{type:"END_TURN"});
    s = play(s,{type:"PEACE",targetPlayer:0});
    s = play(s,{type:"EMBASSY",targetPlayer:0});
    expect(s.tides!.pending).toBe(5);
    expect([0,1,2].map(i=>worldTide(s,i))).toEqual(before);
    for(let i=1;i<s.players.length;i++) s=play(s,{type:"END_TURN"});
    expect(worldTide(s)).toEqual(before[1]);
    expect(worldTide(s,1)).toMatchObject({round:3,phase:"wilds",strong:false});
    expect(worldTide(s,1).steps.map(step=>step.label)).toEqual(["回落","自然推力","互设使馆","缔结和约"]);
    expect(worldTide(s,2).steps.filter(step=>step.echo)).toMatchObject([{dx:-1,echo:true},{dy:-1,echo:true}]);
    const next = fullRound(s);
    expect(worldTide(next)).toEqual(worldTide(s,1));
    expect(worldTide(next,1)).toEqual(worldTide(s,2));
    expect(worldTide(next,2).steps.map(p=>p.label)).toEqual(["回落","自然推力"]);
  });

  it("同类只推一次，反向抵消，首都在轮末收复不计入，公报只触发一次", () => {
    const s = start();
    const capital = s.cities.find(c=>c.capitalOf===1)!;
    s.tides!.taken[1] = 1;
    tick(s, 1|2);
    expect(worldTide(s,1).steps.slice(-1)).toEqual([{label:"互设使馆、奇观揭幕抵消",dx:0,dy:0,echo:false}]);
    s.tides!.taken[1] = 1;
    capital.owner = 0;
    tick(s);
    expect(worldTide(s,1).steps.at(-1)).toMatchObject({label:"首都易手",dy:2});
    s.tides!.taken[1] = 0;
    capital.owner = 1;
    tick(s);
    expect(worldTide(s,1).steps.slice(-1)).toEqual([{label:"首都易手",dy:1,dx:0,echo:true}]);
    advanceCampaign(s);
    expect(s.tides!.pending).toBe(32);
    tick(s);
    advanceCampaign(s);
    expect(s.tides!.pending).toBe(0);
    expect(worldTide(s,1).steps.at(-1)).toMatchObject({label:"各自校时",dx:2});
  });

  it("同一时刻同一趋势，世界事件仍能把真实落点推入四个不同象限，余波后继续保留差异", () => {
    const paths = [5,6,10,9].map(mask=>pushed("ida",mask));
    expect(new Set(paths.map(s=>worldTide(s).trend)).size).toBe(1);
    expect(paths.map(s=>worldTide(s).phase)).toEqual(["wilds","home","forest","mountain"]);
    for (const s of paths) {
      const point = worldTide(s);
      expect(worldTide(s,1)).toMatchObject({baseX:point.x,baseY:point.y});
      tick(s); tick(s);
      expect(worldTide(s).steps.every(step=>!step.echo)).toBe(true);
      expect(worldTide(s).phase).toBe(point.phase);
    }
  });

  it("毁约、研究和交战强度入账，单国研究和同一对重复毁约不会刷出推力", () => {
    let s = start();
    const partner = s.players[0].peaceWith[0];
    s = play(s,{type:"BREAK_PEACE",targetPlayer:partner});
    expect(s.tides!.pending).toBe(1<<10);
    s.tides!.researchers=1;
    tick(s);
    expect(worldTide(s,1).steps.at(-1)).toMatchObject({label:"撕毁和约",dy:2});
    s.players[0].peaceWith.push(partner);
    s.players[partner].peaceWith.push(0);
    s = play(s,{type:"BREAK_PEACE",targetPlayer:partner});
    expect(s.tides!.pending).toBe(0);
    s.tides!.researchers=7;
    s.tides!.clashes=6;
    tick(s);
    expect(worldTide(s,1).steps.map(e=>e.label)).toEqual(expect.arrayContaining(["多国研讨","战火蔓延（同向衰减）"]));
    tick(s);
    expect(worldTide(s,1).steps.at(-1)!.label).toContain("战事降温");
  });

  it("研讨与奇观都有世界冷却，冲突升降只计主动攻击，余波不继承倍率", () => {
    const s = start();
    const sequence = [];
    for (let i=0; i<7; i++) {
      s.tides!.researchers = 7;
      tick(s,2);
      sequence.push(s.tides!.pages.at(-1)!.main);
    }
    expect(sequence).toEqual([2050,0,0,2,2048,0,2]);
    const a=start();
    tick(a,8);
    tick(a,4);
    expect(worldTide(a,1).steps.at(-1)).toMatchObject({label:"缔结和约（逆流）",dy:-4});
    tick(a);
    expect(worldTide(a,1).steps.at(-1)).toMatchObject({label:"缔结和约",dy:-1,echo:true});
  });

  it("战火按地图规模和上轮差值触发，维持相同交战强度不重复推动", () => {
    const s = start();
    expect(tideWarThresholds(s)).toEqual({rise:3,fall:2});
    expect(tideWarThresholds({...s,cities:s.cities.slice(0,12)})).toEqual({rise:1,fall:1});
    const events = [2,5,5,4,2].map(clashes => {
      s.tides!.clashes = clashes;
      tick(s);
      return s.tides!.pages.at(-1)!.main;
    });
    expect(events).toEqual([0,1<<12,0,0,1<<13]);
  });

  it("旧版已发布的两轮不变，下一张潮历承接旧落点，存读后仍保持连续", () => {
    const s = start();
    s.tides!.pages=[1,2].map(round=>({round,main:0,echo:0,breakout:false}));
    const restored=deserializeGame(serializeGame(s));
    const locked=worldTide(restored,1);
    expect(locked).toMatchObject({legacy:true,x:-2.26,y:-2.26});
    tick(restored);
    const next=deserializeGame(serializeGame(restored));
    expect(worldTide(next)).toEqual(locked);
    expect(worldTide(next,1)).toMatchObject({legacy:false,baseX:locked.x,baseY:locked.y});
  });
});

describe("国情与实际结算", () => {
  it("五国公平局只使用潮汐能力，休养、排程、留时的税收与下一轮实收一致", () => {
    let s = newGame({civilization:"imperia",aiCount:4,scenario:"fair",mapType:"dryland",size:16});
    const id = (nation: NationId) => s.players.find(p=>p.civilization===nation)!.id;
    expect(s.story).toBeUndefined();
    expect(getCampaignIncome(s,0)).toBe(0);
    expect(getCampaignIncome(s,id("rina"))).toBe(0);
    expect(getUpcomingIncome(s,id("determia")).grant).toBe(3);
    s.tides!.pending = 5;
    s = fullRound(s);
    expect(getCampaignIncome(s,id("determia"))).toBe(3);
    expect(getCampaignIncome(s,id("determia"),1)).toBe(0);
    expect(getUpcomingIncome(s,0).grant).toBe(8);
    expect(getUpcomingIncome(s,id("nosta")).grant).toBe(0);
    const expected = getUpcomingIncome(s,0).total;
    const received = s.players[0].stats.resourcesEarned;
    const paid = fullRound(deserializeGame(serializeGame(s)));
    // The last four seats collect at the start of their own turns.
    expect(paid.players[0].stats.resourcesEarned-received).toBe(expected);
    expect(getUpcomingIncome(paid,id("nosta")).grant).toBe(5);
    expect(tideEffects(paid,id("nosta")).detail).toContain("换相 +5 星");
    expect(getCampaignIncome(paid,id("ida"))).toBe(-4);
    expect(getCampaignIncome(paid,0,1)).toBe(0);
    expect(getCampaignIncome(paid,id("nosta"),1)).toBe(0);
    expect(getCampaignIncome(paid,id("determia"),1)).toBe(3);
    expect(deserializeGame(serializeGame(paid)).tides).toEqual(paid.tides);
  });

  it("公平局帝国在温床期末收取颁历收入，艾达按本局激情税率结算", () => {
    const s = newGame({civilization:"imperia",aiCount:4,scenario:"fair"});
    tick(s);
    expect(worldTide(s,1).phase).toBe("cradle");
    expect(getUpcomingIncome(s,0).grant).toBe(8);
    tick(s,10);
    expect(tideGrant(s,0)).toBe(8);
    expect(tideGrant(s,0,1)).toBe(0);
    expect(inspiration(s,1)).toBe(7);
  });

  it("隔潮按潮相判断排程，等级变化不会中断同相收入", () => {
    const s = newGame({civilization:"determia",aiCount:4,scenario:"fair"});
    tick(s,5);
    tick(s,5);
    expect(worldTide(s)).toMatchObject({phase:"wilds",strong:false});
    expect(worldTide(s,1)).toMatchObject({phase:"wilds",strong:true});
    expect(tideEffects(s,0,1).strong).toBe(false);
    expect(getUpcomingIncome(s,0).grant).toBe(3);
    tick(s,5);
    expect(tideGrant(s,0)).toBe(3);
    expect(getUpcomingIncome(s,0).grant).toBe(3);
  });

  it("公平局铃亚在故园的陆地设施和港桥共用建设折扣", () => {
    const s = newGame({civilization:"rina",scenario:"fair"});
    tick(s,6);
    tick(s);
    expect(tideEffects(s,0)).toMatchObject({local:"home",bonus:"build",malus:"research",positive:2});
    for (const b of ["port","bridge","farm"] as const)
      expect(getBuildingCost(s,0,b)).toBe(Math.floor(BUILDINGS[b].cost / 2));
    s.tides!.players[0].positiveUsed = 2;
    for (const b of ["port","bridge","farm"] as const)
      expect(getBuildingCost(s,0,b)).toBe(BUILDINGS[b].cost);
  });

  it("接收中立村庄推动感性，全球每四轮只计一次，保存后继续冷却", () => {
    let s = newGame({civilization:"imperia",aiCount:4,scenario:"fair",mapType:"dryland",size:16});
    const village = s.cities.find(c=>c.owner===null)!;
    s = fullRound(s);
    const unit = s.units.find(u=>u.owner===0)!;
    Object.assign(unit,{x:village.x,y:village.y,capturedTurn:1});
    s = play(s,{type:"CAPTURE",unitId:unit.id});
    const expansion = 1<<14;
    expect(s.tides!.pending).toBe(expansion);
    s = deserializeGame(serializeGame(fullRound(s)));
    expect(worldTide(s,1).steps.at(-1)).toMatchObject({label:"开拓村庄",dx:2});
    const earlier = s.tides!.lastVillage;
    for (let n=1;n<=4;n++) {
      tick(s,expansion);
      expect(s.tides!.pages.at(-1)!.main).toBe(n===4 ? expansion : 0);
      expect(s.tides!.lastVillage).toBe(n===4 ? earlier!+4 : earlier);
    }
  });

  it("读入旧公平地图不补发潮汐，新的自由局也保持旧经济", () => {
    const old = normal(newGame({size:32,civilization:"rina"}));
    const game = deserializeGame(serializeGame(old));
    expect(game.options.size).toBe(32);
    expect(fullRound(game).tides).toBeUndefined();
    expect(newGame({scenario:"free",civilization:"ida"}).tides).toBeUndefined();
    expect(canApplyAction(game,{type:"TIDE_FORECAST",phase:"cradle"})).toBe(false);
  });

  it("公平局听潮命中实收 13 星，预报本身只扣一次 3 星", () => {
    const s = newGame({scenario:"fair",civilization:"rina",aiCount:4,size:16});
    const bet = play(s,{type:"TIDE_FORECAST",phase:"cradle"});
    expect(bet.players[0].resources).toBe(s.players[0].resources - 3);
    const next = fullRound(bet);
    expect(getUpcomingIncome(next,0).forecast).toBe(13);
    expect(fullRound(next).players[0].resources - fullRound(fullRound(s)).players[0].resources).toBe(10);
  });

  it("帝国顺势和诺斯塔换相按锁定结果发放，诺斯塔失守丰化后不再领取", () => {
    for (const nation of ["imperia","nosta"] as const) {
      const s = start(nation);
      const value = nation === "imperia" ? 5 : 6;
      expect(tideGrant(s,0)).toBe(0);
      expect(getUpcomingIncome(s,0).grant).toBe(0);
      tick(s,5);
      expect(getUpcomingIncome(s,0).grant).toBe(value);
      const regular = structuredClone(s);
      regular.tides!.pages.at(-1)!.main = 0;
      const paid = fullRound(s);
      const control = fullRound(regular);
      expect(paid.players[0].resources-control.players[0].resources).toBe(value);
      if (nation === "nosta") {
        expect(getUpcomingIncome(paid,0).grant).toBe(0);
        s.cities.find(c=>c.capitalOf===0)!.owner = 1;
        expect(getUpcomingIncome(s,0).grant).toBe(0);
      } else {
        expect(tideEffects(paid).detail).toContain("休养");
        expect(tideEffects(paid,0,1).detail).toContain("守成");
      }
    }
  });

  it("五国的四套修正互异，诺斯塔慢一轮，帝国期末顺势减免", () => {
    const boards = [5,6,10,9].map(mask=>pushed("imperia",mask));
    for (const p of boards[0].players) {
      const profiles = boards.map(s=>tideEffects(s,p.id,p.civilization==="nosta"?1:0));
      expect(new Set(profiles.map(t=>t.bonus)).size).toBe(4);
      expect(new Set(profiles.map(t=>t.malus)).size).toBe(4);
      expect(profiles.every(t=>t.bonus!==t.malus)).toBe(true);
    }
    const s=boards[0];
    const n = s.players.find(p=>p.civilization==="nosta")!.id;
    expect(tideEffects(s,0)).toMatchObject({local:"wilds",positive:3,negative:0});
    expect(tideEffects(s,n).local).toBe("cradle");
    expect(tideEffects(s,n,1).local).toBe("wilds");
  });

  it("Ⅱ 级增加次数，狄忒弥亚按Ⅰ 级，隔潮同时移除两面，冷却完整三轮", () => {
    let s=start("determia");
    tick(s,5); tick(s,5); tick(s);
    const other=s.players.find(p=>p.civilization==="rina")!.id;
    expect(tideEffects(s,other)).toMatchObject({positive:3,negative:2,strong:true});
    expect(tideEffects(s)).toMatchObject({positive:2,negative:1,strong:false});
    const act = {type:"TIDE_INSULATE"} as const;
    s = play(s,act);
    expect(tideEffects(s)).toMatchObject({positive:0,negative:0});
    expect(tideEffects(s,0,0,true).positive).toBe(2);
    expect(tideAdjustment(s,0,"train")).toBe(0);
    for(let i=0;i<3;i++){expect(canApplyAction(s,act)).toBe(false);tick(s)}
    expect(canApplyAction(s,act)).toBe(true);
  });

  it("艾达按激情、麻木和温床收税，旧档沿用奇偶轮", () => {
    const s = start("ida");
    expect(getCampaignIncome(s,0)).toBe(3);
    const old = deserializeGame(serializeGame(normal(s)));
    expect(getCampaignIncome(old,0)).toBe(3);
    expect(inspiration(old,1)).toBe(-1);
    expect(inspiration(pushed("ida",5))).toBe(-4);
    expect(tideEffects(s)).toMatchObject({positive:0,negative:0});
    tick(s,10);
    expect(getUpcomingIncome(s,0).campaign).toBe(8);
    tick(s);
    expect(getCampaignIncome(s,0)).toBe(8);
    expect(newGame().tides).toBeUndefined();
    expect(createEditorDraft("story").tides).toBeUndefined();
  });

  it("预报付费、封存、撤销记录及读档均一致，两轮后仅命中者获得返款", () => {
    const s=start("rina");
    const bet = {type:"TIDE_FORECAST",phase:"cradle"} as const;
    const hit=play(s,bet),miss=play(s,{...bet,phase:"home"});
    expect(hit.players[0].resources).toBe(s.players[0].resources-tideForecast.stake);
    expect(canApplyAction(hit,bet)).toBe(false);
    const raw=serializeGame(hit,[],undefined,s);
    const restored=deserializeGame(raw);
    const previous=readTurnUndo(restored,JSON.parse(raw).undo) as GameState;
    expect(canApplyAction(previous,bet)).toBe(true);
    expect(restored.tides).toEqual(hit.tides);
    expect(getUpcomingIncome(restored,0).forecast).toBe(0);
    const locked=fullRound(restored);
    expect(getUpcomingIncome(locked,0).forecast).toBe(tideForecast.reward);
    expect(canApplyAction(locked,bet)).toBe(false);
    const a=fullRound(locked),b=fullRound(fullRound(miss));
    expect(getUpcomingIncome(a,0).forecast).toBe(0);
    expect(canApplyAction(a,bet)).toBe(true);
    expect(getUpcomingIncome(a,0).total).toBe(getUpcomingIncome(b,0).total);
    expect(a.players[0].resources-b.players[0].resources).toBe(tideForecast.reward);
    expect(tideEffects(a).detail).toContain("命中");
    expect(fullRound(a).tides!.players[0].forecasts).toHaveLength(0);
    expect(canApplyAction(start("ida"),bet)).toBe(false);
  });

  it("训练预览和下单一致，改单沿用修正，原轮取消退回实付与次数", () => {
    const s=pushed("determia");
    s.players[0].technologies=TECHNOLOGIES.map(t=>t.id);
    s.players[0].resources=100;
    const c=s.cities.find(c=>c.owner===0 && canApplyAction(s,{type:"TRAIN",cityId:c.id,unitType:"rider"}))!;
    const a={type:"TRAIN",cityId:c.id,unitType:"rider"} as const;
    expect(getTrainingOrderCost(s,c,a.unitType)).toBe(UNITS.rider.cost+1);
    const ordered=play(s,a);
    expect(ordered.players[0].resources).toBe(96);
    expect(canApplyAction(ordered,{type:"TIDE_INSULATE"})).toBe(false);
    const changed=play(ordered,{...a,unitType:"catapult"});
    expect(changed.players[0].resources).toBe(100-Math.ceil(UNITS.catapult.cost*1.3));
    const back=play(changed,{type:"CANCEL_TRAINING",cityId:c.id});
    expect(back.players[0].resources).toBe(100);
    expect(tideEffects(back).negative).toBe(1);
    expect(play(back,a).players[0].resources).toBe(96);
  });

  it("改装加价可以存读，撤销改装后仍受潮汐，铃亚故园仅减港桥费用", () => {
    const s=pushed("rina");
    s.players[0].technologies=TECHNOLOGIES.map(t=>t.id);
    s.players[0].resources=100;
    const port=s.tiles.find(t=>t.owner===0 && t.building==="port" && !s.units.some(u=>tileAt(s,u)===t))!;
    const raft=addUnit(s,0,"raft",port.x,port.y);
    raft.carried={type:"warrior",maxHp:10,veteran:false,kills:0};
    const a={type:"UPGRADE_NAVAL",unitId:raft.id,unitType:"bomber"} as const;
    expect(getNavalUpgradeOrderCost(s,raft,"bomber")).toBe(20);
    const ordered=deserializeGame(serializeGame(play(s,a)));
    expect(ordered.players[0].resources).toBe(80);
    const back=play(ordered,{type:"CANCEL_NAVAL_UPGRADE",unitId:raft.id});
    expect(play(back,a).players[0].resources).toBe(80);
    const home=pushed("rina",6);
    for (const b of ["port","bridge"] as const) expect(getBuildingCost(home,0,b)).toBe(Math.floor(BUILDINGS[b].cost/2));
    expect(getBuildingCost(home,0,"farm")).toBe(BUILDINGS.farm.cost);
  });

  it("研究、工程和休整各自按实耗扣次数，免费奇观只产生世界波动", () => {
    let s=pushed("imperia");
    s.players[0].resources=200;
    const techId=ACTIVE_TECHNOLOGIES.find(t=>canApplyAction(s,{type:"RESEARCH",techId:t.id}))!.id;
    const cost=getTechCost(s,0,techId);
    expect(cost).toBe(Math.floor(getTechCost(normal(s),0,techId)/2));
    const paid=play(s,{type:"RESEARCH",techId});
    expect(paid.players[0].resources).toBe(200-cost);
    expect(tideEffects(paid).positive).toBe(2);
    s=pushed("determia");
    s.players[0].resources=200;
    s.players[0].technologies=TECHNOLOGIES.map(t=>t.id);
    const works=s.tiles.find(t=>canApplyAction(s,{type:"BUILD",tileId:t.id,building:"emperorTomb"}))!;
    s=play(s,{type:"BUILD",tileId:works.id,building:"emperorTomb"});
    expect(s.tides!.pending).toBe(2);
    expect(tideEffects(s).positive).toBe(2);
    const land=s.tiles.find(t=>t.owner===0 && t.terrain==="plain" && !t.cityId && !t.building &&
      !t.ruin && s.players[0].visible.includes(t.id) && !s.units.some(u=>tileAt(s,u)===t))!;
    land.terrain="forest";
    land.resource=null;
    s=play(s,{type:"BUILD",tileId:land.id,building:"lumberHut"});
    expect(s.players[0].resources).toBe(200-Math.floor(BUILDINGS.lumberHut.cost/2));
    expect(tideEffects(s).positive).toBe(1);
    s=pushed("ida");
    const u=s.units.find(u=>u.owner===0 && tileAt(s,u).owner===0)!;
    u.hp=u.maxHp-8;
    expect(getRecoveryAmount(s,u)).toBe(7);
    const healed=play(s,{type:"HEAL",unitId:u.id});
    expect(healed.units.find(t=>t.id===u.id)!.hp).toBe(u.hp+7);
    expect(tideEffects(healed).positive).toBe(1);
  });

  it("拒绝越界潮历、伪造的预报、错误国家和损坏的占领记录", () => {
    const s=start();
    const original=s.tides!;
    for (const corrupt of [
      {...original,pending:tideMaskLimit}, {...original,embassies:[5]}, {...original,pages:[]},
      {...original,researchers:1<<s.players.length}, {...original,clashes:-1}, {...original,previousClashes:2.5},
      {...original,lastResearch:1}, {...original,lastWonder:2}, {...original,ruptures:[5]},
      {...original,pages:[original.pages[0],{...original.pages[1],from:[2,2]}]},
      {...original,taken:{"__not_an_id":0}}, {...original,players:[]},
      {...original,pages:[original.pages[0],{...original.pages[1],round:4}]},
      {...original,players:[{...original.players[0],forecasts:[{round:3,phase:"home"}]},...original.players.slice(1)]},
    ]) {
      expect(()=>deserializeGame(JSON.stringify({format:"autumn-v2",game:{...s,tides:corrupt}}))).toThrow(/潮汐/);
    }
  });
});
