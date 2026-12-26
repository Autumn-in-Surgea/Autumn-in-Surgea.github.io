import { describe, expect, it } from "vitest";
import {
  applyAction,
  canCancelNavalUpgrade,
  canCancelTraining,
  canEditNavalUpgrade,
  canEditTraining,
  DEFAULT_OPTIONS,
  getActiveUpkeep,
  getDeferredUpkeep,
  getCityUnitCount,
  getNavalUpgradeOrderCost,
  getNavalUpgradeRefund,
  getPendingUpkeep,
  getReachableTiles,
  getTrainingOrderCost,
  getTrainingRefund,
  getTrainingRounds,
  getUnitTrainingRounds,
  previewCombat,
  runAiTurnDetailed,
  tileAt,
  UNITS,
  type Action,
  type GameState,
  type UnitType,
} from "../../src/game";
import { observedActionTile } from "../../src/store/actionPlayback";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { addUnit, battlefield, newGame } from "./helpers";

const END: Action = { type: "END_TURN" };

function apply(game: GameState, action: Action): GameState {
  const result = applyAction(game, action);
  expect(result.ok, result.error).toBe(true);
  return result.state;
}

function train(game: GameState, unitType: UnitType = "archer"): Action {
  return { type: "TRAIN", cityId: game.cities[game.currentPlayer].id, unitType };
}

function dockedRaft() {
  const game = battlefield();
  game.options.quickMode = false;
  const raft = addUnit(game, 0, "raft", 2, 1);
  raft.hp = 7;
  raft.carried = { type: "warrior", maxHp: 10, veteran: false, kills: 0 };
  tileAt(game, raft).terrain = "shallow";
  tileAt(game, { x: 2, y: 0 }).terrain = "shallow";
  return { game, raft };
}

describe("training speed rules", () => {
  it("uses unit-specific durations in every scenario and honors quick mode", () => {
    expect(DEFAULT_OPTIONS.quickMode).toBe(false);
    for (const scenario of ["fair", "story", "free"] as const) {
      const standard = newGame({ scenario });
      const quick = newGame({ scenario, quickMode: true });
      expect(standard.options.quickMode).toBe(false);
      expect(quick.options.quickMode).toBe(true);
      for (const def of Object.values(UNITS)) {
        const recruitable = def.trainable || ["scout", "rammer", "bomber"].includes(def.id);
        const rounds = !recruitable || ["warrior", "defender", "scout"].includes(def.id) ? 0
          : ["catapult", "bomber"].includes(def.id) ? 3 : 1;
        expect(getUnitTrainingRounds(standard, def.id), def.id).toBe(rounds);
        expect(getUnitTrainingRounds(quick, def.id), def.id).toBe(0);
      }
    }
  });

  it.each([true, undefined])("trains immediately in quick and legacy saves, quick=%s", quickMode => {
    const game = battlefield();
    game.options.quickMode = quickMode;
    const loaded = deserializeGame(serializeGame(game));
    expect(getTrainingRounds(loaded, loaded.cities[0], "rider")).toBe(0);
    const after = apply(loaded, train(loaded, "rider"));
    expect(after.cities[0].training).toBeUndefined();
    expect(after.units[0]).toMatchObject({ moved: true, attacked: true, escapeUsed: true });
    expect(getReachableTiles(after, after.units[0].id)).toEqual([]);
  });

  it.each([["warrior", 1], ["defender", 2]] as const)("fields %s immediately, ready to act next turn", (type, fee) => {
    const game = battlefield();
    game.options.quickMode = false;
    const enemy = addUnit(game, 1, "warrior", 1, 2);
    game.players[0].resources = UNITS[type].cost - 1;
    expect(applyAction(game, train(game, type)).error).toContain("星星不足");
    game.players[0].resources++;
    const after = apply(game, train(game, type));
    expect(after.cities[0].training).toBeUndefined();
    expect(getActiveUpkeep(after, 0)).toBe(0);
    expect(getDeferredUpkeep(after, 0)).toBe(fee);
    expect(after.units.find(u => u.owner === 0)).toMatchObject({ type, moved: true, attacked: true });
    const enemyTurn = apply(after, END);
    expect(enemyTurn.players[0].resources).toBe(0);
    expect(enemyTurn.units).toHaveLength(2);
    const delivered = apply(enemyTurn, END);
    expect(getActiveUpkeep(delivered, 0)).toBe(fee);
    const recruit = delivered.units.find((unit) => unit.owner === 0)!;
    expect(recruit).toMatchObject({ type, x: 1, y: 1, moved: false, attacked: false });
    expect(previewCombat(delivered, recruit.id, enemy.id).canAttack).toBe(true);
  });

  it("delivers artillery in three rounds and defers its two-star upkeep for the delivery turn", () => {
    const game = battlefield();
    game.options.quickMode = false;
    let state = apply(game, train(game, "catapult"));
    for (const refund of [8, 5, 2]) {
      const city = state.cities[0];
      expect(city.training).toMatchObject({ unitType: "catapult", readyRound: 4, paidStars: 8 });
      expect(getTrainingRefund(state, city)).toBe(refund);
      expect(getPendingUpkeep(state, 0)).toBe(2);
      expect(getActiveUpkeep(state, 0)).toBe(0);
      state = apply(apply(deserializeGame(serializeGame(state)), END), END);
    }
    expect(state.cities[0].training).toBeUndefined();
    expect(state.units[0]).toMatchObject({ type: "catapult", moved: false, attacked: false });
    expect(getPendingUpkeep(state, 0)).toBe(0);
    expect(getActiveUpkeep(state, 0)).toBe(0);
    expect(getDeferredUpkeep(state, 0)).toBe(2);
    const opponent = apply(deserializeGame(serializeGame(state)), END);
    expect(opponent.players[0].resources).toBe(state.players[0].resources);
    const next = apply(opponent, END);
    expect(apply(next, END).players[0].resources).toBe(next.players[0].resources - 2);
  });

  it("charges once, locks the order at end of turn, and delivers on the next owning turn", () => {
    const game = battlefield();
    game.options.quickMode = false;
    const city = game.cities[0];
    addUnit(game, 0, "giant", 3, 3).independent = true;
    expect(getCityUnitCount(game, city)).toBe(0);
    expect(getTrainingRounds(game, city, "archer")).toBe(1);
    const ordered = apply(game, train(game));
    expect(ordered.players[0].resources).toBe(100 - UNITS.archer.cost);
    expect(ordered.cities[0].training).toEqual({
      unitType: "archer", readyRound: 2, orderedRound: 1, paidStars: UNITS.archer.cost,
    });
    expect(canEditTraining(ordered, ordered.cities[0])).toBe(true);
    expect(ordered.units.some((u) => u.type === "archer")).toBe(false);
    expect(applyAction(ordered, train(ordered)).ok).toBe(false);
    const opponentTurn = apply(ordered, END);
    expect(opponentTurn.cities[0].training).toBeDefined();
    expect(canEditTraining(opponentTurn, opponentTurn.cities[0])).toBe(false);
    expect(applyAction(opponentTurn, { type: "CANCEL_TRAINING", cityId: city.id }).ok).toBe(false);
    const saved = deserializeGame(serializeGame(opponentTurn));
    expect(saved).toEqual(opponentTurn);
    const ownTurn = apply(saved, END);
    expect(ownTurn.round).toBe(2);
    expect(ownTurn.cities[0].training).toBeUndefined();
    expect(ownTurn.players[0].resources).toBe(100 - UNITS.archer.cost - UNITS.giant.upkeep + 3);
    const recruit = ownTurn.units.find((unit) => unit.type === "archer")!;
    expect(recruit).toMatchObject({
      owner: 0, homeCityId: city.id, x: city.x, y: city.y, moved: false, attacked: false,
    });
    expect(getReachableTiles(ownTurn, recruit.id).length).toBeGreaterThan(0);
    expect(getCityUnitCount(ownTurn, city)).toBe(1);
    expect(apply(apply(ownTurn, END), END).units.filter((u) => u.type === "archer")).toHaveLength(1);
  });

  it("applies only the cost difference on replacement and refunds cancellation before the turn ends", () => {
    const game = battlefield();
    game.options.quickMode = false;
    game.players[0].resources = UNITS.swordsman.cost;
    const city = game.cities[0];
    const switchTo: Action = { type: "TRAIN", cityId: city.id, unitType: "swordsman" };
    const cancel: Action = { type: "CANCEL_TRAINING", cityId: city.id };
    const ordered = deserializeGame(serializeGame(apply(game, train(game, "rider"))));
    expect(getTrainingOrderCost(ordered, ordered.cities[0], "swordsman")).toBe(2);
    expect(applyAction(ordered, { ...switchTo, unitType: "knight" })).toMatchObject({ ok: false, state: ordered });
    const changed = apply(ordered, switchTo);
    expect(changed.players[0].resources).toBe(0);
    expect(changed.cities[0].training).toMatchObject({ unitType: "swordsman", readyRound: 2 });
    expect(getTrainingRefund(changed, changed.cities[0])).toBe(UNITS.swordsman.cost);

    const lower = apply(changed, train(changed));
    expect(lower.players[0].resources).toBe(2);
    expect(lower.cities[0].training).toMatchObject({ unitType: "archer", readyRound: 2 });
    const cancelled = apply(lower, cancel);
    expect(cancelled.players[0].resources).toBe(UNITS.swordsman.cost);
    expect(cancelled.cities[0].training).toBeUndefined();
    expect(applyAction(cancelled, cancel).ok).toBe(false);
    expect(apply(cancelled, switchTo).cities[0].training?.unitType).toBe("swordsman");
    expect(Array.from({ length: 4 }).reduce<GameState>(state => apply(state, END), cancelled).units).toHaveLength(0);
  });

  it("honors a legacy three-turn queue and rounds remaining training refunds down", () => {
    const game = battlefield();
    game.options.quickMode = false;
    const cityId = game.cities[0].id;
    game.cities[0].training = { unitType: "swordsman", orderedRound: 1, readyRound: 4, paidStars: UNITS.swordsman.cost };
    const ordered = deserializeGame(serializeGame(game));
    expect(apply(ordered, train(ordered)).cities[0].training?.readyRound).toBe(2);
    const roundTwo = apply(apply(ordered, END), END);
    const roundThree = apply(apply(roundTwo, END), END);
    expect(apply(apply(roundThree, END), END).units[0]).toMatchObject({ type: "swordsman" });

    for (const [state, refund] of [[roundTwo, 3], [roundThree, 1]] as const) {
      expect(state.units).toHaveLength(0);
      expect(state.cities[0].training?.readyRound).toBe(4);
      expect(canCancelTraining(state, state.cities[0])).toBe(true);
      expect(applyAction(state, train(state, "rider")).ok).toBe(false);
      expect(getTrainingRefund(state, state.cities[0])).toBe(refund);
      const cancelled = apply(state, { type: "CANCEL_TRAINING", cityId });
      expect(cancelled.players[0].resources).toBe(state.players[0].resources + refund);
      expect(cancelled.cities[0].training).toBeUndefined();
      expect(apply(cancelled, train(cancelled, "rider")).cities[0].training?.unitType).toBe("rider");
      expect(Array.from({ length: 4 }).reduce<GameState>(s => apply(s, END), cancelled).units).toHaveLength(0);
    }
  });

  it("keeps one-round saves without a stored placement round editable", () => {
    const game = battlefield();
    game.options.quickMode = false;
    game.cities[0].training = { unitType: "warrior", readyRound: 2 };
    game.players[0].resources -= UNITS.warrior.cost;
    const restored = deserializeGame(serializeGame(game));
    expect(canEditTraining(restored, restored.cities[0])).toBe(true);
    expect(getTrainingRefund(restored, restored.cities[0])).toBe(UNITS.warrior.cost);
    const replanned = apply(restored, train(restored));
    expect(replanned.cities[0].training?.readyRound).toBe(2);
    expect(apply(apply(restored, END), END).units[0]).toMatchObject({ owner: 0, type: "warrior" });
  });

  it("uses an imported order's original duration and price after balance changes", () => {
    const game = battlefield();
    game.options.quickMode = false;
    game.round = 2;
    const city = game.cities[0];
    city.training = { unitType: "swordsman", orderedRound: 1, readyRound: 3, paidStars: 7 };
    const restored = deserializeGame(serializeGame(game));
    const cancelled = apply(restored, { type: "CANCEL_TRAINING", cityId: city.id });
    expect(cancelled.players[0].resources).toBe(restored.players[0].resources + 3);
  });

  it("holds a completed order across turns until the city center is clear", () => {
    const game = battlefield();
    game.options.quickMode = false;
    const city = game.cities[0];
    city.level = 2;
    const guard = addUnit(game, 0, "defender", city.x, city.y);
    const ordered = apply(game, train(game));
    const blocked = Array.from({ length: 4 }).reduce<GameState>(state => apply(state, END), ordered);
    expect(blocked.round).toBe(3);
    expect(blocked.cities[0].training?.readyRound).toBe(2);
    expect(blocked.units).toHaveLength(1);
    const cancelled = apply(blocked, { type: "CANCEL_TRAINING", cityId: city.id });
    expect(cancelled.players[0].resources).toBe(blocked.players[0].resources);
    expect(cancelled.cities[0].training).toBeUndefined();
    const cleared = apply(blocked, { type: "MOVE", unitId: guard.id, to: blocked.options.size * 2 + 2 });
    expect(cleared.units).toHaveLength(1);
    const delivered = apply(apply(cleared, END), END);
    expect(delivered.cities[0].training).toBeUndefined();
    expect(delivered.units).toHaveLength(2);
  });

  it("rejects training while an enemy occupies the city and cancels an existing order on capture", () => {
    const game = battlefield();
    game.options.quickMode = false;
    const opponentTurn = apply(game, END);
    const ordered = apply(opponentTurn, train(opponentTurn));
    const city = ordered.cities[1];
    const occupier = addUnit(ordered, 0, "warrior", city.x, city.y);
    occupier.capturedTurn = ordered.round;
    const enemyTurnWithNoOrder = structuredClone(ordered);
    delete enemyTurnWithNoOrder.cities[1].training;
    expect(applyAction(enemyTurnWithNoOrder, train(enemyTurnWithNoOrder)).ok).toBe(false);
    const captured = apply(apply(ordered, END), { type: "CAPTURE", unitId: occupier.id });
    expect(captured.cities[1].owner).toBe(0);
    expect(captured.cities[1].training).toBeUndefined();
    expect(captured.units).toHaveLength(1);
  });

  it("rejects malformed options and impossible training orders on import", () => {
    const game = battlefield();
    game.options.quickMode = false;
    const ordered = apply(game, train(game));
    const invalid = JSON.parse(serializeGame(ordered));
    invalid.game.options.quickMode = "false";
    expect(() => deserializeGame(JSON.stringify(invalid))).toThrow("快速模式");
    invalid.game.options.quickMode = true;
    expect(() => deserializeGame(JSON.stringify(invalid))).toThrow("城市训练");
    invalid.game.options.quickMode = false;
    invalid.game.cities[0].training.unitType = "giant";
    expect(() => deserializeGame(JSON.stringify(invalid))).toThrow("城市训练");
    invalid.game.cities[0].training.unitType = "archer";
    invalid.game.cities[0].training.orderedRound = 2;
    expect(() => deserializeGame(JSON.stringify(invalid))).toThrow("城市训练");
    invalid.game.cities[0].training.orderedRound = 1;
    invalid.game.cities[0].training.paidStars = -1;
    expect(() => deserializeGame(JSON.stringify(invalid))).toThrow("城市训练");
  });

  it("lets the AI order a rider and act with it at its next owning turn", () => {
    const game = battlefield();
    game.options.quickMode = false;
    game.players[1].resources = UNITS.rider.cost;
    game.players[1].technologies = ["riding"];
    const opponentTurn = apply(game, END);
    const ai = runAiTurnDetailed(opponentTurn);
    expect(ai.actions.filter((action) => action.type === "TRAIN")).toHaveLength(1);
    expect(ai.state.cities[1].training).toEqual({
      unitType: "rider", readyRound: 2, orderedRound: 1, paidStars: UNITS.rider.cost,
    });
    expect(ai.state.units).toHaveLength(0);
    const replayed = ai.actions.reduce(apply, opponentTurn);
    expect(replayed).toEqual(ai.state);
    const delivered = apply(replayed, END);
    expect(delivered.cities[1].training).toBeUndefined();
    expect(delivered.units[0]).toMatchObject({ owner: 1, moved: false, attacked: false });
    expect(getReachableTiles(delivered, delivered.units[0].id).length).toBeGreaterThan(0);
  });

  it("marks an opponent recruit for serial playback only when currently visible", () => {
    const game = battlefield();
    game.options.quickMode = false;
    game.players[0].explored = [];
    game.players[0].visible = [];
    game.players[0].technologies = [];
    const opponentTurn = apply(game, END);
    const ordered = apply(opponentTurn, train(opponentTurn));
    const before = apply(ordered, END);
    const after = apply(before, END);
    const center = tileAt(after, after.cities[1]).id;
    expect(after.players[0].visible).not.toContain(center);
    expect(observedActionTile(before, after, END, [])).toBeNull();
    after.players[0].explored.push(center);
    expect(observedActionTile(before, after, END, [])).toBeNull();
    after.players[0].visible.push(center);
    expect(observedActionTile(before, after, END, [])).toBe(center);
  });

  it("refits a scout immediately and defers its first two stars of upkeep", () => {
    const { game, raft } = dockedRaft();
    const order: Action = { type: "UPGRADE_NAVAL", unitId: raft.id, unitType: "scout" };
    game.players[0].resources = UNITS.scout.cost - 1;
    expect(applyAction(game, order).error).toContain("星星不足");
    game.players[0].resources++;
    const upgraded = apply(game, order);
    expect(upgraded.units[0]).toMatchObject({
      id: raft.id, type: "scout", carried: raft.carried, hp: 7, moved: true, attacked: true,
    });
    expect(upgraded.units[0].navalTraining).toBeUndefined();
    expect(getPendingUpkeep(upgraded, 0)).toBe(0);
    expect(getActiveUpkeep(upgraded, 0)).toBe(0);
    expect(getDeferredUpkeep(upgraded, 0)).toBe(2);
    expect(getReachableTiles(upgraded, raft.id)).toEqual([]);
    const opponentTurn = apply(upgraded, END);
    expect(opponentTurn.players[0].resources).toBe(0);
    expect(getReachableTiles(apply(opponentTurn, END), raft.id)).toContain(tileAt(game, { x: 2, y: 0 }).id);
  });

  it.each(["scout", "bomber"] as const)("keeps an old one-turn %s refit due on its original turn", unitType => {
    const { game, raft } = dockedRaft();
    raft.navalTraining = { unitType, orderedRound: 1, readyRound: 2, paidStars: UNITS[unitType].cost };
    const saved = deserializeGame(serializeGame(game));
    expect(saved.units[0].type).toBe("raft");
    expect(getNavalUpgradeRefund(saved, saved.units[0])).toBe(UNITS[unitType].cost);
    const delivered = apply(apply(saved, END), END);
    expect(delivered.units[0]).toMatchObject({ type: unitType, moved: false, attacked: false });
    expect(delivered.units[0].navalTraining).toBeUndefined();
  });

  it("bills a gunboat one turn after its three-turn refit", () => {
    const { game, raft } = dockedRaft();
    let state = apply(game, { type: "UPGRADE_NAVAL", unitId: raft.id, unitType: "bomber" });
    for (const refund of [15, 10, 5]) {
      expect(state.units[0]).toMatchObject({ type: "raft", navalTraining: { unitType: "bomber", readyRound: 4 } });
      expect(getNavalUpgradeRefund(state, state.units[0])).toBe(refund);
      expect(getPendingUpkeep(state, 0)).toBe(3);
      expect(getActiveUpkeep(state, 0)).toBe(0);
      state = apply(apply(deserializeGame(serializeGame(state)), END), END);
    }
    expect(state.units[0]).toMatchObject({ type: "bomber", moved: false, attacked: false });
    expect(state.units[0].navalTraining).toBeUndefined();
    expect(getPendingUpkeep(state, 0)).toBe(0);
    expect(getActiveUpkeep(state, 0)).toBe(0);
    expect(getDeferredUpkeep(state, 0)).toBe(3);
    const opponent = apply(deserializeGame(serializeGame(state)), END);
    expect(opponent.players[0].resources).toBe(state.players[0].resources);
    const next = apply(opponent, END);
    expect(apply(next, END).players[0].resources).toBe(next.players[0].resources - 3);
  });

  it("keeps a refitting raft targetable and restores a ready ship after its own due turn", () => {
    const { game, raft } = dockedRaft();
    const enemy = addUnit(game, 1, "scout", 3, 1);
    enemy.carried = structuredClone(raft.carried);
    tileAt(game, enemy).terrain = "shallow";
    const order: Action = { type: "UPGRADE_NAVAL", unitId: raft.id, unitType: "rammer" };
    const ordered = apply(game, order);
    expect(ordered.players[0].resources).toBe(100 - UNITS.rammer.cost);
    expect(ordered.units[0]).toMatchObject({ type: "raft", navalTraining: { unitType: "rammer", readyRound: 2 } });
    expect(canEditNavalUpgrade(ordered, ordered.units[0])).toBe(true);
    expect(getReachableTiles(ordered, raft.id)).toEqual([]);

    const opponentTurn = deserializeGame(serializeGame(apply(ordered, END)));
    expect(previewCombat(opponentTurn, enemy.id, raft.id).canAttack).toBe(true);
    expect(applyAction(opponentTurn, { type: "CANCEL_NAVAL_UPGRADE", unitId: raft.id }).ok).toBe(false);
    const finished = apply(opponentTurn, END);
    expect(finished.round).toBe(2);
    expect(finished.units[0]).toMatchObject({
      id: raft.id, type: "rammer", x: 2, y: 1, carried: raft.carried, hp: 7, moved: false, attacked: false,
    });
    expect(finished.units[0].navalTraining).toBeUndefined();
    expect(getReachableTiles(finished, raft.id)).toContain(tileAt(game, { x: 2, y: 0 }).id);

    // A saved two-turn refit still uses its original delivery date and refund.
    opponentTurn.units[0].navalTraining!.readyRound = 3;
    const pending = apply(deserializeGame(serializeGame(opponentTurn)), END);
    expect(pending.round).toBe(2);
    expect(canEditNavalUpgrade(pending, pending.units[0])).toBe(false);
    expect(canCancelNavalUpgrade(pending, pending.units[0])).toBe(true);
    expect(applyAction(pending, { ...order, unitType: "bomber" }).ok).toBe(false);

    const refund = getNavalUpgradeRefund(pending, pending.units[0]);
    expect(refund).toBe(2);
    const cancelled = apply(pending, { type: "CANCEL_NAVAL_UPGRADE", unitId: raft.id });
    expect(cancelled.players[0].resources).toBe(pending.players[0].resources + refund);
    expect(cancelled.units[0]).toMatchObject({ id: raft.id, type: "raft", carried: raft.carried, hp: 7 });
    expect(cancelled.units[0].navalTraining).toBeUndefined();
    expect(getReachableTiles(cancelled, raft.id)).toContain(tileAt(game, { x: 2, y: 0 }).id);

    expect(apply(apply(pending, END), END).units[0].type).toBe("rammer");
  });

  it("charges the naval replacement difference and refunds an unstarted refit", () => {
    const { game, raft } = dockedRaft();
    raft.moved = true;
    raft.attacked = true;
    const order: Action = { type: "UPGRADE_NAVAL", unitId: raft.id, unitType: "rammer" };
    const ordered = apply(game, order);
    expect(getNavalUpgradeOrderCost(ordered, ordered.units[0], "bomber")).toBe(10);
    const amended = apply(ordered, { ...order, unitType: "bomber" });
    expect(amended.players[0].resources).toBe(100 - UNITS.bomber.cost);
    expect(amended.units[0].navalTraining).toEqual({
      unitType: "bomber", readyRound: 4, orderedRound: 1, paidStars: UNITS.bomber.cost,
    });
    const immediate = apply(amended, { ...order, unitType: "scout" });
    expect(immediate.players[0].resources).toBe(100 - UNITS.scout.cost);
    expect(immediate.units[0].type).toBe("scout");
    expect(immediate.units[0].navalTraining).toBeUndefined();
    expect(getPendingUpkeep(immediate, 0)).toBe(0);
    expect(getActiveUpkeep(immediate, 0)).toBe(0);
    expect(getDeferredUpkeep(immediate, 0)).toBe(2);
    const cancelled = apply(amended, { type: "CANCEL_NAVAL_UPGRADE", unitId: raft.id });
    expect(cancelled.players[0].resources).toBe(100);
    expect(cancelled.units[0].navalTraining).toBeUndefined();
    expect(cancelled.units[0]).toMatchObject({ type: "raft", moved: true, attacked: true });
  });
});
