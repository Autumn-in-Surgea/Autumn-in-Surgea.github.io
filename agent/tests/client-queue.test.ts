import { describe, expect, it } from "vitest";
import type { NativeClient } from "../../src/client/native";
import { createArchive, newMatch, type SavedMatch } from "../../src/store/matchArchive";
import { deserializeGame } from "../../src/store/save";
import { newGame } from "./helpers";

function fixture() {
  const writes: string[] = [];
  const rows = new Map<string, { summary: SavedMatch; raw: string }>();
  let fail = false;
  const disk: NativeClient = {
    platform: "desktop",
    store: async (summary, raw) => {
      if (fail) throw Error("device full");
      writes.push(raw);
      rows.set(summary.id, { summary, raw });
    },
    read: async id => rows.get(id)?.raw ?? null,
    list: async () => [...rows.values()].map(r => r.summary),
    remove: async id => { rows.delete(id); },
    versions: async () => [],
    exportFile: async () => false,
    choose: async () => null,
    fullscreen: async () => {},
  };
  return { disk, writes, storageError: (value: boolean) => { fail = value; } };
}

describe("客户端本地存档", () => {
  it("密集命令允许合并，但保留每回合第一次可操作的棋局和最后一帧", async () => {
    const { disk, writes } = fixture();
    const archive = createArchive([], disk);
    const slot = newMatch(), game = newGame();
    for (let round = 1; round <= 2; round++) {
      game.round = round;
      for (const stars of [8, 7, 6, 5]) {
        game.currentPlayer = stars === 5 ? 1 : 0;
        game.players[0].resources = stars;
        archive.checkpoint(game, [], slot);
      }
    }
    expect(await archive.flush()).toBe(true);
    expect(writes.map(raw => {
      const s = deserializeGame(raw);
      return [s.round, s.currentPlayer, s.players[0].resources];
    })).toEqual([[1,0,8], [1,1,5], [2,0,8], [2,1,5]]);
    const restored = createArchive([], disk);
    expect(await restored.read(slot.id)).toBe(writes.at(-1));
    expect(await restored.list()).toMatchObject([{ id: slot.id, round: 2 }]);
  });

  it("写入失败时仍能导出最新棋局，恢复写入后再删除不留下本地副本", async () => {
    const { disk, storageError } = fixture();
    const archive = createArchive([], disk);
    const slot = newMatch(), game = newGame();
    storageError(true);
    archive.checkpoint(game, [], slot);
    expect(await archive.flush()).toBe(false);
    expect(await archive.list()).toMatchObject([{ id: slot.id, unsaved: true }]);
    const raw = await archive.read(slot.id);
    expect(deserializeGame(raw!).round).toBe(1);
    storageError(false);
    game.round++;
    archive.checkpoint(game, [], slot);
    expect(await archive.flush()).toBe(true);
    expect(archive.unsaved(slot.id)).toBe(false);
    await archive.remove(slot.id);
    expect(await archive.read(slot.id)).toBeNull();
    expect(await archive.list()).toEqual([]);
    expect(archive.latest).toBeNull();
  });

  it("写入途中关闭会等到最后一次写入完成，两个对局互不覆盖", async () => {
    const { disk, writes } = fixture();
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const store = disk.store;
    disk.store = async (...args) => { await gate; await store(...args); };
    const archive = createArchive([], disk);
    const a = newMatch(), b = newMatch(), game = newGame();
    archive.checkpoint(game, [], a);
    const saved = archive.flush();
    await Promise.resolve();
    game.round++;
    archive.checkpoint(game, [], b);
    expect(writes).toHaveLength(0);
    release();
    expect(await saved).toBe(true);
    expect(writes).toHaveLength(2);
    expect((await archive.list()).map(item => item.id)).toEqual([b.id, a.id]);
    await archive.remove(a.id);
    expect(deserializeGame((await archive.read(b.id))!).round).toBe(2);
  });
});
