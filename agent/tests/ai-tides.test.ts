import { describe, expect, it } from "vitest";
import { applyAction, getBuildingCost, getIncomeBreakdown, getTechCost, getTrainingCost,
  runAiTurnDetailed, updateVisibility, type CivilizationId, type GameState } from "../../src/game";
import { chooseEconomic, getMaintenanceBudget } from "../../src/game/ai/economy";
import { buildThreatMap, observe } from "../../src/game/ai/knowledge";
import { AI_PROFILES } from "../../src/game/ai/profiles";
import { priceSequence, tideBids } from "../../src/game/ai/tidePlanning";
import { tideWeights } from "../../src/game/ai/trainedTides";
import { createTides, forecastPayout, tideEffects, tideForecast, tideGrant, tideMotion, worldTide } from "../../src/game/rules/tides";
import { createCampaign } from "../../src/game/story/campaign";
import { addCity, addUnit, battlefield } from "./helpers";

// Public event classes. Record the pair at the close of the simulated round,
// then let the game publish the main impulse and its echo at the usual times.
const embassy = 1, monument = 2, peace = 4, capital = 8;
const wilds = embassy | peace, home = monument | peace;
const forest = monument | capital, mountain = embassy | capital;

function nextRound(s: GameState, pending = 0) {
  const start = s.round;
  for (let i = 0; i < s.players.length; i++) {
    if (pending && i === s.players.length - 1) s.tides!.pending |= pending;
    const result = applyAction(s, { type: "END_TURN" });
    if (!result.ok) throw new Error(result.error);
    s = result.state;
  }
  expect(s.round).toBe(start + 1);
  expect(s.currentPlayer).toBe(0);
  return s;
}

// Follow ordinary turn changes so the forecast inherits the actual track.
function position(country: CivilizationId, ...events: number[]) {
  let s = battlefield();
  s.options.difficulty = "normal";
  s.options.mode = "score";
  s.options.quickMode = false;
  s.players[0].civilization = country;
  s.players[1].civilization = country === "imperia" ? "ida" : "imperia";
  s.tides = createTides(s);
  for (const event of events) s = nextRound(s, event);
  return s;
}

function order(s: GameState) {
  const k = observe(s);
  return chooseEconomic(s, k, buildThreatMap(s, k, true), AI_PROFILES.normal);
}

describe("潮汐决策与财政边界", () => {
  it("首轮温床不套用自然推力指向的国别价差", () => {
    const s = position("determia");
    expect(worldTide(s)).toMatchObject({ round: 1, x: 0, y: 0, phase: "cradle" });
    expect(getTrainingCost(s, 0, "warrior")).toBe(2);
    expect(getBuildingCost(s, 0, "farm")).toBe(5);
    expect(tideBids(observe(s), 20, 10)!.score({ type: "TRAIN", cityId: s.cities[0].id, unitType: "warrior" }, 50, 2)).toBe(50);
  });

  it("狄忒弥亚用隔潮抢出负担得起的驻军，命令只剩一条则保留给守兵", () => {
    const s = position("determia", wilds, 0);
    addUnit(s, 1, "warrior", 2, 1);
    s.players[0].resources = 2;
    expect(getTrainingCost(s, 0, "warrior")).toBe(3);
    const { actions, state } = runAiTurnDetailed(s, 2);
    expect(actions.map(a => a.type)).toEqual(["TIDE_INSULATE", "TRAIN", "END_TURN"]);
    expect(state.units.some(u => u.owner === 0 && u.x === 1 && u.y === 1)).toBe(true);
    expect(s.tides!.players[0].isolated).toBeUndefined();
    s.players[0].resources = 3;
    expect(runAiTurnDetailed(s, 1).actions[0]).toMatchObject({ type: "TRAIN", unitType: "warrior" });
  });

  it("狄忒弥亚有可建的折价项目时保留补贴，按实价完成农场", () => {
    const s = position("determia", wilds, 0);
    s.players[0].technologies = ["organization", "farming"];
    s.players[0].resources = 2;
    const tile = s.tiles[14];
    tile.resource = "crop";
    expect(getBuildingCost(s, 0, "farm")).toBe(2);
    expect(order(s)).toEqual({ type: "BUILD", tileId: tile.id, building: "farm" });
  });

  it("狄忒弥亚不会为免单奇观消耗隔潮冷却", () => {
    const s = position("determia", 0, 0, 0, 0, forest, 0);
    s.players[0].resources = 0;
    expect(order(s)).toMatchObject({ type: "BUILD", building: "altarOfPeace" });
  });

  it("两笔折价后按原价筹款，帝国三座危城都能得到守军", () => {
    const s = position("imperia", 0, forest, 0);
    expect(getTrainingCost(s, 0, "warrior")).toBe(1);
    addCity(s, 7, 1, 0);
    addCity(s, 7, 7, 0);
    addUnit(s, 1, "warrior", 8, 7);
    addUnit(s, 1, "warrior", 2, 1);
    addUnit(s, 1, "warrior", 8, 1);
    updateVisibility(s);
    s.players[0].resources = 4;
    const { actions, state } = runAiTurnDetailed(s, 3);
    expect(actions.filter(a => a.type === "TRAIN")).toHaveLength(3);
    expect(state.players[0].resources).toBe(0);
  });

  it("帝国颁历在同向期末豁免训练加价，联合研究仍按优惠余量计价", () => {
    const s = position("imperia", wilds, 0);
    expect(worldTide(s).phase).toBe("wilds");
    const { positive, negative } = tideEffects(s, 0);
    expect(negative).toBe(0);
    expect(positive).toBeGreaterThan(2);
    const quote = priceSequence(s, 0, "research");
    const cost = (index: number) => getTechCost(quote(index), 0, "organization");
    expect(cost(0)).toBe(cost(positive - 1));
    expect(cost(0)).toBe(Math.max(1, Math.floor(cost(positive) / 2)));
    expect(getTrainingCost(s, 0, "warrior")).toBe(2);
  });

  it("诺斯塔按本国旧相报价，考虑下轮已锁定的便宜建设", () => {
    const s = position("nosta", wilds, home, 0);
    expect(worldTide(s).phase).toBe("home");
    expect(tideEffects(s, 0).local).toBe("wilds");
    const bids = tideBids(observe(s), 20, 10)!;
    const build = { type: "BUILD", tileId: 14, building: "farm" } as const;
    expect(bids.score(build, 50, 5)).toBeLessThan(50);
    expect(tideBids(observe(nextRound(s)), 20, 10)!.score(build, 50, 2)).toBeGreaterThan(50);
  });

  it("艾达在收入下滑前预留军费，铃亚的预报返款也不作常收", () => {
    const ida = position("ida", mountain, wilds);
    ida.cities[0].incomeBonus = 10;
    const initial = position("rina");
    const forecast = order(initial);
    if (forecast?.type !== "TIDE_FORECAST") throw new Error("铃亚未提交预报。");
    const result = applyAction(initial, forecast);
    if (!result.ok) throw new Error(result.error);
    expect(result.state.players[0].resources).toBe(initial.players[0].resources - tideForecast.stake);
    const waiting = nextRound(result.state);
    expect(order(waiting)?.type).not.toBe("TIDE_FORECAST");
    const rina = nextRound(waiting);
    expect(worldTide(rina).phase).toBe(forecast.phase);
    expect(order(rina)?.type).toBe("TIDE_FORECAST");
    for (const [s, drop] of [[ida, 11], [rina, forecastPayout(rina)]] as const) {
      s.story = createCampaign(s);
      const { total } = getIncomeBreakdown(s, 0);
      expect(getMaintenanceBudget(s, observe(s)).sustainableIncome).toBe(total - drop);
    }
  });

  it("帝国顺势、诺斯塔换相的津贴不作长期军饷", () => {
    for (const nation of ["imperia", "nosta"] as const) {
      const s = position(nation, wilds, 0);
      s.story = createCampaign(s);
      const grant = tideGrant(s, 0);
      expect(grant).toBeGreaterThan(0);
      const { total } = getIncomeBreakdown(s, 0);
      expect(getMaintenanceBudget(s, observe(s)).sustainableIncome).toBe(total - grant);
    }
  });

  it("没有可攻击目标时，艾达让本土受损装甲师利用旷野休整", () => {
    const s = position("ida", wilds, 0);
    const unit = addUnit(s, 0, "giant", 2, 1);
    unit.hp = 30;
    const { actions, state } = runAiTurnDetailed(s, 1);
    expect(actions[0]).toEqual({ type: "HEAL", unitId: unit.id });
    expect(state.units.find(u => u.id === unit.id)?.hp).toBe(37);
  });

  it.each([null, 1])("不为潮汐额外回血放弃末轮前进城的机会，原属 %s", owner => {
    const s = position("ida", wilds, 0);
    s.options.maxRounds = s.round + 1;
    const unit = addUnit(s, 0, "giant", 2, 1);
    unit.hp = 35;
    addUnit(s, 0, "warrior", 1, 1);
    addCity(s, 3, 1, owner);
    updateVisibility(s);
    expect(runAiTurnDetailed(s).actions).toContainEqual({ type: "MOVE", unitId: unit.id, to: 15 });
  });

  it("铃亚能用两星完成原价五星的密林舰船改装", () => {
    const s = position("rina", forest, 0);
    s.players[0].resources = 2;
    s.tiles[14].terrain = "shallow";
    const raft = addUnit(s, 0, "raft", 2, 1);
    raft.carried = { type: "warrior", maxHp: 10, veteran: false, kills: 0 };
    const { actions, state } = runAiTurnDetailed(s, 1);
    expect(actions[0]).toEqual({ type: "UPGRADE_NAVAL", unitId: raft.id, unitType: "scout" });
    expect(state.players[0].resources).toBe(0);
  });

  it("铃亚只读公开推演，不读本轮未发布事件，能重放预报且不重复下注", () => {
    const s = position("rina");
    const prediction = { type: "TIDE_FORECAST", phase: worldTide(s, 2).phase };
    expect(order(s)).toEqual(prediction);
    s.tides!.pending = mountain;
    expect(worldTide(nextRound(nextRound(s))).phase).not.toBe(prediction.phase);
    s.players[1].technologies = [];
    s.players[1].resources = 0;
    expect(order(s)).toEqual(prediction);
    const { state, actions } = runAiTurnDetailed(s);
    expect(actions.filter(a => a.type === "TIDE_FORECAST")).toEqual([prediction]);
    let replay = s;
    for (const action of actions) {
      const result = applyAction(replay, action);
      expect(result.ok).toBe(true);
      replay = result.state;
    }
    expect(replay).toEqual(state);
  });

  it("预报跨越十二轮的趋势切换时只使用尚未揭晓方向的公开推演", () => {
    const s = position("rina", ...Array(tideMotion.period - 2).fill(0));
    const projection = worldTide(s, 2);
    expect(projection.trend).toBeNull();
    expect(order(s)).toEqual({ type: "TIDE_FORECAST", phase: projection.phase });
  });

  it("预报不能挤占防守、储备和末轮预算，旧档没有潮汐行动", () => {
    const s = position("rina");
    addUnit(s, 1, "warrior", 2, 1);
    expect(order(s)?.type).toBe("TRAIN");
    s.units = [];
    s.players[0].resources = tideWeights.reserve + tideForecast.stake - 1;
    expect(order(s)?.type).not.toBe("TIDE_FORECAST");
    s.players[0].resources = 100;
    s.options.maxRounds = 2;
    expect(order(s)?.type).not.toBe("TIDE_FORECAST");
    s.options.maxRounds = 30;
    delete s.tides;
    expect(tideBids(observe(s), 100, 20)).toBeUndefined();
    expect(runAiTurnDetailed(s).actions.some(a => a.type.startsWith("TIDE_"))).toBe(false);
  });
});
