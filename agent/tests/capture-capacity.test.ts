import { describe, expect, it } from "vitest";
import {
  applyAction, getActiveUpkeep, getCityStats, getPendingUpkeep, tileAt, unitAt, validateAction,
  type Action, type GameState,
} from "../../src/game";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { addCity, addUnit, battlefield } from "./helpers";

function act(game: GameState, action: Action) {
  const result = applyAction(game, action);
  expect(result.ok, result.error).toBe(true);
  return result.state;
}

const nextRound = (game: GameState) => act(act(game, { type: "END_TURN" }), { type: "END_TURN" });

// A converted unit can take the last slot after the order was accepted.
function blockedOrder(unitType: "rider" | "archer", garrison = false, legacyDuration?: number) {
  const game = battlefield(), home = game.cities[0];
  game.options.quickMode = false;
  if (garrison) {
    home.level++;
    addUnit(game, 0, "warrior", home.x, home.y);
  }
  const village = addCity(game, 5, 5);
  const medic = addUnit(game, 0, "mindBender", 4, 5);
  const captor = addUnit(game, 1, "warrior", village.x, village.y);
  const ordered = act(game, { type: "TRAIN", cityId: home.id, unitType });
  if (legacyDuration) ordered.cities[0].training!.readyRound = ordered.round + legacyDuration;
  const converted = act(ordered, { type: "CONVERT", unitId: medic.id, targetId: captor.id });
  const full = deserializeGame(serializeGame(nextRound(converted)));
  return { full, captor, home };
}

describe("占村后的驻属名额", () => {
  it.each([false, true])("快速模式 %s，驻守不转属，占领当回合原城可以下达训练命令", quickMode => {
    const game = battlefield(), home = game.cities[0];
    game.options.quickMode = quickMode;
    const village = addCity(game, 5, 5);
    const captor = addUnit(game, 0, "warrior", 4, 5);
    addUnit(game, 0, "rider", 2, 2);
    const train = { type: "TRAIN", unitType: "warrior", cityId: home.id } as const;
    const full = nextRound(act(game, { type: "MOVE", unitId: captor.id, to: tileAt(game, village).id }));
    expect(getCityStats(full, full.cities[0])).toMatchObject({ units: 2, capacity: 2 });
    expect(validateAction(full, train)).toContain("人口");

    const captured = act(full, { type: "CAPTURE", unitId: captor.id });
    expect(unitAt(captured, village)?.homeCityId).toBe(village.id);
    expect(getCityStats(captured, captured.cities[0])).toMatchObject({ units: 1, capacity: 2 });
    expect(getCityStats(captured, captured.cities[2])).toMatchObject({ units: 1, capacity: 2 });
    const ordered = act(captured, train);
    expect(ordered.round).toBe(full.round);
    if (!quickMode) {
      expect(unitAt(ordered, home)).toBeUndefined();
      expect(ordered.cities[0].training?.readyRound).toBe(full.round + 1);
    }
    const reinforced = quickMode ? ordered : nextRound(ordered);
    expect(unitAt(reinforced, home)?.homeCityId).toBe(home.id);
    expect(getCityStats(reinforced, reinforced.cities[0]).units).toBe(2);
    expect(unitAt(full, village)?.homeCityId).toBe(home.id);
  });

  it("满员阻挡的到期训练在转属时交付一次，维护费随部队交付转为实际开支", () => {
    const { full, captor, home } = blockedOrder("rider");
    expect(full.cities[0].training?.readyRound).toBe(full.round);
    expect(unitAt(full, home)).toBeUndefined();
    expect(getPendingUpkeep(full, 0)).toBe(1);
    const captured = act(full, { type: "CAPTURE", unitId: captor.id });
    expect(unitAt(captured, home)).toMatchObject({ type: "rider", homeCityId: home.id, moved: false, attacked: false });
    expect(captured.cities[0].training).toBeUndefined();
    expect(getCityStats(captured, captured.cities[0]).units).toBe(2);
    expect(getPendingUpkeep(captured, 0)).toBe(0);
    expect(getActiveUpkeep(captured, 0)).toBe(getActiveUpkeep(full, 0) + 1);
    expect(captured.players[0].resources).toBe(full.players[0].resources);
    expect(nextRound(captured).units.filter(u => u.type === "rider")).toHaveLength(1);
  });

  it("旧存档未到期的订单不提前交付，原城中心仍被占用时不叠兵", () => {
    for (const { full, captor, home } of [blockedOrder("archer", false, 2), blockedOrder("rider", true)]) {
      const captured = act(full, { type: "CAPTURE", unitId: captor.id });
      expect(captured.cities[0].training).toEqual(full.cities[0].training);
      expect(unitAt(captured, home)).toEqual(unitAt(full, home));
      expect(captured.units).toHaveLength(full.units.length);
    }
  });

  it("转属后原城仍满员时，到期训练继续等待", () => {
    const { full, captor, home } = blockedOrder("rider");
    addUnit(full, 0, "warrior", 2, 3);
    const captured = act(full, { type: "CAPTURE", unitId: captor.id });
    expect(getCityStats(captured, captured.cities[0])).toMatchObject({ units: 2, capacity: 2 });
    expect(captured.cities[0].training).toEqual(full.cities[0].training);
    expect(unitAt(captured, home)).toBeUndefined();
  });

  it("独立单位占村前后都不占用驻属名额", () => {
    const game = battlefield(), village = addCity(game, 5, 5);
    const captor = addUnit(game, 0, "warrior", 4, 5);
    captor.independent = true;
    addUnit(game, 0, "warrior", 3, 3);
    const ready = nextRound(act(game, { type: "MOVE", unitId: captor.id, to: tileAt(game, village).id }));
    const captured = act(ready, { type: "CAPTURE", unitId: captor.id });
    expect(unitAt(captured, village)?.homeCityId).toBe(village.id);
    expect(getCityStats(captured, captured.cities[0]).units).toBe(1);
    expect(getCityStats(captured, captured.cities[2]).units).toBe(0);
  });
});
