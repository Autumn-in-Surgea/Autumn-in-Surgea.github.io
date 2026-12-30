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
    expect(threats.canOccupy.get(13)).toContain(ship.id);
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
    addCity(s,7,5);
    updateVisibility(s);
    const village = 5 * s.options.size + 7;
    expect(s.players[0].explored).not.toContain(village);
    const result = turn(s);
    expect(result.actions.slice(0,2)).toEqual([
      {type:"ATTACK",unitId:rider.id,targetId:rival.id},
      {type:"MOVE",unitId:rider.id,to:village},
    ]);
  });

  it("interrupts a queue only if a funded replacement can defend before the enemy arrives", () => {
    const s = battlefield();
    s.options.quickMode = false;
    s.round = 3;
    s.players[0].resources = 0;
    s.cities[0].training = { unitType: "catapult", orderedRound: 2, readyRound: 5, paidStars: 8 };
    addUnit(s, 1, "warrior", 2, 1);
    const before = structuredClone(s);
    const result = turn(s);
    expect(result.actions.slice(0, 2)).toEqual([
      { type: "CANCEL_TRAINING", cityId: s.cities[0].id },
      { type: "TRAIN", cityId: s.cities[0].id, unitType: "defender" },
    ]);
    expect(result.state.units.some(u => u.owner === 0 && u.x === 1 && u.y === 1)).toBe(true);
    expect(s).toEqual(before);
    expect(runAiTurnDetailed(s, 1).actions.some(a => a.type === "CANCEL_TRAINING")).toBe(false);
    s.round = 4;
    // Two stars left on the order are enough for a warrior.
    expect(turn(s).actions[1]).toMatchObject({ type: "TRAIN", unitType: "warrior" });
    s.round = 5;
    const unfunded = turn(s);
    expect(unfunded.actions.some(a => a.type === "CANCEL_TRAINING" || a.type === "TRAIN")).toBe(false);
    expect(unfunded.state.cities[0].training).toEqual(s.cities[0].training);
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
    expect(result.state.units.find(u => u.x === 1 && u.y === 1)).toMatchObject({ type: "warrior", moved: true });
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

describe("守城优先级", () => {
  it.each(["normal", "hard"] as const)("在%s档只按已知边界预防性驻守，和约或未知领土不牵制守军", difficulty => {
    const s = battlefield();
    s.options.difficulty = difficulty;
    s.options.quickMode = true;
    s.players[0].resources = 0;
    const guard = addUnit(s, 0, "warrior", 1, 1);
    const town = addCity(s, 5, 1, 1);
    addCity(s, 1, 5);
    const border = town.territory.filter(id => s.tiles[id].x === 4);
    s.players[0].visible = [...s.cities[0].territory];
    const held = (g: GameState) => turn(g).state.units.find(u => u.id === guard.id);
    expect(held(s)).toMatchObject({ x: 1, y: 1 });
    const unknown = structuredClone(s);
    unknown.players[0].explored = unknown.players[0].explored.filter(id => !town.territory.includes(id));
    expect(held(unknown)).not.toMatchObject({ x: 1, y: 1 });
    unknown.players[0].explored.push(...border);
    expect(held(unknown)).toMatchObject({ x: 1, y: 1 });
    s.options.mode = "score";
    s.players[0].peaceWith = [1];
    s.players[1].peaceWith = [0];
    addUnit(s, 1, "rider", 2, 1);
    expect(held(s)).not.toMatchObject({ x: 1, y: 1 });
  });

  it("用能进城的轻骑兵回防，避免选中已行动的工兵或拉走邻城唯一守军", () => {
    const s = battlefield();
    s.players[0].resources = 0;
    s.options.quickMode = true;
    const post = addCity(s, 4, 1, 0);
    const guard = addUnit(s, 0, "defender", post.x, post.y);
    addUnit(s, 0, "defender", 1, 2).moved = true;
    const rider = addUnit(s, 0, "rider", 1, 3);
    addUnit(s, 1, "defender", 2, 1);
    addUnit(s, 1, "rider", 5, 1);
    const result = turn(s);
    expect(result.actions[0]).toEqual({ type: "MOVE", unitId: rider.id, to: 13 });
    expect(result.state.units.find(u => u.id === rider.id)).toMatchObject({ x: 1, y: 1 });
    expect(result.state.units.find(u => u.id === guard.id)).toMatchObject({ x: 4, y: 1 });
  });

  it("敌军进城在即，先守空城再考虑腹地升级", () => {
    const s = battlefield();
    s.options.quickMode = false;
    s.players[0].resources = 2;
    s.cities[0].population = 1;
    s.tiles[12].resource = "fruit";
    const town = addCity(s, 6, 5, 0);
    addUnit(s, 1, "knight", 8, 5);
    const result = runAiTurnDetailed(s, 1);
    expect(result.actions[0]).toEqual({ type: "TRAIN", unitType: "warrior", cityId: town.id });
    expect(result.state.units.some(u => u.owner === 0 && u.x === 6 && u.y === 5)).toBe(true);
  });

  it("两城同时面临敌人进驻时，有限的军费优先保证两处都有守军", () => {
    const s = battlefield();
    s.options.quickMode = false;
    s.players[0].resources = 4;
    addCity(s, 6, 5, 0);
    addUnit(s, 1, "warrior", 2, 1);
    addUnit(s, 1, "warrior", 6, 4);
    const result = turn(s);
    for (const city of s.cities.filter(c => c.owner === 0)) {
      expect(result.state.units.find(u => u.x === city.x && u.y === city.y))
        .toMatchObject({ owner: 0, type: "warrior" });
    }
  });

  it("有第二支来敌逼近时，守军不会为追杀残兵而让城", () => {
    const s = battlefield();
    s.options.quickMode = true;
    s.players[0].resources = 0;
    const guard = addUnit(s, 0, "swordsman", 1, 1);
    addUnit(s, 1, "warrior", 2, 1).hp = 1;
    addUnit(s, 1, "warrior", 1, 3);
    const result = turn(s);
    expect(result.state.units.find(u => u.id === guard.id)).toMatchObject({ x: 1, y: 1 });
  });

  it("守军可能被击溃时，预留断税后的军饷，有结余时仍能采集", () => {
    const s = battlefield();
    s.options.quickMode = false;
    s.players[0].technologies = ["organization"];
    s.players[0].resources = 4;
    s.tiles[12].resource = "fruit";
    const guard = addUnit(s, 0, "warrior", 1, 1);
    addUnit(s, 0, "warrior", 5, 5);
    addUnit(s, 1, "warrior", 2, 1);
    const harvest = { type: "HARVEST", tileId: 12 };
    expect(chooseAiAction(s)).toEqual(harvest);
    guard.hp = 1;
    expect(chooseAiAction(s)).toEqual({ type: "END_TURN" });
    s.players[0].resources += 2;
    expect(chooseAiAction(s)).toEqual(harvest);
  });

  it("已驻防的边城优先筑墙，安全城仍可领星星", () => {
    const s = battlefield();
    s.options.quickMode = true;
    s.players[0].resources = 0;
    const city = s.cities[0];
    Object.assign(city, { level: 3, pendingRewards: 1, pendingRewardLevels: [3], claimedRewards: ["income"] });
    addUnit(s, 0, "warrior", 1, 1);
    expect(turn(s).actions[0]).toMatchObject({ type: "CITY_REWARD", reward: "resources" });
    addCity(s, 5, 1, 1);
    expect(turn(s).actions[0]).toMatchObject({ type: "CITY_REWARD", reward: "defense" });
  });
});
