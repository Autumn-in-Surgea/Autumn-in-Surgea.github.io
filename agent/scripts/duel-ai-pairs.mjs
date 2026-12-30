/**
 * Freeze a planner before editing, then compare it under the current rules:
 *   cp -R src/game/ai artifacts/before-ai
 *   node agent/scripts/duel-ai-pairs.mjs artifacts/before-ai 5 0 --size=12 --strict
 * Arguments are an AI directory, map count and first map index. --check only
 * exercises one turn of each planner per suite. Use src/game/ai as the
 * directory to verify the comparison itself with two copies of one planner.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const args = process.argv.slice(2);
const [folder, countText = "5", firstText = "0", extra] = args.filter(a => !a.startsWith("--"));
const count = Number(countText), first = Number(firstText);
const size = Number(args.find(a => a.startsWith("--size="))?.slice(7) ?? 12);
const suite = args.find(a => a.startsWith("--suite="))?.slice(8) ?? "all";
const check = args.includes("--check"), strict = args.includes("--strict");
const suites = ["fair", "anonymous", "free"].filter(name => suite === "all" || name === suite);
if (!folder || extra !== undefined || !suites.length || !Number.isSafeInteger(count) || count < 1 ||
  !Number.isSafeInteger(first) || first < 0 || !Number.isSafeInteger(first + count) ||
  args.some(a => a.startsWith("--") && !/^--(size=(12|16|24)|suite=(all|fair|anonymous|free)|check|strict)$/.test(a)))
  throw new Error("用法 node agent/scripts/duel-ai-pairs.mjs AI目录 [地图数] [起始编号] [--size=12|16|24] [--suite=all|fair|anonymous|free] [--check] [--strict]");

const root = fileURLToPath(new URL("../../", import.meta.url));
const prefix = root + "src/game/baseline-ai/";
const terrain = ["dryland", "lakes", "continents", "archipelago", "waterworld"];
const nations = ["imperia", "determia", "nosta", "ida", "rina"];
const log = data => console.log(JSON.stringify(data));

// Only the planner and its sibling modules come from the frozen directory.
// Leave all ../rules, ../map, ../data and ../story imports to the same Vite
// instance as the current AI, even if the old directory is outside the repo.
const server = await createServer({
  root, configFile: false, appType: "custom", optimizeDeps: { noDiscovery: true, entries: [] },
  server: { middlewareMode: true, ws: false, watch: null },
  plugins: [{
    name: "paired-planner", enforce: "pre",
    resolveId(id, importer) {
      if (id === "/src/game/baseline-ai/ai.ts") return prefix + "ai.ts";
      if (importer?.startsWith(prefix) && /^\.\/[\w-]+$/.test(id)) return prefix + id.slice(2) + ".ts";
    },
    load(id) {
      if (id.startsWith(prefix)) return readFileSync(resolve(folder, id.slice(prefix.length)), "utf8");
    },
  }],
});

function opening(game, name, index) {
  const free = name === "free", fair = name === "fair";
  const options = { ...structuredClone(game.DEFAULT_OPTIONS), scenario: free ? "free" : "fair",
    civilization: name === "anonymous" ? "neutral" : nations[index % nations.length],
    seed: "ai-pairs-" + name + "-" + index, mapType: terrain[index % terrain.length],
    size, aiCount: fair ? 4 : 1, startingProfiles: ["organization", "organization"],
    mode: "score", maxRounds: 30, difficulty: "normal", quickMode: false };
  // Free maps use the slider configuration instead of fair terrain presets.
  if (free) options.mapSettings.landRatio = [0.85, 0.70, 0.62, 0.48, 0.35][index % 5];
  const s = game.createGame(options);
  assert.equal(!!s.tides, fair);
  assert.equal(s.players.length, options.aiCount + 1);
  if (fair) assert.deepEqual(s.players.map(p => p.civilization).sort(), [...nations].sort());
  for (const p of s.players) p.isAI = true;
  return s;
}

function metrics() {
  return { seats: 0, wins: 0, winsWithoutEarly: 0, score: 0, turns: 0, truncated: 0, unpaid: 0,
    immediate: 0, empty: 0, forecasts: 0, isolations: 0 };
}

// One shared observer for both planners. Exclude occupied cities and measure
// before the next player's turn can move units or change sight.
function measure(observer, beforeEnd, side) {
  if (beforeEnd.status !== "playing") return;
  const k = observer.observe(beforeEnd);
  if (!k.enemies.length) return;
  for (const id of observer.buildThreatMap(beforeEnd, k, false).canOccupy.keys()) {
    const guard = k.occupants.get(id);
    if (guard && guard.owner !== k.player) continue;
    side.immediate++;
    if (!guard) side.empty++;
  }
}

function play(game, observer, planners, opening, parity, totals) {
  let s = structuredClone(opening);
  const controls = s.players.map(p => p.id % 2 === parity ? "current" : "baseline");
  const commands = [];
  while (s.status === "playing") {
    const seat = s.currentPlayer, controller = controls[seat], side = totals[controller];
    let last = s;
    const turn = planners[controller].runAiTurnDetailed(s, undefined, (_, after, action) => {
      if (action.type !== "END_TURN") last = after;
    });
    measure(observer, last, side);
    side.turns++;
    side.truncated += Number(turn.diagnostics.truncated);
    side.unpaid += turn.state.units.filter(u => u.owner === seat && u.upkeep).length;
    for (const action of turn.actions) {
      if (action.type === "TIDE_FORECAST") side.forecasts++;
      if (action.type === "TIDE_INSULATE") side.isolations++;
      if (!opening.tides) assert(!action.type.startsWith("TIDE_"));
    }
    commands.push(JSON.stringify([s.round, seat, turn.actions]));
    s = turn.state;
    assert.equal(!!s.tides, !!opening.tides);
    assert(commands.length <= opening.players.length * opening.options.maxRounds);
  }
  assert.equal(s.status, "finished");
  assert(controls[s.winner]);
  const early = s.players[0].eliminated;
  const scores = s.players.map(p => game.getScore(s, p.id));
  for (const [id, controller] of controls.entries()) {
    totals[controller].seats++;
    totals[controller].score += scores[id];
  }
  totals.games++;
  totals.early += Number(early);
  totals[controls[s.winner]].wins++;
  totals[controls[s.winner]].winsWithoutEarly += Number(!early);
  return { commands, result: { currentSeats: s.players.filter(p => controls[p.id] === "current").map(p => p.id),
    winner: s.winner, winningAI: controls[s.winner], early, turns: commands.length, scores } };
}

try {
  const game = await server.ssrLoadModule("/src/game/index.ts");
  const observer = await server.ssrLoadModule("/src/game/ai/knowledge.ts");
  const baseline = await server.ssrLoadModule("/src/game/baseline-ai/ai.ts");
  const planners = { current: game, baseline };
  assert.notEqual(game.runAiTurnDetailed, baseline.runAiTurnDetailed);
  const summaries = [];
  for (const name of suites) {
    if (check) {
      const s = opening(game, name, first);
      for (const planner of Object.values(planners)) {
        const turn = planner.runAiTurnDetailed(structuredClone(s));
        assert.equal(turn.state.currentPlayer, 1);
        assert.equal(turn.actions.at(-1)?.type, "END_TURN");
      }
      continue;
    }
    const totals = { name, games: 0, early: 0, differentCommands: 0, differentWinner: 0,
      differentScores: 0, current: metrics(), baseline: metrics() };
    for (let i = first; i < first + count; i++) {
      const s = opening(game, name, i);
      // No teams. Swap every controller, never a country, opening or move order.
      const [a, b] = [0, 1].map(parity => play(game, observer, planners, s, parity, totals));
      const shorter = Math.min(a.commands.length, b.commands.length);
      let same = 0;
      while (same < shorter && a.commands[same] === b.commands[same]) same++;
      const changed = same < Math.max(a.commands.length, b.commands.length);
      totals.differentCommands += Number(changed);
      totals.differentWinner += Number(a.result.winner !== b.result.winner);
      totals.differentScores += Number(a.result.scores.some((score, id) => score !== b.result.scores[id]));
      log({ name, seed: s.options.seed, size, terrain: name === "free" ? s.options.mapSettings.landRatio : s.options.mapType,
        seats: s.players.map(p => p.civilization), runs: [a.result, b.result], firstDifferentTurn: changed ? same + 1 : null });
    }
    assert.equal(totals.current.seats, totals.baseline.seats);
    assert.equal(totals.current.wins + totals.baseline.wins, totals.games);
    summaries.push(totals);
    // --strict is for tide-only revisions. Compare whole action lists per
    // seat-turn, not just winners, in both modes that have no tides.
    if (strict && name !== "fair" &&
      (totals.differentCommands || totals.differentWinner || totals.differentScores)) process.exitCode = 1;
  }
  log({ folder, size, first, count, suites, check, strict, summaries });
} finally {
  await server.close();
}
