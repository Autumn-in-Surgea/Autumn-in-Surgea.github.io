import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as idb from "fake-indexeddb";
import { getReachableTiles } from "../../src/game";
import { serializeGame } from "../../src/store/save";
import { newGame } from "./helpers";

const latest = "four-shades-of-autumn.save.v2";
const history = "four-shades-of-autumn.match-history.v1";

beforeEach(() => {
  for (const [name, value] of Object.entries(idb))
    if (name.startsWith("IDB")) vi.stubGlobal(name, value);
  vi.stubGlobal("indexedDB", new idb.IDBFactory());
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  });
});
afterEach(() => vi.unstubAllGlobals());

// Recreate the app without changing the browser's database or storage.
async function reopen() {
  vi.resetModules();
  const get = (await import("../../src/store/gameStore")).useGameStore.getState;
  await get().refreshMatches();
  return get;
}

it("saves commands before returning to the menu and keeps identical openings independent", async () => {
  const options = newGame().options;
  let get = await reopen();
  get().start(options);
  const first = get().activeMatchId;
  const game = get().game!;
  const unit = game.units.find(u => u.owner === 0)!;
  const [to] = getReachableTiles(game, unit.id);
  expect(get().command({ type: "MOVE", unitId: unit.id, to })).toBe(true);
  await get().refreshMatches();
  localStorage.removeItem(latest); // exercise the database alone
  get = await reopen();
  get().start(options);
  const second = get().activeMatchId;
  expect(second).not.toBe(first);
  get().menu();
  const [b, a] = get().savedMatches;
  expect([b.id, a.id]).toEqual([second, first]);
  expect(await get().restoreMatch(a)).toBe(true);
  const current = () => get().game!.units.find(u => u.id === unit.id)!;
  expect(current()).toMatchObject({ x: game.tiles[to].x, y: game.tiles[to].y, moved: true });
  expect(get().command({ type: "RESIGN" })).toBe(true);
  get().menu();
  expect(await get().restoreMatch(b)).toBe(true);
  expect(current()).toMatchObject({ x: unit.x, y: unit.y, moved: false });
  expect(get().game!.status).toBe("playing");
  await get().refreshMatches();
  get = await reopen();
  expect(get().savedMatches.map(m => [m.id, m.outcome]))
    .toEqual([[second, "playing"], [first, "lost"]]);
});

it("exports an inactive match and imports an independent copy with the right unread event", async () => {
  const get = await reopen();
  const notices = [{ title: "甲", message: "已读" }, { title: "乙", message: "未读" }];
  get().importSave(serializeGame(newGame({ seed: "A" }), notices));
  get().acknowledgeEvent();
  get().menu();
  const original = get().savedMatches[0];
  get().start(newGame({ seed: "B" }).options);
  get().menu();
  const backup = await get().exportMatch(original);
  expect(JSON.parse(backup!)).not.toHaveProperty("slot");
  expect(get().importSave(backup!)).toBe(true);
  expect(get().game!.options.seed).toBe("A");
  expect(get().eventNotice).toEqual(notices[1]);
  get().acknowledgeEvent();
  get().menu();
  expect(await get().restoreMatch(original)).toBe(true);
  expect(get().eventNotice).toEqual(notices[1]);
  await get().refreshMatches();
  expect(new Set(get().savedMatches.map(m => m.id)).size).toBe(3);
});

it("removes only the requested match, including the latest checkpoint, without reviving it", async () => {
  const get = await reopen();
  get().start(newGame({ seed: "A" }).options);
  get().start(newGame({ seed: "B" }).options);
  get().menu();
  const [active, other] = get().savedMatches;
  expect(await get().deleteMatch(other)).toBe(true);
  expect(await get().restoreMatch(other)).toBe(false);
  expect(get().screen).toBe("menu");
  expect(get().game!.options.seed).toBe("B");
  expect(await get().deleteMatch(active)).toBe(true);
  expect(get().game).toBeNull();
  expect(get().activeMatchId).toBeNull();
  expect(localStorage.getItem(latest)).toBeNull();
  const next = await reopen();
  expect(next().savedMatches).toEqual([]);
});

it("links only one older seed row to a v2 save even on repeated reloads", async () => {
  const game = newGame();
  game.round = 8;
  const recent = { startedAt: 2000, options: game.options };
  const older = { startedAt: 1000, options: game.options };
  localStorage.setItem(latest, serializeGame(game));
  localStorage.setItem(history, JSON.stringify([recent, older]));
  await reopen();
  const get = await reopen();
  expect(get().savedMatches).toMatchObject([{ startedAt: 2000, round: 8 }]);
  const seeds = get().matchHistory.filter(entry => !entry.matchId);
  expect(seeds).toEqual([older]);
  expect(await get().deleteMatch(seeds[0])).toBe(true);
  expect(await get().restoreMatch(get().savedMatches[0])).toBe(true);
  expect(get().game!.round).toBe(8);
  await get().refreshMatches();
});

it("keeps intact database saves accessible and removable when the latest checkpoint is damaged", async () => {
  const get = await reopen();
  get().start(newGame().options);
  await get().refreshMatches();
  localStorage.setItem(latest, "broken json");
  const next = await reopen();
  const [match] = next().savedMatches;
  expect(await next().exportMatch(match)).toBeTruthy();
  expect(await next().deleteMatch(match)).toBe(true);
  const reloaded = await reopen();
  expect(reloaded().savedMatches).toEqual([]);
});

it("does not revive a match removed in another tab when returning to the menu", async () => {
  const first = await reopen();
  first().start(newGame().options);
  first().menu();
  await first().refreshMatches();
  const second = await reopen();
  expect(await second().deleteMatch(second().savedMatches[0])).toBe(true);
  await first().refreshMatches();
  expect(first().game).toBeNull();
  expect(await first().saveAndFlush()).toBe(true);
  expect((await reopen())().savedMatches).toHaveLength(0);
});

it("replays the latest valid checkpoint after a reload before the database write", async () => {
  const game = newGame({ seed: "reload" });
  const slot = { id: "checkpoint", startedAt: 1, updatedAt: 2 };
  localStorage.setItem(latest, serializeGame(game, [], slot));
  await reopen();
  localStorage.removeItem(latest);
  const get = await reopen();
  const [saved] = get().savedMatches;
  expect(saved).toMatchObject(slot);
  expect(await get().restoreMatch(saved)).toBe(true);
  expect(get().game!.options.seed).toBe("reload");
  await get().refreshMatches();
});

it("allows exporting either board and warns if both storage mechanisms are blocked", async () => {
  vi.stubGlobal("indexedDB", undefined);
  vi.stubGlobal("localStorage", undefined);
  const get = await reopen();
  get().start(newGame({ seed: "first" }).options);
  get().start(newGame({ seed: "second" }).options);
  get().menu();
  expect(await get().saveAndFlush()).toBe(false);
  await get().refreshMatches();
  expect(get().savedMatches.map(m => m.unsaved)).toEqual([true, true]);
  for (const match of get().savedMatches) {
    expect(JSON.parse((await get().exportMatch(match))!).game.options.seed).toBe(match.options.seed);
  }
});

it("keeps every playable board beyond the former ten-seed limit without localStorage", async () => {
  vi.stubGlobal("localStorage", undefined);
  const get = await reopen();
  const options = newGame().options;
  for (let i = 0; i < 11; i++) get().start({ ...options, seed: String(i) });
  expect(await get().saveAndFlush()).toBe(true);
  const next = await reopen();
  expect(next().savedMatches).toHaveLength(11);
  expect(await next().restoreMatch(next().savedMatches[10])).toBe(true);
  expect(next().game!.options.seed).toBe("0");
  await next().refreshMatches();
});

it.each(["stale", "incomplete"])("keeps database progress when the local backup is %s", async kind => {
  const get = await reopen();
  get().start(newGame().options);
  const stale = localStorage.getItem(latest)!;
  expect(get().command({ type: "RESIGN" })).toBe(true);
  await get().refreshMatches();
  const backup = JSON.parse(stale);
  if (kind === "incomplete") {
    backup.slot.updatedAt = get().savedMatches[0].updatedAt + 1;
    backup.game.tiles = [];
  }
  localStorage.setItem(latest, JSON.stringify(backup));
  const next = await reopen();
  expect(next().savedMatches).toMatchObject([{ outcome: "lost" }]);
  expect(await next().restoreMatch(next().savedMatches[0])).toBe(true);
  expect(next().game!.status).toBe("finished");
  await next().refreshMatches();
});
