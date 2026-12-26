import { afterEach, expect, it } from "vitest";
import {
  applyAction, getActiveUpkeep, getIncome, getNavalUpgradeRefund, getPendingUpkeep, getSpendableStars,
  getTrainingRefund, getUnitTrainingRounds, getUnitUpkeep, tileAt, UNITS, validateAction,
  type Action, type GameState,
} from "../../src/game";
import { getMaintenanceBudget } from "../../src/game/ai/economy";
import { observe } from "../../src/game/ai/knowledge";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { addUnit, battlefield } from "./helpers";

// Replace only the definitions under test, then restore the original references.
const original = { ...UNITS };
afterEach(() => { Object.assign(UNITS, original); });

function apply(game: GameState, action: Action) {
  const result = applyAction(game, action);
  expect(result.ok, result.error).toBe(true);
  return result.state;
}

const end = { type: "END_TURN" } as const;
const nextRound = (game: GameState) => apply(apply(game, end), end);

function dockyard() {
  const game = battlefield();
  const raft = addUnit(game, 0, "raft", 2, 1);
  tileAt(game, raft).terrain = "shallow";
  return { game, unitId: raft.id };
}

it("每个兵种独立定义非负整数工期和维护费，快速模式与特殊人物保留豁免", () => {
  const game = battlefield();
  for (const def of Object.values(UNITS)) {
    for (const amount of [def.trainingRounds, def.upkeep]) {
      expect(Number.isSafeInteger(amount), def.id).toBe(true);
      expect(amount, def.id).toBeGreaterThanOrEqual(0);
    }
    expect(getUnitUpkeep(game, { type: def.id, heroId: "myoukin" })).toBe(0);
  }
  UNITS.dagger = { ...UNITS.dagger, upkeep: 2 };
  UNITS.rider = { ...UNITS.rider, trainingRounds: 3, upkeep: 0 };
  expect(getUnitUpkeep(game, { type: "dagger" })).toBe(2);
  expect(getUnitUpkeep(game, { type: "rider" })).toBe(0);
  expect(getUnitTrainingRounds(game, "rider")).toBe(3);
  game.options.quickMode = true;
  expect(getUnitUpkeep(game, { type: "dagger" })).toBe(0);
  expect(getUnitTrainingRounds(game, "rider")).toBe(0);
});

it("陆军训练与舰船改装独立排期，交付、存档、退款与 AI 预算沿用各自数值", () => {
  UNITS.archer = { ...UNITS.archer, trainingRounds: 2, upkeep: 3 };
  UNITS.scout = { ...UNITS.scout, trainingRounds: 4, upkeep: 2 };
  UNITS.raft = { ...UNITS.raft, upkeep: 1 };
  const { game, unitId } = dockyard();
  const training = apply(game, { type: "TRAIN", cityId: game.cities[0].id, unitType: "archer" });
  const refit = apply(training, { type: "UPGRADE_NAVAL", unitId, unitType: "scout" });
  expect(refit.cities[0].training?.readyRound).toBe(3);
  expect(refit.units[0].navalTraining?.readyRound).toBe(5);
  expect(getActiveUpkeep(refit, 0)).toBe(1);
  expect(getPendingUpkeep(refit, 0)).toBe(4);
  expect(getMaintenanceBudget(refit, observe(refit)).recurringRoom).toBe(getIncome(refit, 0) - 5);
  // Existing orders keep the agreed delivery date after the balance changes.
  UNITS.scout = { ...UNITS.scout, trainingRounds: 1 };
  const second = nextRound(deserializeGame(serializeGame(refit)));
  expect(getTrainingRefund(second, second.cities[0])).toBe(Math.floor(UNITS.archer.cost / 2));
  expect(getNavalUpgradeRefund(second, second.units[0])).toBe(Math.floor(UNITS.scout.cost * 3 / 4));
  const third = nextRound(second);
  expect(getActiveUpkeep(third, 0)).toBe(1);
  expect(getMaintenanceBudget(third, observe(third)).recurringRoom).toBe(getIncome(third,0)-5);
  expect(getPendingUpkeep(third, 0)).toBe(1);
  const fifth = nextRound(nextRound(third));
  expect(getActiveUpkeep(fifth, 0)).toBe(3);
  expect(getPendingUpkeep(fifth, 0)).toBe(0);
  expect(apply(fifth, end).players[0].resources).toBe(fifth.players[0].resources - 3);
});

it("改成免维护的舰种时，预估节省原舰费用，交付后取消欠费状态", () => {
  UNITS.raft = { ...UNITS.raft, upkeep: 2 };
  UNITS.scout = { ...UNITS.scout, trainingRounds: 1, upkeep: 0 };
  const { game, unitId } = dockyard();
  game.players[0].allowOverspend = true;
  game.players[0].resources = UNITS.scout.cost;
  const ordered = apply(game, { type: "UPGRADE_NAVAL", unitId, unitType: "scout" });
  expect(getPendingUpkeep(ordered, 0)).toBe(-2);
  const suspended = apply(ordered, end);
  expect(suspended.units[0].upkeep).toBe("suspended");
  expect(getPendingUpkeep(suspended, 0)).toBe(0);
  const delivered = apply(suspended, end);
  expect(delivered.units[0].type).toBe("scout");
  expect(delivered.units[0].upkeep).toBeUndefined();
  expect(getActiveUpkeep(delivered, 0)).toBe(0);
});

it("改成即时交付的舰种时免收本回合维护费并清除旧订单", () => {
  UNITS.bomber = { ...UNITS.bomber, trainingRounds: 0, upkeep: 3 };
  UNITS.raft = { ...UNITS.raft, upkeep: 1 };
  const { game, unitId } = dockyard();
  game.players[0].resources = UNITS.bomber.cost + 2;
  const ordered = apply(game, { type: "UPGRADE_NAVAL", unitId, unitType: "rammer" });
  const change = { type: "UPGRADE_NAVAL", unitId, unitType: "bomber" } as const;
  expect(validateAction(ordered, change)).toBeNull();
  const delivered = apply(ordered, change);
  expect(delivered.units[0].navalTraining).toBeUndefined();
  expect(delivered.units[0].type).toBe("bomber");
  expect(getSpendableStars(delivered, 0)).toBe(2);
  expect(getActiveUpkeep(delivered, 0)).toBe(0);
  expect(getActiveUpkeep(nextRound(delivered), 0)).toBe(3);
  expect(nextRound(delivered).units[0].type).toBe("bomber");
});
