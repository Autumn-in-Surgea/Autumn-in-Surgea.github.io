import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canApplyAction, DEFAULT_OPTIONS } from "../../src/game";
import { advanceCampaign, getCampaignProject, getCampaignView } from "../../src/game/story/campaign";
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
  it("完成港口调查后弹出一次任务窗口，读档保留消息和撤回机会", () => {
    get().start({ ...DEFAULT_OPTIONS, scenario: "story", civilization: "rina" });
    get().acknowledgeEvent();
    const view = () => getCampaignView(get().game!, 0)!;
    expect(get().command({ type: "STORY_CHOICE", choiceId: view().choices[0].id })).toBe(true);
    const project = getCampaignProject(get().game!, canApplyAction)!;
    const progress = view().progress;
    expect(get().command(project)).toBe(true);
    expect(view().progress).toBe(view().target);
    const notice = get().eventNotice;
    expect(notice).toMatchObject({ title: "任务完成", message: expect.stringContaining(view().headline) });
    expect(get().undo()).toBe(false);
    get().load();
    expect(get().eventNotice).toEqual(notice);
    get().acknowledgeEvent();
    expect(get().eventNotice).toBeNull();
    expect(get().undo()).toBe(true);
    expect(view().progress).toBe(progress);
    expect(get().command(project)).toBe(true);
    expect(get().eventNotice).toEqual(notice);
    expect(get().canUndo).toBe(false);
  });

  it("读档恢复开局国情，选择议案后继续游戏时保留分支", () => {
    get().start({ ...DEFAULT_OPTIONS, scenario: "story", civilization: "imperia" });
    const view = () => getCampaignView(get().game!, 0)!;
    const opening = get().eventNotice;
    expect(opening?.message).toMatch(/白鹭号已靠岸.*相差七分/);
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

  it("断路只改变连接和发展度，续玩时保持棋盘状态", () => {
    const game = newGame({ scenario: "story", civilization: "determia" });
    const unit = addUnit(game, 0, "warrior", 20, 28);
    expect(get().importSave(serializeGame(game))).toBe(true);
    expect(get().command({ type: "MOVE", unitId: unit.id, to: 28 * game.options.size + 19 })).toBe(true);
    for (const reload of [false, true]) {
      if (reload) get().load();
      expect(get().eventNotice).toBeNull();
      expect(get().game!.cities.find(c => c.name === "柳梁")).toMatchObject({ connected: false, population: 0 });
      expect(get().game!.cities.find(c => c.name === "中京")?.population).toBe(1);
    }
  });

  it("读旧档时移除已失效的辖区截税提示，保留其他未读消息", () => {
    const game = newGame({ scenario: "story", civilization: "imperia" });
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
