import { client, type NativeClient } from "../client/native";
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { EventNotice, GameOptions, GameState } from "../game/types";
import { deserializeGame, serializeGame, validateGameOptions, type TurnUndo } from "./save";
import type { MatchHistoryEntry } from "./matchHistory";

// The existing single save is also a synchronous checkpoint for a reload
// between a command and the completion of its IndexedDB transaction.
const latestKey = "four-shades-of-autumn.save.v2";
const fallbackKey = "four-shades-of-autumn.matches.local";
const fallbackBody = (id: string) => fallbackKey + "." + id;

export interface MatchId {
  id: string;
  startedAt: number;
}
export interface SavedMatch extends MatchId {
  updatedAt: number;
  options: GameOptions;
  name: string;
  round: number;
  cities: number;
  score: number;
  outcome: "playing" | "won" | "lost";
  /** Display only. The last write failed and this tab holds the current snapshot. */
  unsaved?: true;
}

interface Checkpoint {
  summary: SavedMatch;
  raw: string;
}

interface ArchiveDB extends DBSchema {
  summaries: { key: string; value: SavedMatch };
  saves: { key: string; value: string };
}

export function newMatch(): MatchId {
  const id = crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
  return { id, startedAt: Date.now() };
}

function describe(game: GameState, slot: MatchId, updatedAt: number): SavedMatch {
  return {
    id: slot.id, startedAt: slot.startedAt, updatedAt, options: game.options,
    name: game.players[0].name, round: game.round, score: game.players[0].score,
    cities: game.cities.filter(c => c.owner === 0).length,
    outcome: game.status === "playing" ? "playing" : game.winner === 0 ? "won" : "lost",
  };
}

export function latestSave() {
  if (client) return null;
  try {
    return localStorage.getItem(latestKey);
  } catch {
    return null;
  }
}

function localIndex(): SavedMatch[] {
  try {
    const records = JSON.parse(localStorage.getItem(fallbackKey) ?? "[]");
    return Array.isArray(records) ? records.filter(usable) : [];
  } catch {
    return [];
  }
}

// Only used where IndexedDB is blocked. Keep bodies separate so writing
// a move does not require decoding every other saved board.
function putLocal({ summary, raw }: Checkpoint) {
  localStorage.setItem(fallbackBody(summary.id), raw);
  const records = localIndex().filter(m => m.id !== summary.id);
  localStorage.setItem(fallbackKey, JSON.stringify([summary, ...records]));
}

function usable(summary: SavedMatch) {
  try {
    validateGameOptions(summary.options);
    return typeof summary.id === "string" && !!summary.id && typeof summary.name === "string" &&
      Number.isSafeInteger(summary.round) && summary.round > 0 &&
      Number.isSafeInteger(summary.cities) && summary.cities >= 0 && Number.isFinite(summary.score) &&
      ["won", "lost", "playing"].includes(summary.outcome) &&
      [summary.startedAt, summary.updatedAt].every(t => Number.isSafeInteger(t) && t >= 0 && t <= 8.64e15);
  } catch {
    return false;
  }
}

async function connect() {
  try {
    return await openDB<ArchiveDB>("four-shades-of-autumn.matches", 1, {
      upgrade(db) {
        db.createObjectStore("summaries");
        db.createObjectStore("saves");
      },
    });
  } catch {
    return null;
  }
}

async function put(db: IDBPDatabase<ArchiveDB>, { summary, raw }: Checkpoint) {
  // A row and its board must either both advance or both stay on the last turn.
  const tx = db.transaction(["summaries", "saves"], "readwrite");
  await Promise.all([
    tx.objectStore("summaries").put(summary, summary.id),
    tx.objectStore("saves").put(raw, summary.id),
    tx.done,
  ]);
}

export function createArchive(history: readonly MatchHistoryEntry[], disk: NativeClient | undefined = client) {
  const connection = disk || typeof indexedDB === "undefined" ? null : connect();
  const pending = new Map<string, Checkpoint>();
  const perTurn = new Map<string, Checkpoint>();
  let writes = Promise.resolve();
  let lastTime = 0;
  let latest: MatchId | null = null;
  let linked: MatchHistoryEntry | undefined;

  let lastHumanTurn = "";
  function enqueue(entry: Checkpoint, human = false) {
    const id = entry.summary.id;
    pending.set(id, entry);
    if (disk) {
      // Never coalesce the first chance to issue orders into an AI action.
      const round = id + "/" + entry.summary.round;
      const key = human && lastHumanTurn !== round ? round + "/first" : round;
      if (human) lastHumanTurn = round;
      perTurn.set(key, entry);
      writes = writes.then(async () => {
        if (perTurn.get(key) !== entry) return;
        perTurn.delete(key);
        try {
          await disk.store(entry.summary, entry.raw);
          if (pending.get(id) === entry) pending.delete(id);
        } catch {
          // The latest checkpoint stays exportable even on a full disk.
        }
      });
      return true;
    }
    function local() {
      try {
        putLocal(entry);
        if (pending.get(id) === entry) pending.delete(id);
        return true;
      } catch {
        return false;
      }
    }
    if (!connection) return local();
    writes = writes.then(async () => {
      // A burst of actions in the same turn only needs its newest snapshot.
      if (pending.get(id) !== entry) return;
      const db = await connection;
      if (!db) { local(); return; }
      try {
        await put(db, entry);
        if (pending.get(id) === entry) pending.delete(id);
      } catch {
        // Leave the copy in memory so it can still be exported or retried.
      }
    });
    return true;
  }

  // An unlabelled v2 save may have been imported, so associate it only
  // with a matching opening. Never fabricate progress for old seed rows.
  const raw = disk ? null : latestSave();
  if (raw) {
    try {
      const envelope = JSON.parse(raw);
      const { slot, game } = envelope;
      if (slot) {
        const summary = describe(game, slot, slot.updatedAt);
        if (!usable(summary)) throw new Error("存档摘要无效");
        latest = summary;
        lastTime = summary.updatedAt;
        writes = Promise.resolve(connection).then(async db => {
          const stored = db ? await db.get("summaries", summary.id) : localIndex().find(m => m.id === summary.id);
          if (!stored || stored.updatedAt < summary.updatedAt) {
            // A valid header alone cannot displace an intact saved board.
            try { deserializeGame(raw); } catch { return; }
            if (db) await put(db, { summary, raw });
            else putLocal({ summary, raw });
          }
        }).catch(() => { if (!pending.has(summary.id)) pending.set(summary.id, { summary, raw }); });
      } else {
        const old = deserializeGame(raw);
        linked = history.find(h => h.matchId === "legacy") ??
          history.find(h => !h.matchId && JSON.stringify(h.options) === JSON.stringify(old.options));
        latest = { id: "legacy", startedAt: linked?.startedAt ?? Date.now() };
        const summary = describe(old, latest, latest.startedAt);
        const upgraded = JSON.stringify({ ...envelope, slot: { ...latest, updatedAt: summary.updatedAt } });
        enqueue({ summary, raw: upgraded });
        try { localStorage.setItem(latestKey, upgraded); } catch { /* retain the original backup */ }
      }
    } catch {
      // A broken single save must not prevent access to intact older matches.
    }
  }

  function checkpoint(game: GameState, notices: readonly EventNotice[], slot: MatchId, undo: TurnUndo = null) {
    const updatedAt = Math.max(Date.now(), lastTime + 1);
    const summary = describe(game, slot, updatedAt);
    const raw = serializeGame(game, notices, { id: slot.id, startedAt: slot.startedAt, updatedAt }, undo);
    lastTime = updatedAt;
    latest = summary;
    if (disk) return { summary, saved: enqueue({ summary, raw }, game.currentPlayer === 0 && game.status === "playing") };
    let cached = false;
    try {
      localStorage.setItem(latestKey, raw);
      cached = true;
    } catch {
      // A large map can exceed localStorage but still fit in IndexedDB.
    }
    const queued = enqueue({ summary, raw });
    return { summary, saved: queued || cached };
  }

  async function list() {
    await writes;
    const db = await connection;
    const records = new Map<string, SavedMatch>();
    const include = (m: SavedMatch) => {
      if (usable(m) && (records.get(m.id)?.updatedAt ?? -1) < m.updatedAt) records.set(m.id, m);
    };
    for (const m of disk ? await disk.list() : localIndex()) include(m);
    if (db) for (const m of await db.getAll("summaries")) include(m);
    for (const m of pending.values()) include({ ...m.summary, unsaved: true });
    return [...records.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async function read(id: string) {
    await writes;
    const unsaved = pending.get(id);
    if (unsaved) return unsaved.raw;
    if (disk) return disk.read(id);
    const db = await connection;
    const fallback = localIndex().find(m => m.id === id);
    if (db && (!fallback || ((await db.get("summaries", id))?.updatedAt ?? -1) >= fallback.updatedAt))
      return db.get("saves", id);
    return localStorage.getItem(fallbackBody(id));
  }

  async function remove(id: string) {
    await writes;
    if (disk) {
      await disk.remove(id);
      pending.delete(id);
      if (latest?.id === id) latest = null;
      return;
    }
    const db = await connection;
    const records = localIndex();
    if (records.some(m => m.id === id)) {
      localStorage.removeItem(fallbackBody(id));
      localStorage.setItem(fallbackKey, JSON.stringify(records.filter(m => m.id !== id)));
    }
    const raw = latestSave();
    if (raw) {
      let cachedId;
      try { cachedId = JSON.parse(raw).slot?.id ?? "legacy"; } catch { /* unrelated broken backup */ }
      if (cachedId === id) localStorage.removeItem(latestKey);
    }
    if (db) {
      const tx = db.transaction(["summaries", "saves"], "readwrite");
      await Promise.all([tx.objectStore("summaries").delete(id), tx.objectStore("saves").delete(id), tx.done]);
    }
    pending.delete(id);
    if (latest?.id === id) latest = null;
  }

  return {
    checkpoint, read, remove, list, linked,
    get latest() { return latest; },
    async flush() {
      let tail;
      do {
        tail = writes;
        await tail;
      } while (tail !== writes);
      return pending.size === 0;
    },
    unsaved: (id: string) => pending.has(id),
  };
}
