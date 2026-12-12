import { describe, expect, it } from "vitest";
import {
  applyAction, getCityBaseIncome, getCityIncome, getIncome, getReachableTiles, getTechCost, unitAt,
  validateAction, type GameState,
} from "../../src/game";
import { getCityControl, getDivertedIncome } from "../../src/game/story/control";
import { getCampaignView } from "../../src/game/story/campaign";
import { affectsHomeFront } from "../../src/store/actionPlayback";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { addUnit, newGame } from "./helpers";

const start = () => newGame({ scenario: "story", civilization: "imperia", quickMode: true });
const town = (s: GameState, name = "镜川") => s.cities.find(c => c.name === name)!;
const view = (s: GameState, name?: string) => getCityControl(s, town(s, name))!;
function pass(s: GameState) {
  const result = applyAction(s, { type: "END_TURN" });
  expect(result.ok, result.error).toBe(true);
  return result.state;
}
function nextRound(s: GameState) {
  let next = pass(s);
  while (next.currentPlayer !== 0) next = pass(next);
  return next;
}
function deploy(s: GameState, name: string, player: number) {
  const c = town(s, name);
  const spot = c.territory.map(i => s.tiles[i]).find(t => !t.cityId && !unitAt(s, t) &&
    (t.terrain === "plain" || t.terrain === "forest"))!;
  return addUnit(s, player, "warrior", spot.x, spot.y);
}

describe("城市控制与税款", () => {
  it.each(["望川", "石渠", "海陵", "砂屿", "镜川"])("%s 不靠地名或国别也能失联，敌方实际增加收入", name => {
    let s = start();
    const c = town(s, name);
    const id = s.players.find(p => p.id !== c.owner && !p.peaceWith.includes(c.owner!))!.id;
    const unit = deploy(s, name, id);
    expect(view(s, name)).toMatchObject({ value: 85, pressure: id, recipient: null, tax: 0 });
    const cost = getTechCost(s, c.owner!, "hunting");
    const one = pass(s);
    expect(view(one, name).value).toBe(85);
    s = nextRound(one);
    for (let i = 0; i < 4 && view(s, name).value >= 30; i++) s = nextRound(s);
    const base = getCityBaseIncome(s, c.id);
    expect(base).toBeGreaterThan(0);
    expect(view(s, name)).toMatchObject({ value: expect.any(Number), recipient: id, tax: base });
    expect(view(s, name).value).toBeLessThan(30);
    expect(town(s,name).owner).toBe(c.owner);
    expect(getTechCost(s, c.owner!, "hunting")).toBeLessThanOrEqual(cost);
    expect(getCityIncome(s, c.id)).toBe(0);
    expect(getDivertedIncome(s, id)).toBe(base);
    const before = getIncome(s, id);
    const loaded = deserializeGame(serializeGame(s));
    expect(view(loaded,name)).toEqual(view(s,name));
    expect(getCampaignView(loaded,id)!.history.some(e => e.text.includes(name) && e.text.includes("截税"))).toBe(true);
    loaded.units = loaded.units.filter(u => u.id !== unit.id);
    expect(getIncome(loaded,id)).toBe(before - base);
    expect(getDivertedIncome(loaded,id)).toBe(0);
    expect(getCityIncome(loaded,c.id)).toBe(0);
  });

  it("动摇只分走差额，失联截走全税，守军进驻即停，逐轮恢复", () => {
    let s = start();
    const c = town(s), id = 1;
    c.incomeBonus = 1;
    deploy(s,c.name,id);
    s = nextRound(s);
    expect(view(s)).toMatchObject({ value:55, tax:2, recipient:id });
    expect(getCityIncome(s,c.id)).toBe(1);
    expect(getCityBaseIncome(s,c.id)).toBe(3);
    const before = s.players[id].resources;
    const received = pass(s);
    expect(received.players[id].resources - before).toBe(getIncome(received,id));
    s = nextRound(received);
    expect(view(s)).toMatchObject({ value:25, tax:3, recipient:id });
    s.currentPlayer = c.owner!;
    expect(validateAction(s,{type:"TRAIN",cityId:c.id,unitType:"defender"})).toContain("失联");
    const guard = applyAction(s, { type:"TRAIN",cityId:c.id,unitType:"warrior" });
    expect(guard.ok,guard.error).toBe(true);
    s = guard.state;
    expect(town(s).control!.recipient).toBeNull();
    expect(view(s)).toMatchObject({ delta:15, tax:0, pressure:null });
    expect(getCityIncome(nextRound(s),c.id)).toBe(1);
    expect(getCityIncome(nextRound(nextRound(nextRound(s))),c.id)).toBe(3);
  });

  it("撤出后不能在同一轮重新索税，议和也会清除旧税权", () => {
    let s = start();
    const c = town(s), id = 1;
    const guest = deploy(s,c.name,id);
    s = pass(nextRound(s));
    const outside = getReachableTiles(s,guest.id).find(i => !c.territory.includes(i))!;
    const move = applyAction(s, { type:"MOVE", unitId:guest.id, to:outside });
    expect(move.ok, move.error).toBe(true);
    expect(town(move.state).control!.recipient).toBeNull();
    deploy(move.state,c.name,id);
    expect(view(move.state)).toMatchObject({ pressure:id, tax:0, recipient:null });
    s.players[id].peaceOffers.push(c.owner!);
    const treaty = applyAction(s, {type:"PEACE", targetPlayer:c.owner!});
    expect(treaty.ok,treaty.error).toBe(true);
    expect(town(treaty.state).control!.recipient).toBeNull();
    expect(view(treaty.state)).toMatchObject({ pressure:null, tax:0 });
  });

  it("外军平手、潜行、欠费或有和约时不截税，城中心被围则停征", () => {
    const s = start();
    const c = town(s);
    deploy(s,c.name,0); // 帝国与铃亚有约
    const a = deploy(s,c.name,1), b = deploy(s,c.name,2);
    c.control!.value=45;
    expect(view(s)).toMatchObject({ pressure:null, tax:0 });
    a.hidden=true;
    expect(view(s).pressure).toBe(b.owner);
    b.upkeep="suspended";
    expect(view(s).pressure).toBeNull();
    Object.assign(a,{ x:c.x, y:c.y, hidden:false });
    expect(view(s)).toMatchObject({ pressure:null, tax:0 });
    expect(getCityIncome(s,c.id)).toBe(0);
    expect(getCityBaseIncome(s,c.id)).toBe(0);
  });

  it("驻守交通节点使下游城市逐轮衰退，撤离后恢复且不反复发放人口", () => {
    let s = start();
    const c = town(s,"扬浦");
    const tile = town(s,"砾都").territory.map(i=>s.tiles[i]).find(t=>t.road && t.x < 18)!;
    const cut = addUnit(s,1,"warrior",tile.x,tile.y);
    expect(view(s,c.name).reason).toContain("截断");
    expect(view(s,c.name)).toMatchObject({ delta:-12, pressure:null });
    for(let i=0;i<5;i++) s=nextRound(s);
    expect(town(s,c.name)).toMatchObject({ owner:0, connected:true, population:c.population });
    expect(view(s,c.name)).toMatchObject({ value:25, tax:0, recipient:null });
    s.units=s.units.filter(u=>u.id!==cut.id);
    expect(view(nextRound(s),c.name).value).toBe(40);
    expect(getCityIncome(nextRound(nextRound(nextRound(s))),c.id)).toBe(c.level);
  });

  it("真实占领清除原截税权并重新治理", () => {
    const s = start();
    const c = town(s);
    s.currentPlayer=1; s.round=2;
    const unit=addUnit(s,1,"warrior",c.x,c.y);
    unit.capturedTurn=1;
    c.control!.value=20;
    const result=applyAction(s,{type:"CAPTURE",unitId:unit.id});
    expect(result.ok,result.error).toBe(true);
    expect(town(result.state)).toMatchObject({owner:1,control:{value:45,recipient:null}});
    expect(view(nextRound(result.state)).value).toBe(60);
  });

  it("拒绝越界、未部署和伪造收税方的存档，自由和公平玩法不启用", () => {
    for(const value of [-1,100.2,101]) {
      const s=start();
      town(s).control!.value=value;
      expect(()=>deserializeGame(serializeGame(s))).toThrow(/控制度/);
    }
    for(const recipient of [1,4,99]) {
      const s=start();
      town(s).control={value:20,recipient};
      expect(()=>deserializeGame(serializeGame(s))).toThrow(/截税/);
    }
    for (const scenario of ["free","fair"] as const) {
      const s=newGame({scenario});
      expect(getCityControl(s,s.cities[0])).toBeNull();
      expect(getDivertedIncome(s,0)).toBe(0);
    }
  });

  it("简报关注进出本土的外军，略过第三国国内调动", () => {
    const s=start();
    s.currentPlayer=1;
    const u=s.units.find(unit=>unit.owner===1)!;
    const move={type:"MOVE" as const,unitId:u.id,to:town(s,"石渠").territory[0]};
    expect(affectsHomeFront(s,s,move)).toBe(false);
    expect(affectsHomeFront(s,s,{...move,to:town(s,"孤泉").territory[0]})).toBe(true);
    Object.assign(u,{x:town(s,"孤泉").x,y:town(s,"孤泉").y});
    expect(affectsHomeFront(s,s,move)).toBe(true);
  });
});
