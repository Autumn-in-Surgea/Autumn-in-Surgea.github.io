import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_OPTIONS } from "../../src/game";
import { advanceCampaign, getCampaignView } from "../../src/game/story/campaign";
import { useGameStore } from "../../src/store/gameStore";
import { serializeGame } from "../../src/store/save";
import { addUnit, newGame } from "./helpers";

vi.mock("../../src/workers/aiClient", () => ({
  aiWorker: { plan: async () => [{ type: "END_TURN" }], cancel: () => {} },
}));

const get = useGameStore.getState;
beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  });
});
afterEach(() => {
  get().menu();
  vi.unstubAllGlobals();
});

describe("故事事件与存档", () => {
  it("读档恢复开局国情，选择议案后继续游戏时保留分支", () => {
    get().start({ ...DEFAULT_OPTIONS, scenario: "story", civilization: "imperia" });
    const view = () => getCampaignView(get().game!, 0)!;
    const opening = get().eventNotice;
    expect(opening).toMatchObject({ title: view().title, message: expect.stringContaining(view().description) });
    const choice = { type: "STORY_CHOICE", choiceId: view().choices[0].id } as const;
    expect(get().command(choice)).toBe(false);
    get().load();
    expect(get().eventNotice).toEqual(opening);
    get().acknowledgeEvent();
    expect(get().command(choice)).toBe(true);
    get().load();
    expect(get().eventNotice).toBeNull();
    expect(view()).toMatchObject({ stage: 2, lead: "yuqian" });
    expect(get().command(choice)).toBe(false);
  });

  it("新出现的本国截税在轮转时汇总，读档确认后不会重复弹出", async () => {
    const game = newGame({ scenario: "story", civilization: "imperia" });
    const district = game.cities.find(c => c.name === "嘉原")!;
    const tile = district.territory.map(i => game.tiles[i]).find(t => !t.cityId && t.terrain === "plain")!;
    addUnit(game,1,"warrior",tile.x,tile.y);
    game.currentPlayer = game.players.length - 1;
    expect(get().importSave(serializeGame(game))).toBe(true);
    await vi.waitFor(() => expect(get().eventNotice?.title).toBe("地方税款改道"));
    expect(get().eventNotice?.message).toContain("嘉原仍属帝国，每回合有 2 星转入狄忒弥亚国库");
    get().acknowledgeEvent();
    await vi.waitFor(() => expect(get().busy).toBe(false));
    get().load();
    expect(get().eventNotice).toBeNull();
  });

  it.each([3, 9, 17])("第 %i 回合后向玩家呈报世界变化，已读报告不重复弹出", async deadline => {
    const game = newGame({ scenario: "story", civilization: "rina" });
    game.round = deadline;
    advanceCampaign(game);
    game.currentPlayer = game.players.length - 1;
    expect(get().importSave(serializeGame(game))).toBe(true);
    await vi.waitFor(() => expect(get().eventNotice).not.toBeNull());
    const next = get().game!;
    const report = get().eventNotice!;
    expect(next).toMatchObject({ round: deadline + 1, currentPlayer: 0 });
    expect(report.message).toContain(getCampaignView(next, 0)!.world);
    expect(get().command({ type: "END_TURN" })).toBe(false);
    if (deadline === 3) {
      get().load();
      expect(get().eventNotice).toEqual(report);
    }
    get().acknowledgeEvent();
    await vi.waitFor(() => expect(get().busy).toBe(false));
    get().load();
    expect(get().game?.story?.reports).toEqual(next.story?.reports);
    expect(get().eventNotice).toBeNull();
  });
});
