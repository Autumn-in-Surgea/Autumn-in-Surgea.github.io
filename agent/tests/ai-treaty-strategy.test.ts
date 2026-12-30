import { describe, expect, it } from "vitest";
import { applyAction, runAiTurnDetailed, updateVisibility, type GameState } from "../../src/game";
import { proposePeace, reconsiderPeace } from "../../src/game/ai/diplomacy";
import { observe } from "../../src/game/ai/knowledge";
import { isFirstStrike } from "../../src/game/ai/treatyStrategy";
import { isTruce, recordHostility, remember } from "../../src/game/rules/relations";
import { addCity, addUnit, battlefield } from "./helpers";

function frontier() {
  const s = battlefield();
  s.options.mode = "score";
  s.options.quickMode = true;
  s.round = 8;
  for (const me of [0, 1]) {
    s.players[me].resources = 0;
    s.players[me].peaceWith = [1 - me];
    Object.assign(remember(s, me, 1 - me), { signedOn: 1, value: 28 });
  }
  return s;
}

function thirdPower(s: GameState) {
  s.players.push({ ...structuredClone(s.players[1]), id: 2, relations: {}, peaceWith: [], metPlayers: [0, 1] });
  for (const p of s.players.slice(0, 2)) p.metPlayers.push(2);
  return addCity(s, 1, 10, 2);
}

function replay(s: GameState) {
  const plan = runAiTurnDetailed(s);
  let state = s;
  for (const order of plan.actions) {
    const result = applyAction(state, order);
    expect(result.error).toBeUndefined();
    state = result.state;
  }
  expect(plan.state).toEqual(state);
  return plan;
}

const breakOrder = { type: "BREAK_PEACE", targetPlayer: 1 };
const decide = (s: GameState) => reconsiderPeace(observe(s));

describe("choosing a reason and a target before breaking peace", () => {
  it("waits for a viable approach, then uses its first combat turn to take the target square", () => {
    const s = frontier();
    expect(decide(s)).toBeUndefined();
    const squad = addUnit(s, 0, "rider", 8, 10);
    const target = 10 * 12 + 10;
    for (const tile of s.tiles) if (tile.x === 9) tile.terrain = "deep";
    expect(decide(s)).toBeUndefined();
    s.tiles[target - 1].terrain = "plain";
    expect(decide(s)).toEqual(breakOrder);
    const start = replay(s);
    expect(start.actions[0]).toEqual(breakOrder);
    expect(start.state.units.find(u => u.id === squad.id)).toMatchObject({ x: 8, y: 10, attacked: true });
    expect(isTruce(start.state, 0, 1)).toBe(true);
    expect(proposePeace(observe(start.state))).toBeUndefined();
    expect(decide(start.state)).toBeUndefined();
    const next = applyAction(start.state, { type: "END_TURN" }).state;
    expect(replay(next).actions).toContainEqual({ type: "MOVE", unitId: squad.id, to: target });
  });

  it("uses the initiative before opening a second front, exploring a village or staffing a quiet border", () => {
    const s = frontier();
    thirdPower(s);
    s.players[0].peaceWith = [2];
    s.players[1].peaceWith = [];
    s.players[2].peaceWith = [0];
    remember(s, 0, 1).brokeOn = s.round - 1;
    Object.assign(remember(s, 0, 2), { signedOn: 1, value: 20 });
    addCity(s, 7, 10, 0);
    addCity(s, 8, 8);
    const squad = addUnit(s, 0, "rider", 8, 10);
    addUnit(s, 0, "rider", 1, 8);
    expect(decide(s)).toBeUndefined();
    const plan = replay(s);
    expect(plan.actions).toContainEqual({ type: "MOVE", unitId: squad.id, to: 130 });
    expect(plan.actions.some(a => a.type === "BREAK_PEACE")).toBe(false);
  });

  it("checks a visible garrison, walls and reserves that could fill an empty city during the truce", () => {
    const s = frontier();
    addUnit(s, 0, "knight", 8, 10);
    addUnit(s, 0, "archer", 8, 9);
    const guard = addUnit(s, 1, "warrior", 10, 10);
    expect(decide(s)).toEqual(breakOrder);
    s.cities[1].defenseBonus = 1;
    expect(decide(s)).toBeUndefined();
    guard.y = 9;
    expect(decide(s)).toBeUndefined();
    guard.y = 7;
    expect(decide(s)).toEqual(breakOrder);
  });

  it("does not count a volley that depends on the defender sharing its own sight", () => {
    const s = frontier();
    addUnit(s, 0, "warrior", 8, 10);
    addUnit(s, 0, "catapult", 7, 10);
    addUnit(s, 1, "warrior", 10, 10);
    remember(s, 1, 0).sharesVision = true;
    updateVisibility(s);
    expect(s.players[0].visible).toContain(130);
    expect(decide(s)).toBeUndefined();
    s.players[0].embassies.push(1);
    updateVisibility(s);
    expect(decide(s)).toEqual(breakOrder);
  });

  it("does not count two charges through the same narrow approach", () => {
    const s = frontier();
    addUnit(s, 0, "knight", 8, 10);
    addUnit(s, 0, "knight", 8, 9);
    addUnit(s, 1, "warrior", 10, 10);
    for (const tile of s.tiles) if (tile.x === 9 && tile.y !== 10) tile.terrain = "deep";
    expect(decide(s)).toBeUndefined();
    s.tiles[9 * 12 + 9].terrain = "plain";
    expect(decide(s)).toEqual(breakOrder);
  });

  it("gives priority to the specific former partner on the breaker's next turn only", () => {
    const s = frontier();
    thirdPower(s);
    s.currentPlayer = 1;
    const broken = applyAction(s, { type: "BREAK_PEACE", targetPlayer: 0 }).state;
    expect(isFirstStrike(observe(broken), 0)).toBe(false);
    const end = (state: GameState) => applyAction(state,{ type: "END_TURN" }).state;
    const partner = end(end(broken));
    expect(partner.currentPlayer).toBe(0);
    expect(isFirstStrike(observe(partner), 1)).toBe(false);
    const first = end(partner);
    expect(isFirstStrike(observe(first), 0)).toBe(true);
    expect(isFirstStrike(observe(first), 2)).toBe(false);
    expect(isFirstStrike(observe(first), null)).toBe(false);
    expect(isFirstStrike(observe(end(end(end(first)))), 0)).toBe(false);
  });

  it("does not spend an irreplaceable home garrison, leave its border open, or promise a capture too late", () => {
    const s = frontier();
    addCity(s, 7, 10, 0);
    const squad = addUnit(s, 0, "knight", 7, 10);
    expect(decide(s)).toBeUndefined();
    squad.x = 8;
    expect(decide(s)).toEqual(breakOrder);
    addUnit(s, 1, "rider", 3, 1);
    expect(decide(s)).toBeUndefined();
    addUnit(s, 0, "defender", 1, 1);
    expect(decide(s)).toEqual(breakOrder);
    s.round = s.options.maxRounds - 1;
    expect(decide(s)).toBeUndefined();
  });

  it("distinguishes a cooperative partner, a common threat and an active second front", () => {
    const s = frontier();
    addUnit(s, 0, "rider", 8, 10);
    const third = thirdPower(s);
    expect(decide(s)).toEqual(breakOrder);
    Object.assign(remember(s, 1, 0), { value: 75, sharesVision: true });
    expect(decide(s)).toBeUndefined();
    Object.assign(remember(s, 1, 0), { value: 25, sharesVision: false });
    third.level = 10;
    expect(decide(s)).toBeUndefined();
    third.level = 1;
    recordHostility(s, 2, 0);
    expect(decide(s)).toBeUndefined();
  });

  it("ranks an attainable city above the least trusted distant partner in a conquest deadlock", () => {
    const s = frontier();
    thirdPower(s);
    s.options.mode = "conquest";
    s.players[0].peaceWith.push(2);
    s.players[2].peaceWith.push(0);
    Object.assign(remember(s, 0, 2), { signedOn: 1, value: 5 });
    addUnit(s, 0, "rider", 8, 10);
    expect(decide(s)).toEqual(breakOrder);
    addUnit(s, 1, "defender", 10, 10);
    expect(decide(s)).toEqual({ type: "BREAK_PEACE", targetPlayer: 2 });
  });

  it("does not treat a surveyed city as empty in fog or consult a hidden army or treasury", () => {
    const s = frontier();
    addUnit(s, 0, "rider", 8, 10);
    s.players[0].visible = s.players[0].visible.filter(id => id !== 130 && id !== 129);
    expect(decide(s)).toBeUndefined();
    s.players[0].visible.push(130);
    expect(decide(s)).toEqual(breakOrder);
    addUnit(s, 1, "giant", 9, 10);
    s.players[1].resources = 12000;
    s.players[1].technologies = [];
    expect(decide(s)).toEqual(breakOrder);
  });
});
