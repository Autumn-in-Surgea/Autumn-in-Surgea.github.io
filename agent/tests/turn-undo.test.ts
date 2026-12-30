import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyAction, createGame, DEFAULT_OPTIONS, getUpgradeRewards, TECHNOLOGIES, updateVisibility } from "../../src/game";
import { advanceCampaign, getCampaignView } from "../../src/game/story/campaign";
import { useGameStore } from "../../src/store/gameStore";
import { serializeGame } from "../../src/store/save";
import { addUnit, battlefield } from "./helpers";

vi.mock("../../src/workers/aiClient", () => ({
  aiWorker: { plan: async () => [{ type: "END_TURN" }], cancel() {} },
}));

const get = useGameStore.getState;
beforeEach(() => {
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
});
afterEach(() => {
  get().menu();
  vi.unstubAllGlobals();
});

describe("撤回上一步", () => {
  it("旧档开局全为港口时，读档、重存、撤销均保留诺斯塔当章的表决资格", () => {
    const game = createGame({ ...DEFAULT_OPTIONS, scenario: "story", civilization: "nosta", seed: "legacy-story-check" });
    delete game.tides; // The legacy snapshot predates the world calendar.
    const before = applyAction(game, { type: "STORY_CHOICE", choiceId: "nosta.0.local" }).state;
    before.round = 4;
    advanceCampaign(before);
    // Two adjacent facilities from a pre-migration game. Both are shared by the undo snapshot.
    Object.assign(before.tiles[916], { building: "lumberHut", builtTurn: 4, resource: null });
    Object.assign(before.tiles[852], { building: "factory", builtTurn: 4, resource: null });
    expect(getCampaignView(before, 0)).toMatchObject({ progress: 3, target: 3, task: { gain: 2 } });
    const current = structuredClone(before);
    current.players[0].resources--;
    const raw = serializeGame(current, [], undefined, before).replace('"building":"factory"', '"building":"sawmill"');
    expect(JSON.parse(raw).undo.tiles).toEqual([]);
    expect(get().importSave(raw)).toBe(true);
    const assertProgress = () => {
      const loaded = get().game!;
      expect(loaded.tiles[852].building).toBeNull();
      expect(loaded.story!.mandates[0].baseline).toMatchObject({ works: 2, ports: 2, retiredMills: 1 });
      expect(getCampaignView(loaded, 0)).toMatchObject({ progress: 3, task: { gain: 2 } });
      expect(getCampaignView(loaded, 0)!.choices).toHaveLength(2);
    };
    assertProgress();
    expect(get().importSave(get().exportSave()!)).toBe(true);
    assertProgress();
    expect(get().undo()).toBe(true);
    assertProgress();
    expect(get().game!.players[0].resources).toBe(before.players[0].resources);
    expect(get().command({ type: "STORY_CHOICE", choiceId: "nosta.1.local" })).toBe(true);
    expect(get().game!.story!.mandates[0].baseline).toMatchObject({ works: 3, ports: 2 });
    expect(get().game!.story!.mandates[0].baseline.retiredMills).toBeUndefined();
  });

  it("撤回升级奖励会恢复选择并撤销连升", () => {
    const game = battlefield(), city = game.cities[0];
    Object.assign(city, { level: 4, population: 3, pendingRewards: 1, pendingRewardLevels: [4] });
    expect(get().importSave(serializeGame(game))).toBe(true);
    expect(get().command({ type: "CITY_REWARD", cityId: city.id, reward: "population" })).toBe(true);
    expect(get().game!.cities[0]).toMatchObject({ pendingRewardLevels: [5], claimedRewards: ["population"] });
    expect(get().importSave(get().exportSave()!)).toBe(true);
    expect(get().eventNotice?.title).toBe("任务完成");
    get().acknowledgeEvent();
    expect(get().undo()).toBe(true);
    const restored = get().game!.cities[0];
    expect(restored).toMatchObject({ level: 4, pendingRewardLevels: [4], claimedRewards: [] });
    expect(getUpgradeRewards(restored)).toContain("population");
  });

  it("战斗回放结束后，撤回同时还原击杀、进格、视野和外交记录", () => {
    const game = battlefield();
    const rider = addUnit(game, 0, "knight", 4, 4);
    const target = addUnit(game, 1, "warrior", 5, 4);
    target.hp = 1;
    updateVisibility(game);
    expect(get().importSave(serializeGame(game))).toBe(true);
    const before = structuredClone(get().game);
    const detach = get().attachPlayback();
    try {
      expect(get().command({ type: "ATTACK", unitId: rider.id, targetId: target.id })).toBe(true);
      expect(get().game!.units).toHaveLength(1);
      expect(get().game!.units[0]).toMatchObject({ kills: 1, x: 5 });
      expect(get().undo()).toBe(false);
      get().completePlayback(get().playbackStep!.id);
      expect(get().undo()).toBe(true);
      expect(get().game).toEqual(before);
    } finally {
      detach();
    }
  });

  it("只保留最近的有效指令，跳过选择和无效操作，每个己方回合一次", async () => {
    const game = battlefield();
    const unit = addUnit(game, 0, "warrior", 4, 4);
    updateVisibility(game);
    expect(get().importSave(serializeGame(game))).toBe(true);
    expect(get().undo()).toBe(false);
    expect(get().command({ type: "MOVE", unitId: unit.id, to: 53 })).toBe(true);
    const moved = structuredClone(get().game);
    expect(get().command({ type: "ROAD", tileId: 14 })).toBe(true);
    expect(get().command({ type: "ROAD", tileId: 14 })).toBe(false);
    get().select(53, unit.id);
    expect(get().undo()).toBe(true);
    expect(get().game).toEqual(moved);
    expect(get().undo()).toBe(false);
    expect(get().command({ type: "ROAD", tileId: 14 })).toBe(true);
    get().load();
    expect(get().canUndo).toBe(false);
    expect(get().undo()).toBe(false);
    expect(get().command({ type: "END_TURN" })).toBe(true);
    await vi.waitFor(() => expect(get().busy).toBe(false));
    expect(get().game?.round).toBe(2);
    expect(get().undo()).toBe(false);
    expect(get().command({ type: "TRAIN", cityId: game.cities[0].id, unitType: "warrior" })).toBe(true);
    expect(get().undo()).toBe(true);
    expect(get().game?.cities[0].training).toBeUndefined();
  });

  it("读档恢复上一步的地块和军费，已用次数也随导出保留", () => {
    expect(get().importSave(serializeGame(battlefield()))).toBe(true);
    const gold = get().game!.players[0].resources;
    expect(get().command({ type: "ROAD", tileId: 14 })).toBe(true);
    const file = get().exportSave()!;
    expect(JSON.parse(file).undo.tiles.map((t: { id: number }) => t.id)).toEqual([14]);
    expect(get().importSave(file)).toBe(true);
    expect(get().game!.tiles[14].road).toBe(true);
    expect(get().undo()).toBe(true);
    expect(get().game!.tiles[14].road).toBe(false);
    expect(get().game!.players[0].resources).toBe(gold);
    expect(get().importSave(get().exportSave()!)).toBe(true);
    expect(get().command({ type: "ROAD", tileId: 14 })).toBe(true);
    expect(get().undo()).toBe(false);
  });

  it("撤回共享视野，同时恢复双方实时视野和探索记录", () => {
    const game = battlefield();
    game.players[0].peaceWith = [1];
    game.players[1].peaceWith = [0];
    game.players[1].explored = [117,118,119,129,130,131,141,142,143];
    addUnit(game, 0, "rider", 4, 4);
    updateVisibility(game);
    expect(get().importSave(serializeGame(game))).toBe(true);
    const original = get().game;
    expect(get().command({ type: "SET_VISION_SHARING", targetPlayer: 1, enabled: true })).toBe(true);
    expect(get().game!.players[1].visible).toContain(52);
    expect(get().eventNotice).toBeNull();
    expect(get().undo()).toBe(true);
    expect(get().game!.players).toEqual(original!.players);
    expect(get().game!.players[1].explored).not.toContain(52);
  });

  it("购买暂不生效的科技，重读存档后可撤回研究并退还星星", () => {
    const game = battlefield();
    game.players[0].technologies = ["fishing"];
    const before = game.players[0].resources;
    expect(get().importSave(serializeGame(game))).toBe(true);
    expect(get().command({ type: "RESEARCH", techId: "hygiene" })).toBe(true);
    expect(get().importSave(get().exportSave()!)).toBe(true);
    expect(get().game!.players[0]).toMatchObject({ resources: before - 5, technologies: ["fishing", "hygiene"] });
    expect(get().undo()).toBe(true);
    expect(get().game!.players[0]).toMatchObject({ resources: before, technologies: ["fishing"] });
  });

  it("完成最后一项科技提示纪念碑，撤回可还原解锁与科技", () => {
    const game = battlefield();
    const last = TECHNOLOGIES.find(t => t.tier === 3)!.id;
    game.players[0].technologies = game.players[0].technologies.filter(id => id !== last);
    expect(get().importSave(serializeGame(game))).toBe(true);
    expect(get().command({ type: "RESEARCH", techId: last })).toBe(true);
    expect(get().eventNotice?.title).toBe("任务完成");
    get().acknowledgeEvent();
    expect(get().undo()).toBe(true);
    expect(get().game!.players[0].technologies).not.toContain(last);
    expect(get().game!.players[0].unlockedMonuments ?? []).not.toContain("towerOfWisdom");
  });
});
