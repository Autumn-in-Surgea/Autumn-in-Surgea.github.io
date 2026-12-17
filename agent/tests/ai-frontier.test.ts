import { describe, expect, it } from "vitest";
import {
  applyAction, chooseAiAction, getActiveUpkeep, getIncome, previewCombat,
  runAiTurnDetailed, updateVisibility,
} from "../../src/game";
import type { GameState } from "../../src/game";
import { buildThreatMap, incomingDamage, observe } from "../../src/game/ai/knowledge";
import { addCity, addUnit, battlefield } from "./helpers";

function turn(s: GameState) {
  const result = runAiTurnDetailed(s);
  let replay = s;
  for (const command of result.actions) {
    const step = applyAction(replay, command);
    expect(step.error, JSON.stringify(command)).toBeUndefined();
    replay = step.state;
  }
  expect(replay).toEqual(result.state);
  return result;
}

describe.each(["easy", "normal", "hard"] as const)("%s city defence", difficulty => {
  it("holds instead of trading a mounted garrison for a few points of damage", () => {
    const s = battlefield();
    s.options.difficulty = difficulty;
    s.players[0].resources = 1;
    const guard = addUnit(s, 0, "rider", 1, 1);
    const rival = addUnit(s, 1, "defender", 2, 1);
    s.tiles[14].terrain = "forest";
    updateVisibility(s);
    const order = { type: "ATTACK", unitId: guard.id, targetId: rival.id } as const;
    expect(previewCombat(s, guard.id, rival.id)).toMatchObject({ damage: 3, retaliation: 9 });
    const bad = applyAction(s, order).state;
    const enemyTurn = applyAction(bad, { type: "END_TURN" }).state;
    expect(previewCombat(enemyTurn, rival.id, guard.id).damage).toBe(1);
    const result = turn(s);
    expect(result.actions).not.toContainEqual(order);
    expect(result.state.units.find(u => u.id === guard.id)).toMatchObject({ hp: 10, x: 1, y: 1 });
  });

  it("does not advance out of town when another unit can walk straight in", () => {
    const s = battlefield();
    s.options.difficulty = difficulty;
    const rider = addUnit(s, 0, "rider", 1, 1);
    addUnit(s, 1, "warrior", 2, 1).hp = 1;
    addUnit(s, 1, "defender", 0, 1);
    const after = turn(s).state;
    expect(after.units.find(u => u.id === rider.id)).toMatchObject({ x: 1, y: 1 });
  });

  it.each([true, false])("keeps fragile recruits out of a rammer's reach, quick=%s", quickMode => {
    const s = battlefield();
    s.options = { ...s.options, quickMode, difficulty };
    s.cities[0].level = 4;
    s.players[0].resources = 15;
    s.players[0].technologies = ["strategy","mathematics","archery","smithery"];
    addUnit(s, 0, "warrior", 3, 2);
    const ship = addUnit(s, 1, "rammer", 2, 1);
    ship.carried = { type: "warrior", kills: 0, maxHp: 10, veteran: false };
    s.tiles[14].terrain = "shallow";
    updateVisibility(s);
    const k = observe(s), threats = buildThreatMap(s, k, true);
    const exposed = { type: "catapult" as const, owner: 0, hp: 10, maxHp: 10 };
    expect(incomingDamage(s, k, threats, exposed, 13)).toBeGreaterThanOrEqual(10);
    const order = chooseAiAction(s);
    if (!quickMode) {
      // A rammer can land in the empty city before any recruit arrives.
      expect(threats.canOccupy.get(13)).toContain(ship.id);
      expect(order.type).not.toBe("TRAIN");
      return;
    }
    expect(order.type).toBe("TRAIN");
    const after = applyAction(s, order).state;
    const defender = after.units.find(u => u.x === 1 && u.y === 1)!;
    expect(defender).toBeDefined();
    expect(["warrior", "defender", "swordsman"]).toContain(defender.type);
    const response = applyAction(after, { type: "END_TURN" }).state;
    expect(previewCombat(response, ship.id, defender.id).damage).toBeLessThan(defender.hp);
  });
});

describe("early expansion", () => {
  it("replans the rider's escape when advancing on a kill reveals a new village", () => {
    const s = battlefield();
    s.players[0].resources = 2;
    s.players[0].technologies = ["riding"];
    s.players[0].explored = [];
    const rider = addUnit(s,0,"rider",5,5);
    const rival = addUnit(s,1,"warrior",6,5);
    rival.hp = 1;
    addCity(s,8,5);
    updateVisibility(s);
    const village = 5 * s.options.size + 8;
    expect(s.players[0].explored).not.toContain(village);
    const result = turn(s);
    expect(result.actions.slice(0,2)).toEqual([
      {type:"ATTACK",unitId:rider.id,targetId:rival.id},
      {type:"MOVE",unitId:rider.id,to:village},
    ]);
  });

  it("keeps an existing order under siege because a replacement cannot defend immediately", () => {
    const s = battlefield();
    s.options.quickMode = false;
    s.round = 3;
    s.players[0].resources = 0;
    s.cities[0].training = { unitType: "catapult", orderedRound: 2, readyRound: 5, paidStars: 8 };
    addUnit(s, 1, "warrior", 2, 1);
    const before = structuredClone(s);
    const result = turn(s);
    expect(result.actions.some(a => a.type === "CANCEL_TRAINING" || a.type === "TRAIN")).toBe(false);
    expect(result.state.cities[0].training).toEqual(s.cities[0].training);
    expect(s).toEqual(before);
    expect(runAiTurnDetailed(s, 1).actions.some(a => a.type === "CANCEL_TRAINING")).toBe(false);
    s.round = 4;
    expect(turn(s).actions.some(a => a.type === "CANCEL_TRAINING")).toBe(false);
  });

  it.each([true, false])("recruits a second explorer before expensive research or delayed orders, quick=%s", quickMode => {
    const s = battlefield();
    s.options.quickMode = quickMode;
    s.players[0].technologies = ["organization","riding","strategy","mathematics","smithery"];
    s.players[0].resources = 11;
    s.cities[0].level = 2;
    addUnit(s, 0, "warrior", 3, 1);
    addCity(s, 4, 1);
    addCity(s, 1, 5);
    expect(chooseAiAction(s)).toEqual({ type: "TRAIN", cityId: s.cities[0].id, unitType: "warrior" });
    const result = turn(s);
    expect(result.state.units.some(u => u.capturedTurn === 1 && u.x === 4 && u.y === 1)).toBe(true);
    if (!quickMode) {
      expect(result.state.cities[0].training).toMatchObject({ unitType: "warrior", readyRound: 2 });
      expect(result.state.units.some(u => u.x === 1 && u.y === 1)).toBe(false);
    }
    const next = applyAction(result.state, { type: "END_TURN" }).state;
    expect(next.units.some(u => u.type === "warrior" && u.x === 1 && u.y === 1)).toBe(true);
    expect(getIncome(next, 0)).toBeGreaterThan(getActiveUpkeep(next, 0));
  });

  it("sends the second explorer toward a different village", () => {
    const s = battlefield();
    s.players[0].resources = 2;
    s.cities[0].level = 2;
    const second = addUnit(s, 0, "warrior", 2, 2);
    addUnit(s, 0, "warrior", 3, 1);
    addCity(s, 4, 1);
    addCity(s, 1, 5);
    const result = turn(s);
    expect(result.state.units.find(u => u.id === second.id)?.y).toBe(3);
  });
});
