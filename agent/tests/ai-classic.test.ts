import { describe, expect, it } from "vitest";
import { applyAction, getActiveUpkeep, getTrainingCost, runAiTurnDetailed, updateVisibility,
  type GameState } from "../../src/game";
import { addCity, addUnit, battlefield, newGame } from "./helpers";

function classicTurn(s: GameState) {
  expect(s.tides).toBeUndefined();
  const { actions, state, diagnostics } = runAiTurnDetailed(s);
  expect(diagnostics.truncated).toBe(false);
  let replay = s;
  for (const action of actions) {
    expect(action.type.startsWith("TIDE_")).toBe(false);
    const result = applyAction(replay, action);
    expect(result.ok, JSON.stringify(action)).toBe(true);
    replay = result.state;
  }
  expect(replay).toEqual(state);
  expect(state.tides).toBeUndefined();
  return { actions, state };
}

describe("无潮对弈", () => {
  it.each([
    ["fair", "neutral"], ["free", "rina"], ["free", "determia"],
  ] as const)("%s 开局 %s，换手和收入结算后仍能重放", (scenario, civilization) => {
    let s = newGame({ scenario, civilization, difficulty: "normal", mode: "score", quickMode: false });
    expect(s.players[0].civilization).toBe(civilization);
    for (let i = 0; i < 4; i++) {
      const { state, actions } = classicTurn(s);
      expect(actions.at(-1)?.type).toBe("END_TURN");
      s = state;
    }
    expect(s.round).toBe(3);
  });

  it.each(["rina", "ida"] as const)("自由局只剩一笔守城军费时，%s 留守边城并优先填补首都", country => {
    const s = battlefield();
    s.options.scenario = "free";
    s.options.civilization = s.players[0].civilization = country;
    s.options.quickMode = false;
    const other = addCity(s, 5, 1, 0);
    const guard = addUnit(s, 0, "defender", other.x, other.y);
    guard.homeCityId = other.id;
    addUnit(s, 1, "warrior", 2, 1);
    addUnit(s, 1, "rider", 6, 1);
    updateVisibility(s);
    s.players[0].resources = getActiveUpkeep(s, 0) + getTrainingCost(s, 0, "warrior");
    const { state, actions } = classicTurn(s);
    expect(actions[0]).toMatchObject({ type: "TRAIN", cityId: s.cities[0].id });
    expect(state.units.find(u => u.x === 1 && u.y === 1)).toMatchObject({ owner: 0 });
    expect(state.units.find(u => u.id === guard.id)).toMatchObject({ x: other.x, y: other.y });
    expect(state.units.some(u => u.owner === 0 && u.upkeep)).toBe(false);
  });

  it("匿名公平局未看见的来敌不会让腹地停止探索", () => {
    const s = battlefield();
    s.players[0].resources = 0;
    s.options.quickMode = false;
    const scout = addUnit(s, 0, "warrior", 1, 1);
    addCity(s, 1, 5);
    updateVisibility(s);
    const before = classicTurn(s);
    expect(before.actions[0]).toMatchObject({ type: "MOVE", unitId: scout.id });
    addUnit(s, 1, "knight", 4, 1);
    updateVisibility(s);
    expect(s.players[0].visible).not.toContain(s.options.size + 4);
    expect(classicTurn(s).actions).toEqual(before.actions);
  });
});
