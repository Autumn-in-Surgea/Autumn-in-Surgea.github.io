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

  it("我方走上敌国必经道路后立即提示截税，未读提示随存档保留", () => {
    const game = newGame({ scenario: "story", civilization: "determia" });
    const unit = addUnit(game, 0, "warrior", 19, 27);
    expect(get().importSave(serializeGame(game))).toBe(true);
    expect(get().eventNotice).toBeNull();
    expect(get().command({ type: "MOVE", unitId: unit.id, to: 26 * game.options.size + 19 })).toBe(true);
    const notice = get().eventNotice;
    expect(notice?.message).toContain("扬浦 · 断路\n帝国 0 · 狄忒弥亚截税 1 · 流失 1");
    expect(get().game?.round).toBe(1);
    get().load();
    expect(get().eventNotice).toEqual(notice);
    get().acknowledgeEvent();
    expect(get().eventNotice).toBeNull();
  });

  it("同一处断路影响多城时汇总分账，读档确认后不会重复弹出", async () => {
    const game = newGame({ scenario: "story", civilization: "imperia" });
    game.cities.find(c => c.name === "扬浦")!.incomeBonus = 8;
    addUnit(game, 1, "warrior", 17, 26);
    game.currentPlayer = game.players.length - 1;
    expect(get().importSave(serializeGame(game))).toBe(true);
    await vi.waitFor(() => expect(get().eventNotice?.title).toBe("地方税款改道"));
    expect(get().eventNotice?.message).toContain("砾都 · 断路");
    expect(get().eventNotice?.message).toContain("扬浦 · 断路\n帝国 2 · 狄忒弥亚截税 5 · 流失 3");
    get().acknowledgeEvent();
    await vi.waitFor(() => expect(get().busy).toBe(false));
    get().load();
    expect(get().eventNotice).toBeNull();
  });

  it("读旧档时移除已失效的辖区截税提示，保留其他未读消息", () => {
    const game = newGame({ scenario: "story", civilization: "imperia" });
    delete game.story!.roadTax;
    const report = { title: "世界潮汐", message: "未读报告" };
    expect(get().importSave(serializeGame(game, [
      { title: "地方税款改道", message: "旧规则" }, report,
    ]))).toBe(true);
    expect(get().eventNotice).toEqual(report);
    get().acknowledgeEvent();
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
