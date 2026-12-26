import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { openVault } from "../../src/client/desktop/vault.cjs";

test("native live saves, six independent playable round starts and durable deletion", () => {
  const temp = mkdtempSync(join(tmpdir(), "surgea-test-"));
  const db = join(temp, "records.sqlite");
  let vault = openVault(db);
  function save(id, round, currentPlayer, orders) {
    const raw = JSON.stringify({ format: "autumn-v2", slot: { id }, game: { round, currentPlayer, orders, status: "playing" } });
    vault.store({ id, round }, raw);
    return raw;
  }
  try {
    const unrelated = save("b", 1, 0, 0);
    for (let turn = 1; turn <= 10; turn++) {
      save("a", turn, 0, 0);
      save("a", turn, 0, 2);
      save("a", turn, 1, 3);
    }
    vault.close();
    vault = openVault(db);
    assert.deepEqual(vault.versions("a"), [10, 9, 8, 7, 6, 5]);
    assert.equal(vault.read("a", 4), null);
    assert.equal(JSON.parse(vault.read("a")).game.currentPlayer, 1);
    assert.equal(JSON.parse(vault.read("a", 9)).game.orders, 0);
    assert.equal(JSON.parse(vault.read("a", 9)).game.currentPlayer, 0);
    assert.equal(vault.list().length, 2);
    assert.throws(() => vault.store({ id: "a", round: 10 }, unrelated));
    assert.throws(() => vault.store({ id: "a", round: 10 }, "x".repeat(8_000_001)));
    assert.throws(() => vault.remove("../../.."));
    assert.throws(() => vault.read("a", -1));
    vault.remove("a");
    assert.equal(vault.read("a"), null);
    assert.deepEqual(vault.versions("a"), []);
    assert.equal(vault.read("b"), unrelated);
  } finally {
    vault.close();
    rmSync(temp, { recursive: true });
  }
});

test("a rejected round snapshot rolls back the live record in the same transaction", () => {
  const temp = mkdtempSync(join(tmpdir(), "surgea-rollback-"));
  const file = join(temp, "records.sqlite");
  const vault = openVault(file), connection = new DatabaseSync(file);
  const save = (round) => vault.store({ id: "a", round }, JSON.stringify({
    format: "autumn-v2", slot: { id: "a" }, game: { round, currentPlayer: 0, status: "playing" },
  }));
  try {
    save(1);
    const before = vault.read("a");
    connection.exec(`CREATE TRIGGER rejected BEFORE INSERT ON turns WHEN NEW.turn = 2 BEGIN
      SELECT RAISE(ABORT, 'snapshot unavailable');
    END`);
    assert.throws(() => save(2), /snapshot unavailable/);
    assert.equal(vault.read("a"), before);
    assert.deepEqual(vault.versions("a"), [1]);
    assert.deepEqual(vault.list(), [{ id: "a", round: 1 }]);
    connection.exec("DROP TRIGGER rejected");
    save(2);
    assert.deepEqual(vault.versions("a"), [2,1]);
    assert.equal(vault.read("a", 1), before);
    assert.equal(vault.read("a"), vault.read("a", 2));
  } finally {
    connection.close();
    vault.close();
    rmSync(temp, { recursive: true });
  }
});

test("one unreadable summary leaves other saves intact and finished games do not add turn starts", () => {
  const temp = mkdtempSync(join(tmpdir(), "surgea-summary-"));
  const file = join(temp, "records.sqlite");
  const vault = openVault(file), connection = new DatabaseSync(file);
  try {
    for (const id of ["active","damaged","finished"]) {
      const game = { currentPlayer: 0, round: 8, status: id === "finished" ? "finished" : "playing" };
      vault.store({ id, round: 8 }, JSON.stringify({ format: "autumn-v2", slot: { id }, game }));
    }
    connection.exec("UPDATE turns SET summary='{' WHERE slot='damaged' AND turn=0");
    assert.deepEqual(vault.list().map(item => item.id).sort(), ["active","finished"]);
    assert.deepEqual(vault.versions("active"), [8]);
    assert.deepEqual(vault.versions("finished"), []);
    assert.equal(JSON.parse(vault.read("finished")).game.status, "finished");
    assert.ok(vault.read("damaged", 8));
  } finally {
    connection.close();
    vault.close();
    rmSync(temp, { recursive: true });
  }
});
