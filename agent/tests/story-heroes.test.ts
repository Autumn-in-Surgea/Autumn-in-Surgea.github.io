import { describe, expect, it } from "vitest";
import {
  applyAction, canApplyAction, distance, getCityIncome, getCityUnitCount, getIncome, getMovement,
  getReachableTiles, getTechCost, getTerrainDefense, getUnitUpkeep, tileAt, validateAction,
  type GameState, type HeroId, type Unit,
} from "../../src/game";
import { HEROES, HERO_IDS, getHeroIncome } from "../../src/game/story/heroes";
import { isWeakFrontier } from "../../src/game/story/control";
import { serializeGame, deserializeGame } from "../../src/store/save";
import { newGame } from "./helpers";

const start = () => newGame({ scenario: "story", civilization: "imperia" });
const hero = (s: GameState, id: HeroId) => s.units.find(u => u.heroId === id)!;
function relocate(u: Unit, x: number, y: number) {
  Object.assign(u, { x, y });
}

describe("故事人物与边疆", () => {
  it("五国接手的是同一批有驻地的独立人物，快慢模式均免维护", () => {
    const s = start();
    expect(HERO_IDS).toHaveLength(11);
    expect(new Set(s.units.map(u => tileAt(s, u).id)).size).toBe(s.units.length);
    for (const id of HERO_IDS) {
      const u = hero(s, id);
      const city = s.cities.find(c => c.id === u.homeCityId)!;
      expect(city.name).toBe(HEROES[id].city);
      expect(distance(u, city)).toBe(1);
      expect(s.players[u.owner].civilization).toBe(HEROES[id].nation);
      expect(getUnitUpkeep(s, u)).toBe(0);
      expect(getCityUnitCount(s, city)).toBe(s.units.filter(v => v.homeCityId === city.id && !v.heroId).length);
      s.currentPlayer = u.owner;
      u.kills = 3;
      s.players[u.owner].technologies.push("freeSpirit");
      expect(canApplyAction(s, { type: "DISBAND", unitId: u.id })).toBe(false);
      expect(canApplyAction(s, { type: "PROMOTE", unitId: u.id })).toBe(false);
    }
    expect(newGame().units.some(u => u.heroId)).toBe(false);
  });

  it("边城恢复控制后可正常征兵，旧存档的 100 点仍受交通上限限制", () => {
    const s = start();
    const border = s.cities.filter(c => isWeakFrontier(s, c));
    expect(border).toHaveLength(14);
    expect(border.every(c => !c.connected && getCityIncome(s, c.id) === Math.floor(c.level / 5))).toBe(true);
    const town = border.find(c => c.name === "孤泉")!;
    const train = { type: "TRAIN" as const, cityId: town.id, unitType: "defender" as const };
    expect(validateAction(s, train)).toContain("失联");
    expect(canApplyAction(s, { ...train, unitType: "warrior" })).toBe(true);
    const cost = getTechCost(s, 0, "hunting");
    town.incomeBonus = 8;
    town.control!.value = 60;
    expect(getTechCost(s, 0, "hunting")).toBe(cost + 1);
    expect(getCityIncome(s, town.id)).toBe(6);
    expect(canApplyAction(s, train)).toBe(true);
    town.control!.value = 100;
    expect(getCityIncome(s, town.id)).toBe(7);
    town.connected = true;
    expect(getCityIncome(s, town.id)).toBe(8);
    town.control!.value = 20;
    town.owner = 1;
    expect(isWeakFrontier(s, town)).toBe(true);
  });

  it("明瑾与折葉协同，塞拉只减高阶科技费用，调度和档案人员需要守在当地", () => {
    const s = start();
    const oriha = hero(s, "oriha"), sera = hero(s, "sera");
    const discounted = getTechCost(s, 0, "hunting");
    relocate(oriha, 0, 0);
    expect(getTechCost(s, 0, "hunting")).toBe(discounted + 1);
    relocate(hero(s,"myoukin"), 1, 0);
    expect(getTechCost(s, 0, "hunting")).toBe(discounted + 3);
    const tier1 = getTechCost(s, sera.owner, "hunting"), tier2 = getTechCost(s, sera.owner, "forestry");
    relocate(sera, 2, 0);
    expect(getTechCost(s, sera.owner, "hunting")).toBe(tier1);
    expect(getTechCost(s, sera.owner, "forestry")).toBe(tier2 + 2);
    for (const id of ["yuqian", "eirin"] as const) {
      const u = hero(s, id), income = getIncome(s, u.owner);
      relocate(u, 3, 0);
      expect(getIncome(s, u.owner)).toBe(income - 2);
    }
    const ida = hero(s, "mira").owner;
    expect(getHeroIncome(s, ida)).toBe(2);
    s.players[ida].technologies.push("climbing", "mining", "smithery");
    expect(getHeroIncome(s, ida)).toBe(3);
  });

  it("实际进入下一回合后折葉照料明瑾，唐栩维修重型车辆，巴图提高防御", () => {
    let s = start();
    const batu = hero(s, "batu");
    expect(getTerrainDefense(s, batu)).toBe(1.25);
    const car = s.units[0];
    Object.assign(car, { type: "giant", hp: 30, maxHp: 40 });
    expect(distance(car, hero(s, "tangxu"))).toBeLessThanOrEqual(2);
    hero(s, "myoukin").hp = 2;
    s.currentPlayer = s.players.length - 1;
    s = applyAction(s, { type: "END_TURN" }).state;
    expect(s.units[0].hp).toBe(36); // 唐栩检修 +4，折葉相邻照料 +2
    expect(hero(s, "myoukin").hp).toBe(7);
  });

  it("尤金对受伤友军群疗，人物无法被劝降", () => {
    const s = start();
    const eugene = hero(s,"eugene"), ally = hero(s, "sera");
    s.currentPlayer = eugene.owner;
    ally.hp = 1;
    const foe = hero(s,"linling");
    relocate(foe, eugene.x-1, eugene.y);
    expect(validateAction(s, { type:"CONVERT", unitId:eugene.id, targetId:foe.id })).toContain("人物");
    const healed = applyAction(s, { type:"HEAL_OTHERS", unitId:eugene.id });
    expect(hero(healed.state,"sera").hp).toBe(9);
  });

  it("林霖铃探索同一处遗迹时额外获得星星", () => {
    const s = start();
    const lin = hero(s, "linling");
    expect(getMovement(s, lin)).toBe(2);
    tileAt(s, lin).ruin = true;
    const examine = { type:"EXAMINE" as const, unitId:lin.id };
    const investigated = applyAction(s, examine);
    delete lin.heroId;
    const ordinary = applyAction(s, examine);
    expect(investigated.state.players[0].resources).toBe(ordinary.state.players[0].resources + 4);
  });

  it("朝雾澪从千华登船，船上保留引航能力和身份，禁止改装", () => {
    const s = newGame({ scenario:"story", civilization:"rina" });
    const mio = hero(s, "mio");
    const port = s.tiles.find(t => t.owner === 0 && t.building === "port" && distance(mio, t) <= 2)!;
    const startAt = s.tiles.find(t => t.owner === 0 && distance(t,port) === 1 && (t.terrain === "plain" || t.terrain === "forest")
      && !s.units.some(u => u !== mio && distance(u,t) === 0))!;
    relocate(mio, startAt.x, startAt.y);
    expect(getReachableTiles(s, mio.id)).toContain(port.id);
    const boarded = applyAction(s, { type:"MOVE", unitId:mio.id, to:port.id });
    const after = deserializeGame(serializeGame(boarded.state));
    const boat = hero(after, "mio");
    expect(boat.type).toBe("raft");
    expect(getMovement(after, boat)).toBe(4);
    expect(canApplyAction(after, { type:"UPGRADE_NAVAL", unitId:mio.id, unitType:"scout" })).toBe(false);
    boat.moved = boat.attacked = false;
    const landed = applyAction(after, { type:"MOVE", unitId:boat.id, to:startAt.id });
    expect(hero(landed.state, "mio").type).toBe("warrior");
  });

  it("拒绝重复、跨国、伪造及混入旧存档的特殊人物", () => {
    const s = start();
    for (const id of ["myoukin", "sera", "invented", "constructor", null]) {
      const raw = JSON.parse(serializeGame(s));
      raw.game.units[0] = { ...hero(s, "myoukin"), id:"replacement", x:1, y:1, heroId:id };
      expect(() => deserializeGame(JSON.stringify(raw))).toThrow(/人物/);
    }
    delete s.story;
    expect(() => deserializeGame(serializeGame(s))).toThrow(/人物/);
  });
});
