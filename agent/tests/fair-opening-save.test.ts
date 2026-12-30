import { describe, expect, it } from "vitest";
import { applyAction, getUpgradeRewards, UNITS } from "../../src/game";
import { deserializeGame, readTurnUndo, serializeGame } from "../../src/store/save";
import { newGame } from "./helpers";

describe("公平开局调整前后的存档", () => {
  it("无领奖记录的旧公平局按原建城等级补记，保留原有科技和驻军", () => {
    const game = newGame({ civilization: "imperia", aiCount: 4 });
    const nosta = game.players.find(p => p.civilization === "nosta")!;
    const determia = game.players.find(p => p.civilization === "determia")!;
    const guard = game.units.find(u => u.owner === determia.id)!;
    Object.assign(guard, { type: "defender", hp: UNITS.defender.hp, maxHp: UNITS.defender.hp });
    Object.assign(determia, { technologies: ["strategy"], resources: 7 });
    // Both capitals await level three. Only the empire had to earn level two.
    for (const id of [0, nosta.id]) {
      const capital = game.cities.find(c => c.capitalOf === id)!;
      Object.assign(capital, { level: 3, pendingRewards: 1, pendingRewardLevels: [3] });
    }
    const raw = JSON.stringify({ format: "autumn-v2", game }, (key, value) =>
      key === "claimedRewards" || key === "tides" ? undefined : value);
    const saved = deserializeGame(raw);
    const prebuilt = saved.cities.find(c => c.capitalOf === nosta.id)!;
    const upgraded = saved.cities.find(c => c.capitalOf === 0)!;
    expect(prebuilt.claimedRewards).toEqual([]);
    expect(getUpgradeRewards(prebuilt)).toEqual(expect.arrayContaining(["income", "explore"]));
    expect(upgraded.claimedRewards).toEqual(["explore"]);
    expect(saved.players[determia.id]).toMatchObject({ technologies: ["strategy"], resources: 7 });
    expect(saved.units.find(u => u.id === guard.id)).toEqual(guard);
    expect(saved.tides).toBeUndefined();
    expect(deserializeGame(serializeGame(saved))).toEqual(saved);
  });

  it.each(["easy", "normal", "hard"] as const)("%s 新诺斯塔公平局保存和撤销时按真实领奖记录恢复", difficulty => {
    const game = newGame({ civilization: "nosta", difficulty });
    const capital = game.cities.find(c => c.capitalOf === 0)!;
    expect(capital.level).toBe(1);
    Object.assign(capital, { level: 2, pendingRewards: 1, pendingRewardLevels: [2] });
    const result = applyAction(game, { type: "CITY_REWARD", cityId: capital.id, reward: "income" });
    expect(result.ok).toBe(true);
    const raw = serializeGame(result.state, [], undefined, game);
    const restored = deserializeGame(raw);
    expect(restored.cities.find(c => c.id === capital.id)).toMatchObject({
      level: 2, claimedRewards: ["income"], pendingRewards: 0,
    });
    expect(readTurnUndo(restored, JSON.parse(raw).undo)).toEqual(game);
  });
});
