import { describe, expect, it } from "vitest";
import { applyAction, BUILDINGS, getActiveUpkeep, getDeferredUpkeep, getIncome, getPendingUpkeep, runAiTurnDetailed } from "../../src/game";
import { chooseAiAction } from "../../src/game/ai/ai";
import { chooseEconomic, getMaintenanceBudget } from "../../src/game/ai/economy";
import { buildThreatMap, observableTownIncome, observe } from "../../src/game/ai/knowledge";
import { AI_PROFILES, getArmyTarget } from "../../src/game/ai/profiles";
import { forecastFunds } from "../../src/game/ai/research";
import { createCampaign } from "../../src/game/story/campaign";
import type { GameState } from "../../src/game/types";
import { addCity, addUnit, battlefield, newGame } from "./helpers";

describe("故事计分局的守备与建设", () => {
  it("按可见威胁增兵，统治局仍按原目标备战", () => {
    const game = newGame({ scenario: "story", civilization: "imperia", aiCount: 4,
      difficulty: "normal", mode: "score", maxRounds: 30 });
    const p = game.players[0];
    p.visible = [];
    const peaceful = getArmyTarget(game);
    expect(peaceful).toBe(Math.ceil(23 * 1.5));
    p.visible = [...p.explored];
    expect(getArmyTarget(game)).toBeGreaterThan(peaceful);
    p.visible = [];
    game.options.mode = "conquest";
    expect(getArmyTarget(game)).toBe(Math.ceil(23 * AI_PROFILES.normal.armyPerCity));
  });

  it("边城遇袭不应拖累安全省份的长期投资，战线换边时工地跟着换", () => {
    const game = battlefield();
    Object.assign(game.options, { scenario: "story", mode: "score", maxRounds: 30, quickMode: true });
    game.round = 18;
    const p = game.players[0];
    // Remove the free one-off monuments from the list of alternatives.
    Object.assign(p, { civilization: "imperia", resources: 20, metPlayers: [],
      builtMonuments: Object.values(BUILDINGS).filter(b => b.monument).map(b => b.id) });
    game.players[1].civilization = "nosta";
    const a = game.cities.find(c => c.owner === 0)!, b = addCity(game, 6, 6, 0);
    for (const city of [a,b]) {
      addUnit(game, 0, "warrior", city.x, city.y).homeCityId = city.id;
      addUnit(game, 0, "warrior", city.x + 1, city.y).homeCityId = city.id;
    }
    game.story = createCampaign(game);
    const k = observe(game), threats = buildThreatMap(game, k, true);
    for (const [front, interior] of [[a,b], [b,a]]) {
      threats.cityPressure.clear();
      threats.cityPressure.set(front.id, 14);
      const action = chooseEconomic(game, k, threats, AI_PROFILES.normal);
      expect(action).toMatchObject({ type: "BUILD", building: "temple" });
      expect(interior.territory).toContain(action?.type === "BUILD" && action.tileId);
    }
  });
});

function surveyed(techs: string[], cash: number) {
  const game = battlefield();
  game.options.quickMode = false;
  game.players[0].technologies = techs;
  game.players[0].resources = cash;
  game.players[0].unlockedMonuments = [];
  return game;
}

function purchase(state: GameState) {
  const action = chooseAiAction(state);
  const result = applyAction(state, action);
  expect(result.ok, JSON.stringify(action)).toBe(true);
  return { action, state: result.state };
}

describe.each(["normal", "hard"] as const)("%s opening economy", difficulty => {
  const nations = ["imperia", "determia", "nosta", "ida", "rina"] as const;
  it.each(nations)("uses the new %s slot for a second explorer while retaining net income", civilization => {
    const game = newGame({ civilization, difficulty, quickMode: false, mapType: "continents" });
    const capital = game.cities.find(c => c.capitalOf === 0)!;
    const expansion = runAiTurnDetailed(game);
    expect(expansion.actions).toContainEqual({ type: "TRAIN", unitType: "warrior", cityId: capital.id });
    expect(getPendingUpkeep(expansion.state, 0)).toBe(0);
    expect(getActiveUpkeep(expansion.state, 0)).toBe(1);
    expect(getDeferredUpkeep(expansion.state, 0)).toBe(1);
    // In a national fair opening Ida adds three inspiration stars during 温床.
    const net = getIncome(expansion.state, 0) - getActiveUpkeep(expansion.state, 0)
      - getDeferredUpkeep(expansion.state, 0) - getPendingUpkeep(expansion.state, 0);
    expect(net).toBe(civilization === "ida" ? 4 : 1);
  });

  it.each(nations)("develops the %s capital from a techless start within three peaceful rounds", civilization => {
    let s = newGame({ civilization, difficulty, quickMode: false, mapType: "continents" });
    expect(s.players[0].technologies).toEqual([]);
    const deposits = s.tiles.map(tile => tile.resource);
    const orders = [];
    for (let round = 1; round <= 3 && s.cities[0].level === 1; round++) {
      const guard = s.units.find(u => u.owner === 0)!;
      guard.moved = guard.attacked = true;
      const result = runAiTurnDetailed(s);
      orders.push(...result.actions);
      expect(result.diagnostics.truncated).toBe(false);
      s = applyAction(result.state, { type: "END_TURN" }).state;
      expect(s.units.every(u => !u.upkeep)).toBe(true);
    }
    // This seed gives Ida two hunting grounds inside the capital's initial borders.
    const hunting = civilization === "ida";
    expect(orders.find(a => a.type === "RESEARCH")).toMatchObject({ techId: hunting ? "hunting" : "organization" });
    const harvests = orders.flatMap(a => a.type === "HARVEST" ? [deposits[a.tileId]] : []);
    expect(harvests).toEqual(hunting ? ["animal", "animal"] : ["fruit", "fruit"]);
    expect(s.cities[0]).toMatchObject({ level: 2, incomeBonus: 1 });
  });

  it.each(nations)("spends four available stars on a harvest pair after %s learns organization", civilization => {
    const game = newGame({ civilization, difficulty, quickMode: false, mapType: "continents" });
    game.players[0].technologies = ["organization"];
    game.players[0].resources = 5;
    const guard = game.units.find(u => u.owner === 0)!;
    guard.moved = guard.attacked = true;
    const opening = runAiTurnDetailed(game);
    const city = opening.state.cities.find(c => c.capitalOf === 0)!;
    expect(city.level).toBeGreaterThanOrEqual(2);
    expect(city.incomeBonus).toBe(1);
    expect(opening.actions.filter(a => a.type === "HARVEST")).toHaveLength(2);
    expect(getIncome(opening.state, 0)).toBeGreaterThanOrEqual(getIncome(game, 0) + 2);
    expect(opening.state.units.every(u => !u.upkeep)).toBe(true);

    const next = applyAction(opening.state, { type: "END_TURN" }).state;
    expect(getMaintenanceBudget(next, observe(next))).toMatchObject({ recurringRoom: civilization === "ida" ? 7 : 4 });
  });

  it("preserves net income while saving for two harvests behind a technology", () => {
    const game = surveyed([], 5);
    game.options.difficulty = difficulty;
    for (const id of [12, 14]) game.tiles[id].resource = "fruit";
    addUnit(game, 0, "warrior", 2, 1);
    expect(chooseAiAction(game)).toEqual({ type: "END_TURN" });
    game.players[0].resources = 10;
    const research = purchase(game);
    expect(research.action).toEqual({ type: "RESEARCH", techId: "organization" });
    const first = purchase(research.state);
    const second = purchase(first.state);
    expect(first.action.type).toBe("HARVEST");
    expect(second.action.type).toBe("HARVEST");
    expect(second.state.cities[0].level).toBe(2);
  });

  it.each([false, true])("fields a garrison before the enemy arrives, quick=%s", quickMode => {
    const state = surveyed(["riding", "strategy", "archery", "smithery"], 12);
    state.options.difficulty = difficulty;
    state.cities[0].level = 4;
    addUnit(state, 1, "rider", 3, 1);
    state.options.quickMode = quickMode;
    const { action, state: after } = purchase(state);
    expect(action).toMatchObject({ type: "TRAIN", cityId: state.cities[0].id });
    expect(after.units.find(u => u.owner === 0)).toMatchObject({ x: 1, y: 1, moved: true });
  });
});

describe("伐木投资", () => {
  function forest() {
    const s = surveyed(["hunting", "forestry"], 7);
    s.options.difficulty = "normal";
    addUnit(s, 0, "warrior", 1, 1);
    addUnit(s, 0, "warrior", 1, 2);
    s.tiles[12].terrain = "forest";
    return s;
  }

  it("先狩猎再伐木，采伐款只用于短期预算，不增加常备军预算和新城产出", () => {
    const game = forest();
    game.tiles[12].resource = "animal";
    const hunt = purchase(game);
    expect(hunt.action).toEqual({ type: "HARVEST", tileId: 12 });
    const camp = purchase(hunt.state);
    expect(camp.action).toEqual({ type: "BUILD", building: "lumberHut", tileId: 12 });
    const s = camp.state, k = observe(s);
    expect(s.cities[0]).toMatchObject({ level: 1, population: 1 });
    expect(getIncome(s, 0) - getIncome(game, 0)).toBe(2);
    expect(observableTownIncome(s, k, s.tiles[0])).toBe(0);
    const { available, recurringRoom } = getMaintenanceBudget(s, k);
    expect(recurringRoom).toBe(1);
    expect(forecastFunds([s.tiles[12]], available, recurringRoom, 4)).toEqual([0, 3, 7, 11, 12]);
    s.tiles[12].loggingTurns = 2;
    expect(forecastFunds([s.tiles[12]], available, recurringRoom, 4)).toEqual([0, 4, 5, 6, 7]);
  });

  it("只剩一次结算时放弃伐木投资，有两次收益时仍可回本", () => {
    const game = forest();
    game.options.mode = "score";
    game.players[0].resources = 5;
    game.round = game.options.maxRounds - 1;
    expect(chooseAiAction(game)).not.toMatchObject({ building: "lumberHut" });
    game.round--;
    expect(chooseAiAction(game)).toEqual({ type: "BUILD", building: "lumberHut", tileId: 12 });
  });

  it("敌人已占住城心时即使有余款也不替对手建伐木场", () => {
    const game = forest();
    game.players[0].resources = 8;
    const guard = game.units[0];
    guard.x = 2;
    addUnit(game, 1, "warrior", 1, 1);
    const k = observe(game);
    expect(chooseEconomic(game, k, buildThreatMap(game, k, true), AI_PROFILES.normal))
      .not.toMatchObject({ building: "lumberHut" });
  });
});

describe("production and local objectives", () => {
  it("reserves the upkeep of a city queue before considering another order", () => {
    const game = surveyed(["riding", "strategy"], 8);
    const second = addCity(game, 5, 1, 0);
    addUnit(game, 0, "warrior", 2, 2);
    addUnit(game, 0, "rider", 2, 1).homeCityId = second.id;
    for (const x of [3, 4]) addUnit(game, 0, "warrior", x, 3).independent = true;
    expect(getMaintenanceBudget(game, observe(game)).recurringRoom).toBe(1);
    second.training = { unitType: "rider", readyRound: game.round + 1 };
    expect(getMaintenanceBudget(game, observe(game)).recurringRoom).toBe(0);
    expect(chooseAiAction(game).type).not.toBe("TRAIN");
  });

  it("reserves three stars per round for assault infantry before delivery", () => {
    const game = surveyed(["mining", "smithery", "riding"], 7);
    game.cities[0].level = 4;
    addUnit(game, 0, "warrior", 3, 2);
    addUnit(game, 0, "warrior", 2, 3);
    addUnit(game, 1, "defender", 6, 1);
    const order = purchase(game);
    expect(order.action).toMatchObject({ type: "TRAIN", unitType: "swordsman" });
    expect(order.state.cities[0].training).toMatchObject({ readyRound: game.round + 1 });
    expect(getPendingUpkeep(order.state, 0)).toBe(3);
    expect(getMaintenanceBudget(order.state, observe(order.state)).recurringRoom).toBe(1);
  });

  it("supports the infantry screen with artillery when affordable, otherwise with a cheaper ranged unit", () => {
    const game = surveyed(["archery", "smithery", "mathematics"], 12);
    game.cities[0].level = 4;
    addUnit(game, 0, "warrior", 3, 2);
    addUnit(game, 0, "swordsman", 2, 2);
    addUnit(game, 1, "giant", 6, 1);
    expect(purchase(game).action).toMatchObject({ type: "TRAIN", unitType: "archer" });
    game.cities[0].incomeBonus = 1;
    expect(purchase(game).action).toMatchObject({ type: "TRAIN", unitType: "catapult" });
  });

  it("uses a frontline city and a ranged counter against ships", () => {
    const game = surveyed(["archery", "riding"], 3);
    game.options.quickMode = true;
    const second = addCity(game, 8, 3, 0);
    addUnit(game, 0, "warrior", 7, 3);
    addUnit(game, 1, "scout", 8, 6);
    game.tiles[6 * 12 + 8].terrain = "shallow";
    expect(purchase(game).action).toEqual({ type: "TRAIN", cityId: second.id, unitType: "archer" });
  });

  it("answers a group of fragile units with a mobile attacker", () => {
    const game = surveyed(["strategy", "chivalry", "smithery", "archery"], 8);
    game.options.quickMode = true;
    game.cities[0].level = 3;
    addUnit(game, 0, "defender", 2, 2);
    for (const y of [1, 2, 3]) addUnit(game, 1, "archer", 5, y);
    expect(purchase(game).action).toMatchObject({ type: "TRAIN", unitType: "knight" });
  });

  it("buys access to the coast and builds the departure port when all land routes end", () => {
    const game = surveyed([], 12);
    game.options.quickMode = true;
    for (const tile of game.tiles) if (!tile.cityId) tile.terrain = "shallow";
    addUnit(game, 0, "warrior", 1, 1);
    const tech = purchase(game);
    expect(tech.action).toEqual({ type: "RESEARCH", techId: "fishing" });
    expect(purchase(tech.state).action).toMatchObject({ type: "BUILD", building: "port" });
  });

  it("keeps recruiting if the nearest water is outside the city's borders", () => {
    const game = surveyed(["riding"], 5);
    game.options.quickMode = true;
    for (const tile of game.tiles) if (tile.owner === null) tile.terrain = "shallow";
    game.cities[0].level = 2;
    addUnit(game, 0, "warrior", 2, 2);
    expect(purchase(game).action).toMatchObject({ type: "TRAIN", unitType: "rider" });
  });

  it("links two cities with the last three stars when the connection upgrades both", () => {
    const state = surveyed(["roads"], 3);
    state.options.quickMode = true;
    const city = addCity(state, 3, 1, 0);
    city.population = state.cities[0].population = 1;
    addUnit(state, 0, "warrior", 1, 1);
    const { action, state: after } = purchase(state);
    expect(action.type).toBe("ROAD");
    expect(after.cities.find(c => c.id === city.id)).toMatchObject({ level: 2, connected: true });
    expect(after.cities[0].level).toBe(2);
  });

  it("researches roads for a bridge that can upgrade a city only when both banks are known", () => {
    const game = surveyed(["riding"], 11);
    game.options.quickMode = true;
    game.cities[0].population = 1;
    game.tiles[14].terrain = "shallow";
    addUnit(game, 0, "warrior", 1, 1);
    const hidden = structuredClone(game);
    const player = hidden.players[0];
    player.visible = player.explored = player.explored.filter(id => ![2, 3, 15, 27].includes(id));
    expect(chooseAiAction(hidden)).not.toEqual({ type: "RESEARCH", techId: "roads" });
    const research = purchase(game);
    expect(research.action).toEqual({ type: "RESEARCH", techId: "roads" });
    const bridge = purchase(research.state);
    expect(bridge.action).toEqual({ type: "BUILD", building: "bridge", tileId: 14 });
    expect(bridge.state.cities[0].level).toBe(2);
  });

  it("refuses to start a road that can reach the capital only through unknown ground", () => {
    const state = surveyed(["roads"], 20);
    state.options.quickMode = true;
    const city = addCity(state, 6, 1, 0);
    addUnit(state, 0, "warrior", 1, 1);
    addUnit(state, 0, "warrior", city.x, city.y).homeCityId = city.id;
    state.players[0].explored = state.tiles.filter(t => t.x !== 4).map(t => t.id);
    state.players[0].visible = [...state.players[0].explored];
    expect(chooseAiAction(state).type).not.toBe("ROAD");
  });

  it("uses the same plan with or without undiscovered ore, crops and distant water", () => {
    const game = surveyed(["riding"], 13);
    game.players[0].visible = game.players[0].explored = [...game.cities[0].territory];
    addUnit(game, 0, "warrior", 2, 2);
    game.tiles[12].terrain = "mountain";
    const hidden = structuredClone(game);
    hidden.tiles[12].resource = "ore";
    hidden.tiles[14].resource = "crop";
    for (const t of hidden.tiles) if (t.x > 3 && !t.cityId) t.terrain = "shallow";
    expect(chooseAiAction(hidden)).toEqual(chooseAiAction(game));
  });
});
