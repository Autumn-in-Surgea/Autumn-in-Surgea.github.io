// A single durable transaction per checkpoint keeps the board and its
// history together, including during power loss or a forced window close.
const { DatabaseSync } = require("node:sqlite");

const maxBytes = 8_000_000;
const keep = 6;

function validateId(id) {
  if (typeof id !== "string" || !/^[\w-]{1,80}$/.test(id)) throw new Error("无效对局编号");
}

function openVault(file) {
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = FULL;
    CREATE TABLE IF NOT EXISTS turns(
      slot TEXT NOT NULL, turn INTEGER NOT NULL, summary TEXT NOT NULL, raw TEXT NOT NULL,
      PRIMARY KEY(slot, turn)
    );
  `);
  const write = db.prepare("INSERT OR REPLACE INTO turns VALUES (?,?,?,?)");
  // Turn 0 holds the live position, including a partially replayed AI turn.
  // Numbered records hold the first human command window in that round.
  const pin = db.prepare("INSERT OR IGNORE INTO turns VALUES (?,?,?,?)");
  const prune = db.prepare("DELETE FROM turns WHERE slot=? AND turn>0 AND turn NOT IN (SELECT turn FROM turns WHERE slot=? ORDER BY turn DESC LIMIT ?)");
  const list = db.prepare("SELECT summary FROM turns WHERE turn=0");
  const read = db.prepare("SELECT raw FROM turns WHERE slot=? AND turn=?");
  const versions = db.prepare("SELECT turn FROM turns WHERE slot=? AND turn>0 ORDER BY turn DESC");
  const erase = db.prepare("DELETE FROM turns WHERE slot=?");
  return {
    store(summary, raw) {
      const { id, round } = summary;
      validateId(id);
      const meta = JSON.stringify(summary);
      if (!Number.isSafeInteger(round) || round < 1 || typeof raw !== "string" ||
          Buffer.byteLength(raw) > maxBytes || Buffer.byteLength(meta) > maxBytes) throw new Error("存档无效或过大");
      const save = JSON.parse(raw);
      if (save.format !== "autumn-v2" || save.slot?.id !== id || save.game?.round !== round)
        throw new Error("存档与对局不符");
      db.exec("BEGIN IMMEDIATE");
      try {
        write.run(id, 0, meta, raw);
        if (save.game.currentPlayer === 0 && save.game.status === "playing") {
          pin.run(id, round, "", raw);
          prune.run(id, id, keep);
        }
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
    list() {
      return list.all().flatMap(({ summary }) => {
        try { return [JSON.parse(summary)]; } catch { return []; }
      });
    },
    read(id, turn = null) {
      validateId(id);
      if (turn !== null && (!Number.isSafeInteger(turn) || turn < 1)) throw new Error("无效回合");
      return read.get(id, turn ?? 0)?.raw ?? null;
    },
    versions(id) {
      validateId(id);
      return versions.all(id).map(row => row.turn);
    },
    remove(id) {
      validateId(id);
      erase.run(id);
    },
    close() { db.close(); },
  };
}

module.exports = { openVault, maxBytes };
