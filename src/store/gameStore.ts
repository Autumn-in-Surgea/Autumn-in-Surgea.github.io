import { create } from "zustand";
import { client } from "../client/native";
import { applyAction, createGame, getUnitsWithAvailableActions, isUnitVisible, tileAt } from "../game";
import type { Action, EventNotice, GameOptions, GameState, PopulationGain } from "../game/types";
import { getCampaignView } from "../game/story/campaign";
import { getDossier, worldBulletin } from "../game/story/dispatches";
import { getNation } from "../nations/registry";
import { deserializeGame, readTurnUndo, serializeGame, type TurnUndo } from "./save";
import { aiWorker } from "../workers/aiClient";
import { freshCombatEvents, rememberActionPlayback } from "../workers/combatEvents";
import { observeMoves } from "../workers/visibleMove";
import { affectsHomeFront, observedActionTile, type PlaybackStep } from "./actionPlayback";
import { planStructurePlayback } from "./structurePlayback";
import { actionNotices } from "./actionNotices";
import { recordPopulationFlights } from "./populationPlayback";
import { addMatchHistory, persistMatchHistory, readMatchHistory, type MatchHistoryEntry } from "./matchHistory";
import { createArchive, latestSave, newMatch, type MatchId, type SavedMatch } from "./matchArchive";
export { deserializeGame, serializeGame } from "./save";
export type { MatchHistoryEntry } from "./matchHistory";

const saveError = "存档失败，请导出存档。";
const saveSuccess = client ? "对局已保存到本机。" : "对局已保存到此浏览器。";

/** Read the actual end-of-round situation, even if the player resumed an
 * AI turn from a checkpoint after an offer had already been delivered. */
function turnBulletin(game: GameState) {
  const p = game.players[0], last = game.round - 1;
  const messages: string[] = [];
  if (p.peaceOffers.length > 1) messages.push(`${p.peaceOffers.length} 份和平提议待答复`);
  else if (p.peaceOffers.length) messages.push(`${game.players[p.peaceOffers[0]].name}提议和平`);
  for (const id of p.metPlayers) {
    const q = game.players[id], contact = q.relations?.[0];
    if (!contact || q.eliminated) continue;
    if (contact.passageChangedOn === last && p.peaceWith.includes(id))
      messages.push(q.name + (contact.passageClosed ? "收回了通行权" : "重新允许我军通行"));
    if (contact.brokeOn === last) messages.unshift(`${q.name}解除了和约`);
    else if (contact.declinedOn === last) messages.push(`${q.name}婉拒了和平提议`);
    else if (contact.signedOn === last && p.relations?.[id]?.offeredOn === last)
      messages.push(`${q.name}接受了和平提议`);
    else if (!p.peaceOffers.includes(id) && contact.embassyOn === last && q.embassies.includes(0))
      messages.push(`${q.name}在我国设立大使馆`);
  }
  return messages.length ? "外交 · " + messages.join("，") : `第 ${game.round} 回合 · 轮到你了`;
}

const SETTINGS_KEY = "four-shades-of-autumn.settings.v1";
export interface Settings {
  theme: "light" | "dark" | "system";
  sound: boolean;
  volume: number;
  haptics: boolean;
  storyBriefing: boolean;
  reducedMotion: boolean;
  showHints: boolean;
  showResources: boolean;
  showVision: boolean;
  cityDetails: "map" | "panel";
}
const defaultSettings: Settings = {
  theme: "light",
  sound: true,
  volume: 72,
  haptics: true,
  storyBriefing: true,
  reducedMotion: false,
  showHints: false,
  showResources: true,
  showVision: false,
  cityDetails: "map",
};
function readSettings(): Settings {
  try {
    const saved = JSON.parse(
      localStorage.getItem(SETTINGS_KEY) || "{}",
    ) as Partial<Settings>;
    return {
      theme: saved.theme === "system" || saved.theme === "dark" ? saved.theme : defaultSettings.theme,
      storyBriefing: saved.storyBriefing !== false,
      sound: saved.sound !== false,
      volume: typeof saved.volume === "number" && saved.volume >= 0 && saved.volume <= 100
        ? saved.volume : defaultSettings.volume,
      haptics: saved.haptics !== false,
      reducedMotion: saved.reducedMotion ?? defaultSettings.reducedMotion,
      showHints: saved.showHints ?? defaultSettings.showHints,
      showResources: typeof saved.showResources === "boolean" ? saved.showResources : defaultSettings.showResources,
      showVision: saved.showVision === true,
      cityDetails: saved.cityDetails === "panel" ? "panel" : defaultSettings.cityDetails,
    };
  } catch {
    return defaultSettings;
  }
}
let generation = 0;

function savedNotices(pendingNotices: unknown): EventNotice[] {
  if (!Array.isArray(pendingNotices)) return [];
  return pendingNotices.slice(0, 250).filter((notice): notice is EventNotice =>
    notice && typeof notice.title === "string" && typeof notice.message === "string" &&
    notice.title.length > 0 && notice.message.length > 0 &&
    notice.title !== "地方税款改道",
  ).map(({ title, message, nationId }: EventNotice) => ({
    title, message,
    ...(nationId && getNation(nationId) ? { nationId } : {}),
  }));
}

interface Store {
  game: GameState | null;
  screen: "menu" | "game";
  selectedTile: number | null;
  selectedUnit: string | null;
  busy: boolean;
  playbackStep: PlaybackStep | null;
  eventNotice: EventNotice | null;
  attachPlayback: () => () => void;
  completePlayback: (id: number) => void;
  acknowledgeEvent: () => void;
  aiError: string;
  notice: string;
  resetKey: number;
  sessionId: number;
  settings: Settings;
  matchHistory: readonly MatchHistoryEntry[];
  savedMatches: readonly SavedMatch[];
  activeMatchId: string | null;
  refreshMatches: () => Promise<void>;
  restoreMatch: (match: SavedMatch) => Promise<boolean>;
  deleteMatch: (match: SavedMatch | MatchHistoryEntry) => Promise<boolean>;
  exportMatch: (match: SavedMatch) => Promise<string | null>;
  saveAndFlush: () => Promise<boolean>;
  start: (options: GameOptions) => void;
  select: (tileId: number | null, unitId?: string | null) => void;
  command: (action: Action) => boolean;
  canUndo: boolean;
  undo: () => boolean;
  advanceAI: () => void;
  save: () => boolean;
  exportSave: () => string | null;
  load: () => void;
  importSave: (text: string) => boolean;
  menu: () => void;
  resume: () => void;
  setNotice: (text: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  resetCamera: () => void;
}
export const useGameStore = create<Store>((set, get) => {
  let playbackClients = 0;
  let sequence = 0;
  let pendingPlayback: { id: number; resolve: () => void } | null = null;
  let eventWaiter: (() => void) | null = null;
  let notices: EventNotice[] = [];
  let turnUndo: TurnUndo = null;
  let historyPersisted = true;
  const openings = readMatchHistory() ?? [];
  const archive = createArchive(openings);
  if (archive.linked && !archive.linked.matchId) {
    archive.linked.matchId = "legacy";
    historyPersisted = persistMatchHistory(openings);
  }
  let slot: MatchId | null = null;
  let refreshId = 0;

  function persist(game: GameState, queue: readonly EventNotice[]) {
    if (!slot) return false;
    ++refreshId;
    const { summary, saved } = archive.checkpoint(game, queue, slot, turnUndo);
    const older = get().savedMatches.filter(m => m.id !== summary.id);
    set({ activeMatchId: summary.id, savedMatches: [summary, ...older] });
    void archive.flush().then(ok => {
      if (!ok && slot?.id === summary.id && archive.unsaved(summary.id)) set({ notice: saveError });
    });
    return saved;
  }

  function openSaved(raw: string, identity: MatchId) {
    try {
      const game = deserializeGame(raw);
      const envelope = JSON.parse(raw);
      const restoredNotices = savedNotices(envelope.pendingNotices);
      // Rebuild the old board before migration so shared facilities are counted in both snapshots.
      const restoredUndo = readTurnUndo(envelope.game, envelope.undo);
      cancel();
      slot = identity;
      notices = restoredNotices;
      turnUndo = restoredUndo;
      const saved = persist(game, notices);
      set({
        game, screen: "game", busy: false, playbackStep: null,
        canUndo: !!turnUndo && turnUndo !== "spent",
        eventNotice: notices[0] ?? null, aiError: "", selectedTile: null, selectedUnit: null,
        notice: saved ? "已恢复对局。" : saveError,
        resetKey: get().resetKey + 1, sessionId: get().sessionId + 1,
      });
      continueIfReady();
      return true;
    } catch (error) {
      set({ notice: error instanceof Error ? error.message : "存档读取失败。" });
      return false;
    }
  }

  function cancel(preserveNotices = false) {
    generation++;
    aiWorker.cancel();
    pendingPlayback?.resolve();
    pendingPlayback = null;
    eventWaiter?.();
    eventWaiter = null;
    if (!preserveNotices) {
      notices = [];
      turnUndo = null;
    }
  }

  function clearActiveMatch() {
    cancel();
    slot = null;
    set({ activeMatchId: null, game: null, canUndo: false, eventNotice: null, selectedTile: null,
      selectedUnit: null, busy: false, playbackStep: null, aiError: "" });
  }

  function collectNotices(game: GameState, afterId: number) {
    for (const event of game.events)
      if (event.id > afterId && event.player === 0 && event.notice)
        notices.push(event.notice);
  }

  function publish(
    before: GameState,
    next: GameState,
    action: Action,
    populationGains: readonly PopulationGain[] | undefined,
    selection?: Pick<Store, "selectedTile" | "selectedUnit">,
  ) {
    const moves = observeMoves(before, next, action);
    const follow = !before.story || !get().settings.storyBriefing || affectsHomeFront(before, next, action, moves);
    const combat = follow ? freshCombatEvents(before, next) : [];
    rememberActionPlayback(before, next, combat, moves, follow);
    const flights = follow ? recordPopulationFlights(before, next, populationGains) : [];
    const count = notices.length;
    collectNotices(next, before.events.at(-1)?.id ?? 0);
    notices.push(...actionNotices(before, next, action));
    // Use the same acknowledgement and save queue as other world events.
    if (next.story && before.story && next.story.reports.length > before.story.reports.length) {
      const report = getCampaignView(next, 0);
      if (report) notices.push({
        title: `世界潮汐 · 第 ${next.round} 回合`,
        message: [report.world, worldBulletin(next.story, next.story.reports.length - 1)].filter(Boolean).join("\n\n"),
      });
    }
    // Unrelated orders still run individually. Only publish the resulting
    // board on a checkpoint, before showing notices or changing players.
    if (!follow && notices.length === count && before.currentPlayer === next.currentPlayer && next.status === "playing") return;
    const structurePlan = playbackClients && follow ? planStructurePlayback(before, next) : null;
    const focusTile = !follow ? null : observedActionTile(before, next, action, combat, moves) ??
      flights[0]?.source.tileId ??
      structurePlan?.structures.keys().next().value ?? null;
    const visible = focusTile !== null || notices.length !== count ||
      (before.currentPlayer === 0 && action.type !== "END_TURN") ||
      ("targetPlayer" in action && action.targetPlayer === 0);
    const step: PlaybackStep | null = structurePlan && focusTile !== null
      ? { id: ++sequence, ...structurePlan, ...(before.currentPlayer === 0
        ? { focusTile: null } : { focusTile, previousGame: before }) }
      : null;
    const finished = step
      ? new Promise<void>((resolve) => { pendingPlayback = { id: step.id, resolve }; })
      : undefined;
    const checkpoint = visible || before.currentPlayer === 0 ||
      next.currentPlayer !== before.currentPlayer || next.status === "finished";
    // Between checkpoints the AI keeps its latest state locally. An unseen
    // order cannot start a presentation, so don't repaint the entire map.
    if (!checkpoint) return;
    const saved = persist(next, notices);
    set({
      ...selection,
      game: next,
      canUndo: !!turnUndo && turnUndo !== "spent",
      playbackStep: step,
      eventNotice: step ? null : notices[0] ?? null,
      notice: saved ? "" : "存档失败，请导出存档。",
    });
    return finished;
  }

  function continueIfReady() {
    const { game, playbackStep, eventNotice, screen } = get();
    if (screen === "game" && !playbackStep && !eventNotice && game?.currentPlayer !== 0)
      get().advanceAI();
  }

  return {
    game: null,
    screen: "menu",
    selectedTile: null,
    selectedUnit: null,
    busy: false,
    playbackStep: null,
    eventNotice: null,
    attachPlayback: () => {
      playbackClients++;
      return () => {
        playbackClients--;
        if (!playbackClients && pendingPlayback) get().completePlayback(pendingPlayback.id);
      };
    },
    completePlayback: (id) => {
      if (pendingPlayback?.id !== id) return;
      const { resolve } = pendingPlayback;
      pendingPlayback = null;
      set({ playbackStep: null, eventNotice: notices[0] ?? null });
      resolve();
      continueIfReady();
    },
    acknowledgeEvent: () => {
      const { game, eventNotice } = get();
      if (!eventNotice) return;
      notices.shift();
      if (game) persist(game, notices);
      set({ eventNotice: notices[0] ?? null });
      if (notices.length) return;
      eventWaiter?.();
      eventWaiter = null;
      continueIfReady();
    },
    aiError: "",
    notice: "",
    resetKey: 0,
    sessionId: 0,
    settings: readSettings(),
    matchHistory: openings,
    savedMatches: [],
    activeMatchId: null,
    refreshMatches: async () => {
      const request = ++refreshId, session = generation;
      try {
        const savedMatches = await archive.list();
        if (session !== generation || request !== refreshId) return;
        // Returning to this tab after a deletion or a move in another window
        // must not revive the old board via Resume, Save or an app update.
        if (slot && get().screen === "menu") {
          const active = get().savedMatches.find(m => m.id === slot?.id);
          const stored = savedMatches.find(m => m.id === slot?.id);
          if (!stored || stored.updatedAt !== active?.updatedAt) clearActiveMatch();
        }
        const matchHistory = historyPersisted ? readMatchHistory() : undefined;
        set({ savedMatches, ...(matchHistory && { matchHistory }) });
      } catch {
        set({ notice: "对局列表读取失败，请稍后重试。" });
      }
    },
    restoreMatch: async (match) => {
      if (get().screen !== "menu") return false;
      const session = generation;
      try {
        const raw = await archive.read(match.id);
        if (session !== generation || get().screen !== "menu") return false;
        if (raw) return openSaved(raw, match);
      } catch {
        // Keep the active board intact if a stored record is unavailable.
      }
      set({ notice: "找不到这局存档，请刷新列表或导入备份。" });
      return false;
    },
    deleteMatch: async (entry) => {
      if (get().screen !== "menu") return false;
      const id = "id" in entry ? entry.id : undefined;
      const previous = (historyPersisted ? readMatchHistory() : undefined) ?? get().matchHistory;
      const index = id ? -1 : previous.findIndex(h => !h.matchId && h.startedAt === entry.startedAt &&
        JSON.stringify(h.options) === JSON.stringify(entry.options));
      const matchHistory = previous.filter((h, i) => id ? h.matchId !== id : i !== index);
      try {
        ++refreshId;
        if (id) await archive.remove(id);
        if (matchHistory.length !== previous.length) {
          historyPersisted = persistMatchHistory(matchHistory);
          if (!historyPersisted && !id) throw new Error();
        }
        if (id && slot?.id === id) clearActiveMatch();
        set({ matchHistory, savedMatches: get().savedMatches.filter(m => m.id !== id), notice: "" });
        return true;
      } catch {
        set({ notice: "删除失败，请稍后重试。" });
        return false;
      }
    },
    exportMatch: async (match) => {
      if (get().game && slot?.id === match.id) return get().exportSave();
      const raw = await archive.read(match.id);
      if (!raw) return null;
      // Local record identifiers never travel with a backup.
      const data = JSON.parse(raw);
      delete data.slot;
      return JSON.stringify(data);
    },
    start: (options) => {
      const game = createGame(options);
      // Pick up starts in other tabs unless a storage failure left this tab with unsaved entries.
      const previousHistory = (historyPersisted ? readMatchHistory() : undefined) ?? get().matchHistory;
      slot = newMatch();
      const matchHistory = addMatchHistory(game.options, previousHistory, slot.id);
      historyPersisted = persistMatchHistory(matchHistory);
      cancel();
      const nation = getNation(game.players[0].civilization);
      const campaign = getCampaignView(game, 0);
      if (nation) notices.push(campaign && game.story ? {
        title: campaign.title,
        nationId: nation.id,
        message: `${getDossier(game.story, nation.id, 0)[0].scene}\n\n${campaign.description}\n\n议案截止 · 第 ${campaign.deadline} 回合`,
      } : { ...nation.notices.opening, nationId: nation.id });
      collectNotices(game, 0);
      const saved = persist(game, notices);
      set({
        game,
        canUndo: false,
        matchHistory,
        screen: "game",
        selectedTile: null,
        selectedUnit: null,
        busy: false,
        playbackStep: null,
        eventNotice: notices[0] ?? null,
        aiError: "",
        notice: saved ? "" : "存档失败，请导出存档。",
        resetKey: get().resetKey + 1,
        sessionId: get().sessionId + 1,
      });
    },
    select: (tileId, unitId) =>
      set({ selectedTile: tileId, selectedUnit: unitId ?? null }),
    canUndo: false,
    undo: () => {
      const { game, screen, busy, playbackStep, eventNotice } = get();
      if (!turnUndo || turnUndo === "spent" || screen !== "game" || game?.currentPlayer !== 0 ||
          busy || playbackStep || eventNotice || turnUndo.round !== game.round) return false;
      const restored = { ...turnUndo };
      turnUndo = "spent";
      const saved = persist(restored, notices);
      set({ game: restored, canUndo: false, selectedTile: null, selectedUnit: null,
        notice: saved ? "已撤回上一步。" : saveError });
      return true;
    },
    command: (action) => {
      const { game, busy, playbackStep, eventNotice, selectedTile, selectedUnit } = get();
      if (!game || busy || playbackStep || eventNotice || game.currentPlayer !== 0 || game.status !== "playing")
        return false;
      const result = applyAction(game, action);
      if (!result.ok) {
        set({ notice: result.error || "请选择其他行动。" });
        return false;
      }
      const next = result.state;
      if (action.type === "END_TURN" || next.currentPlayer !== 0) turnUndo = null;
      else if (turnUndo !== "spent") turnUndo = game;
      const unit = next.units.find((unit) => unit.id === selectedUnit && isUnitVisible(next, unit, 0));
      // Revealing a hidden blocker does not displace the unit or consume movement.
      const usedSelectedUnit = !!selectedUnit && (
        ("unitId" in action && action.unitId === selectedUnit &&
          (action.type !== "MOVE" || (!!unit && tileAt(next, unit).id === action.to))) ||
        (action.type === "HARVEST" && action.tileId === selectedTile && game.tiles[action.tileId].resource === "starfish")
      );
      const selectionSpent = usedSelectedUnit &&
        (!unit || !getUnitsWithAvailableActions(next, [unit]).has(unit.id));
      const clearSelection = selectionSpent || action.type === "END_TURN";
      publish(game, next, action, result.populationGains, {
        selectedUnit: clearSelection ? null : unit?.id ?? null,
        selectedTile: clearSelection ? null : unit ? tileAt(next, unit).id : selectedTile,
      });
      continueIfReady();
      return true;
    },
    advanceAI: () => {
      if (get().busy || get().playbackStep || get().eventNotice || get().screen !== "game") return;
      const currentGeneration = generation;
      const game = get().game;
      if (!game || game.status !== "playing" || game.currentPlayer === 0) {
        set({ busy: false });
        return;
      }
      set({ busy: true, aiError: "" });
      void (async () => {
        const active = () => currentGeneration === generation && get().screen === "game";
        try {
          while (active()) {
            const live = get().game;
            if (!live || live.status !== "playing" || live.currentPlayer === 0) break;
            const orders = await aiWorker.plan(live);
            if (!active() || get().game !== live) return;
            let before = live;
            let unseenSteps = 0;
            for (const action of orders) {
              if (!active()) return;
              if (before.status !== "playing" || before.currentPlayer !== live.currentPlayer)
                throw new Error("AI 计划越过了当前回合。");
              const result = applyAction(before, action);
              if (!result.ok) throw new Error(result.error || "AI 行动重放失败。");
              const finished = publish(before, result.state, action, result.populationGains);
              before = result.state;
              if (finished) {
                await finished;
                unseenSteps = 0;
              } else if (++unseenSteps === 8) {
                await new Promise<void>((resolve) => setTimeout(resolve, 0));
                unseenSteps = 0;
              }
              if (!active()) return;
              if (get().eventNotice)
                await new Promise<void>((resolve) => { eventWaiter = resolve; });
            }
            if (before.status === "playing" && before.currentPlayer === live.currentPlayer)
              throw new Error("AI 计划未结束回合，请重试。");
          }
          if (currentGeneration !== generation) return;
          const next = get().game;
          set({
            busy: false,
            notice: get().notice || (next?.status === "playing" ? turnBulletin(next) : ""),
          });
        } catch (error) {
          if (currentGeneration !== generation) return;
          set({
            busy: false,
            aiError: error instanceof Error ? error.message : "AI 回合处理失败。",
          });
        }
      })();
    },
    save: () => {
      const game = get().game;
      if (!game) {
        if (latestSave() || get().savedMatches.length) set({ notice: saveSuccess });
        return true;
      }
      const saved = persist(game, notices);
      set({ notice: saved ? (client ? "正在保存到本机…" : saveSuccess) : "本地保存失败，请导出存档。" });
      return saved;
    },
    saveAndFlush: async () => {
      if (!get().save()) return false;
      const saved = await archive.flush();
      if (!saved) set({ notice: saveError });
      else if (get().notice === "正在保存到本机…") set({ notice: saveSuccess });
      return saved;
    },
    exportSave: () => {
      const { game } = get();
      return game ? serializeGame(game, notices, undefined, turnUndo) : latestSave();
    },
    load: () => {
      const raw = latestSave();
      if (raw) openSaved(raw, archive.latest ?? newMatch());
      else if (get().savedMatches.length) void get().restoreMatch(get().savedMatches[0]);
      else set({ notice: "请先开始对局。" });
    },
    importSave: (raw) => openSaved(raw, newMatch()),
    menu: () => {
      cancel(true);
      const game = get().game;
      if (game) persist(game, notices);
      set({ screen: "menu", busy: false, aiError: "", playbackStep: null, eventNotice: notices[0] ?? null });
    },
    resume: () => {
      set({ screen: "game" });
      get().advanceAI();
    },
    setNotice: (notice) => set({ notice }),
    updateSettings: (patch) => {
      const settings = { ...get().settings, ...patch };
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      } catch {
        /* Settings stay valid in memory. */
      }
      set({ settings });
    },
    resetCamera: () => set({ resetKey: get().resetKey + 1 }),
  };
});
