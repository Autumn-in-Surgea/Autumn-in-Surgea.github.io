/** node agent/scripts/duel-ai.mjs [baseline git revision|self] [score|conquest]
 * Without a revision, pair normal against easy. With a revision, only load
 * its AI directory. Both sides play the current engine with current prices.
 * "self" collects recruitment data for normal against normal on each map.
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const [revision, mode = "score"] = process.argv.slice(2);
if (!["score", "conquest"].includes(mode)) throw new Error("Choose score or conquest");
const root = fileURLToPath(new URL("../../", import.meta.url));
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const selfPlay = revision === "self";
const ref = revision && !selfPlay && git("rev-parse", "--verify", "--end-of-options", revision + "^{commit}");
const base = root + "src/game/baseline-ai/";
const server = await createServer({
  root, configFile: false, appType: "custom", optimizeDeps: { noDiscovery: true, entries: [] },
  server: { middlewareMode: true, ws: false },
  plugins: [{
    name: "local-baseline-planner",
    enforce: "pre",
    resolveId(id, importer) {
      if (id === "/src/game/baseline-ai/ai.ts") return base + "ai.ts";
      if (importer?.startsWith(base) && /^\.\/[\w-]+$/.test(id)) return base + id.slice(2) + ".ts";
    },
    load(id) {
      if (id.startsWith(base)) return git("show", ref + ":src/game/ai/" + id.slice(base.length));
    },
  }],
});

try {
  const game = await server.ssrLoadModule("/src/game/index.ts");
  const opponent = ref ? await server.ssrLoadModule("/src/game/baseline-ai/ai.ts") : game;
  const maps = ["dryland","lakes","continents","archipelago","waterworld"];
  const results = [];
  const orders = {};
  for (let i = 0; i < 20; i++) {
    const seed = "coast-" + i, mapType = maps[i % maps.length];
    for (const seat of selfPlay ? [0] : [0,1]) {
      let s = game.createGame({ ...structuredClone(game.DEFAULT_OPTIONS),
        scenario: "fair", size: 24, aiCount: 1, seed, mode, mapType, maxRounds: 30, quickMode: false });
      // Seat swaps change the planner, never the map, opening or turn order.
      while (s.status === "playing" && s.round <= 60) {
        const current = s.currentPlayer === seat;
        const difficulty = current || ref || selfPlay ? "normal" : "easy";
        const planner = current ? game : opponent;
        const turn = planner.runAiTurnDetailed({ ...s, options: { ...s.options, difficulty } });
        if (selfPlay) for (const action of turn.actions) {
          if (action.type === "TRAIN" || action.type === "UPGRADE_NAVAL")
            orders[action.unitType] = (orders[action.unitType] ?? 0) + 1;
        }
        s = turn.state;
      }
      const result = { seed, mapType, seat, rounds: s.round, win: s.winner === null ? null : s.winner === seat,
        scores: [seat,1-seat].map(id => game.getScore(s,id)) };
      results.push(result);
      console.log(JSON.stringify(result));
    }
  }
  const wins = results.filter(r => r.win).length;
  const unfinished = results.filter(r => r.win === null).length;
  console.log(JSON.stringify(selfPlay ? { mode, games: results.length, orders } :
    { baseline: ref || "easy", mode, games: results.length, wins,
    losses: results.length - wins - unfinished, unfinished,
    first: results.filter(r => r.win && r.seat === 0).length,
    second: results.filter(r => r.win && r.seat === 1).length }));
} finally {
  await server.close();
}
