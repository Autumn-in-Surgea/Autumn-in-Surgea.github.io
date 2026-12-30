import { describe, expect, it } from "vitest";
import {
  applyAction, getActiveUpkeep, getIncomeBreakdown, getUpcomingIncome, runAiTurnDetailed, updateVisibility,
} from "../../src/game";
import { createTides } from "../../src/game/rules/tides";
import { addUnit, advanceCalendar, battlefield } from "./helpers";

const wilds = 1 | 4, forest = 2 | 8, mountain = 1 | 8;

function threatenedIda(current = wilds, next = forest, enemyX = 2) {
  const s = battlefield();
  s.options.quickMode = false;
  s.options.difficulty = "normal";
  s.players[0].civilization = "ida";
  s.players[0].technologies = ["strategy"];
  s.players[0].resources = 4;
  s.tides = createTides(s);
  s.tides.pending = current;
  advanceCalendar(s, 2);
  s.tides.pending = next;
  advanceCalendar(s, 3);
  addUnit(s, 1, "warrior", enemyX, 1);
  updateVisibility(s);
  return s;
}

describe("艾达危城的首笔军饷", () => {
  it("本轮零收入，下轮收入已锁定回升时先抢募守军", () => {
    const s = threatenedIda();
    expect(getIncomeBreakdown(s, 0).total).toBe(0);
    const income = getUpcomingIncome(s, 0).total;
    const { actions, state } = runAiTurnDetailed(s);
    expect(actions[0]).toEqual({ type: "TRAIN", cityId: s.cities[0].id, unitType: "defender" });
    expect(state.players[0].resources).toBe(0);
    const next = applyAction(state, { type: "END_TURN" });
    if (!next.ok) throw new Error(next.error);
    expect(next.state.players[0].resources).toBe(income);
    expect(getActiveUpkeep(next.state, 0)).toBe(2);
    expect(income).toBeGreaterThanOrEqual(2);
  });

  it("不会为抢募预支本轮现役部队的维护费", () => {
    const s = threatenedIda();
    s.players[0].resources = 3;
    addUnit(s, 0, "warrior", 4, 4);
    const { actions, state } = runAiTurnDetailed(s);
    expect(actions.some(a => a.type === "TRAIN")).toBe(false);
    expect(state.players[0].resources).toBe(2);
  });

  it("下轮停收或敌军尚不能进城时，保留常规征兵预算", () => {
    const fall = threatenedIda(mountain, wilds);
    expect(getUpcomingIncome(fall, 0).total).toBe(0);
    for (const s of [fall, threatenedIda(wilds, forest, 3)])
      expect(runAiTurnDetailed(s).actions.some(a => a.type === "TRAIN")).toBe(false);
  });
});
