import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_OPTIONS } from "../../src/game/data/config";
import { addMatchHistory, persistMatchHistory, readMatchHistory } from "../../src/store/matchHistory";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { newGame } from "./helpers";

describe("difficulty in autumn-v2 saves", () => {
  it.each(["fair", "story", "free"] as const)("keeps hard difficulty in a %s game", scenario => {
    const game = newGame({ scenario, difficulty: "hard", civilization: "imperia" });
    const saved = serializeGame(game);
    expect(JSON.parse(saved).format).toBe("autumn-v2");
    const restored = deserializeGame(saved);
    expect(restored.options).toMatchObject({ scenario, difficulty: "hard" });
    expect(restored.players).toEqual(game.players);
  });

  it.each(["easy", "normal"] as const)("preserves an older %s game without quick mode metadata", difficulty => {
    const game = newGame({ difficulty, quickMode: true });
    delete game.options.quickMode;
    const restored = deserializeGame(JSON.stringify({ format: "autumn-v2", game }));
    expect(restored.options.difficulty).toBe(difficulty);
    expect(restored.options.quickMode).toBeUndefined();
  });

  it("continues to reject unknown difficulty identifiers", () => {
    const saved = JSON.parse(serializeGame(newGame()));
    saved.game.options.difficulty = "impossible";
    expect(() => deserializeGame(JSON.stringify(saved))).toThrow(/开局设置/);
  });
});

describe("difficulty in match history", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps all three levels across reloads and skips only the invalid record", () => {
    expect(DEFAULT_OPTIONS.difficulty).toBe("normal");
    const key = "four-shades-of-autumn.match-history.v1";
    const ordinary = { startedAt: 1, options: DEFAULT_OPTIONS };
    const easy = { startedAt: 2, options: { ...DEFAULT_OPTIONS, difficulty: "easy" } };
    const invalid = { startedAt: 3, options: { ...DEFAULT_OPTIONS, difficulty: "unknown" } };
    const storage = new Map([[key, JSON.stringify([invalid, easy, ordinary])]]);
    vi.stubGlobal("localStorage", {
      getItem: (id: string) => storage.get(id) ?? null,
      setItem: (id: string, data: string) => storage.set(id, data),
    });
    const old = readMatchHistory();
    expect(old).toEqual([easy, ordinary]);
    const next = addMatchHistory({ ...DEFAULT_OPTIONS, difficulty: "hard" }, old!);
    expect(persistMatchHistory(next)).toBe(true);
    expect(readMatchHistory()?.map(record => record.options.difficulty)).toEqual(["hard", "easy", "normal"]);
  });
});
