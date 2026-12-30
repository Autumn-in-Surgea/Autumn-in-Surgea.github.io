/** Offline policy search with seeded self-play. No gameplay telemetry, network
 * service or runtime training. Only --write replaces the six fitted weights.
 *
 * node agent/scripts/train-ai.mjs --write
 * node agent/scripts/train-ai.mjs --evaluate --against=1d3c99e
 */
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker } from "node:worker_threads";
import { createServer } from "vite";

const root = fileURLToPath(new URL("../../", import.meta.url));
const model = "src/game/ai/trainedPriorities.ts";
const limits = { network: 72, industry: 68, coast: 66, envoy: 14, specialist: 18, timber: 16 };
const vector = f => Object.fromEntries(Object.keys(limits).map(key => [key, f(key)]));
const zero = vector(() => 0);
const maps = ["dryland", "lakes", "continents", "archipelago", "waterworld"];
const seats = 4, samples = maps.length * 2, generations = 3, population = 9;
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const against = process.argv.find(a => a.startsWith("--against="))?.slice("--against=".length);

// The same rules, only the planner comes from the optional baseline revision.
function historicalPlanner(revision) {
  const ref = git("rev-parse", "--verify", "--end-of-options", revision + "^{commit}");
  const base = root + "src/game/baseline-ai/";
  return {
    name: "historical-planner", enforce: "pre",
    resolveId(id, importer) {
      if (id === "/src/game/baseline-ai/ai.ts") return base + "ai.ts";
      if (importer?.startsWith(base) && /^\.\/[\w-]+$/.test(id)) return base + id.slice(2) + ".ts";
    },
    load(id) {
      if (id.startsWith(base)) return git("show", ref + ":src/game/ai/" + id.slice(base.length));
    },
  };
}

// Reward the first useful application of a mechanic per country. Training the
// same troop repeatedly, spamming letters or flipping a grant cannot farm it.
function mechanic(before, action) {
  switch (action.type) {
    case "BUILD": return action.building;
    case "HARVEST": return before.tiles[action.tileId].resource;
    case "UPGRADE_NAVAL": return action.unitType;
    case "TRAIN": return action.unitType;
    case "CITY_REWARD": return action.reward;
    case "PEACE": return before.players[before.currentPlayer].peaceOffers.includes(action.targetPlayer)
      ? "accepted" : "proposed";
    case "SET_VISION_SHARING": return action.enabled ? "shared" : undefined;
    case "SET_PASSAGE": return action.enabled ? "reopened" : "closed";
    default: return action.type;
  }
}
const groups = {
  industry: ["farm","mine","granary","factory","town","ROAD","bridge","lumberHut","BURN_FOREST"],
  navigation: ["port","scout","rammer","bomber","starfish"],
  diplomacy: ["proposed","accepted","EMBASSY","shared"],
  field: ["EXAMINE","HEAL","PROMOTE","CONVERT","HEAL_OTHERS","INFILTRATE"],
  recruits: ["rider","defender","archer","swordsman","catapult","knight"],
};
function play(game, planner, split, index) {
  let state = game.createGame({ ...structuredClone(game.DEFAULT_OPTIONS),
    scenario: "fair", mode: index < maps.length ? "score" : "conquest", maxRounds: 30,
    size: 24, mapType: maps[index % maps.length], seed: "cabinet-" + split + "-" + index,
    aiCount: seats - 1, difficulty: "normal", quickMode: false });
  // The playable seat normally leaves sharing and border control to the
  // human. In self-play every seat delegates those decisions to its AI.
  for (const p of state.players) p.isAI = true;
  const used = state.players.map(() => new Set());
  const orders = {};
  const track = (before, _after, action) => {
    const key = mechanic(before, action);
    if (!key) return;
    used[before.currentPlayer].add(key);
    orders[key] = (orders[key] ?? 0) + 1;
  };
  let opening = 0, explored = 0, unpaid = 0, turns = 0;
  while (state.status === "playing" && state.round <= 30) {
    const seat = state.currentPlayer, round = state.round;
    const result = planner.runAiTurnDetailed(state, undefined, track);
    if (result.diagnostics.truncated) throw new Error("Truncated " + state.options.seed);
    state = result.state;
    turns++;
    if (round === 10) {
      opening += state.cities.filter(c => c.owner === seat).length;
      explored += state.players[seat].explored.length;
    }
    unpaid += state.units.filter(u => u.owner === seat && u.upkeep).length;
  }
  const coverage = Object.fromEntries(Object.entries(groups).map(([group, keys]) =>
    [group, used.reduce((n, history) => n + keys.filter(key => history.has(key)).length, 0)]));
  const income = state.players.reduce((sum,p) => sum + game.getIncome(state, p.id), 0);
  const development = state.cities.reduce((sum,c) => sum + (c.owner === null ? 0 : c.level), 0);
  // No reward for closing borders, starting wars or winning. Keep some
  // pressure to expand, develop, defend and avoid arrears while diversifying.
  const fitness = coverage.industry * 1.6 + coverage.navigation * 1.4 + coverage.diplomacy * 1.6 +
    coverage.field * 1.3 + coverage.recruits * .6 + opening * 1.1 + explored / 110 +
    income / 14 + development / 14 + Math.min(60, orders.ATTACK ?? 0) / 12 - unpaid * 2;
  return { stats: { fitness, turns, ...coverage, opening, explored, income, development, unpaid }, orders };
}

async function trainer() {
  const server = await createServer({
    root, configFile: false, appType: "custom", optimizeDeps: { noDiscovery: true, entries: [] },
    server: { middlewareMode: true, ws: false, watch: null },
    plugins: against ? [historicalPlanner(against)] : [],
  });
  try {
    const game = await server.ssrLoadModule("/src/game/index.ts");
    const baseline = against ? await server.ssrLoadModule("/src/game/baseline-ai/ai.ts") : null;
    const { priorities } = await server.ssrLoadModule("/" + model);
    const saved = { ...priorities };
    for (;;) {
      const [job] = await once(parentPort, "message");
      if (!job) break;
      // Each worker owns its own Vite module graph. Mutate only that isolated
      // copy and fully reset between candidates, never an in-game profile.
      Object.assign(priorities, job.weights ?? saved);
      parentPort.postMessage(play(game, job.historical ? baseline : game, job.split, job.index));
    }
  } finally { await server.close(); }
}
function sum(rows, field) {
  const totals = {};
  for (const row of rows) for (const [key, count] of Object.entries(row[field]))
    totals[key] = (totals[key] ?? 0) + count;
  return totals;
}
async function main() {
  const workers = Array.from({length: Math.min(3,availableParallelism())},
    () => new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) }));
  async function evaluate(candidates, split) {
    const jobs = candidates.flatMap(candidate =>
      Array.from({length:samples}, (_,index) => ({ ...candidate, index, split })));
    const results = [];
    let head = 0;
    await Promise.all(workers.map(async worker => {
      while (head < jobs.length) {
        const slot = head++;
        worker.postMessage(jobs[slot]);
        [results[slot]] = await once(worker, "message");
      }
    }));
    return candidates.map((candidate,i) => {
      const rows = results.slice(i*samples, (i+1)*samples);
      return { ...candidate, stats:sum(rows, "stats"), orders:sum(rows,"orders") };
    });
  }
  try {
    let weights;
    if (!process.argv.includes("--evaluate")) {
      // A bounded cross-entropy search. Each generation refits the sampling
      // window to its best three policies. Never tune on the held-out seeds.
      let state = 190315;
      const random = () => (state = (Math.imul(state,1664525) + 1013904223) >>> 0) / 4294967296;
      let centre = vector(k => limits[k] / 2);
      let radius = vector(k => limits[k] / 2);
      let best;
      for (let generation = 0; generation < generations; generation++) {
        const candidates = Array.from({length:population}, (_,i) => ({ weights: !i ? centre :
          vector(k => Math.round(Math.min(limits[k],Math.max(0,centre[k] + (2*random()-1)*radius[k])))) }));
        if (!generation) candidates[1].weights = zero;
        const scores = await evaluate(candidates, "fit");
        const elite = scores.sort((a,b) => b.stats.fitness - a.stats.fitness).slice(0,3);
        if (!best || elite[0].stats.fitness > best.stats.fitness) best = elite[0];
        centre = vector(k => Math.round(elite.reduce((s,e) => s + e.weights[k],0) / elite.length));
        radius = vector(k => Math.max(limits[k] * .1,...elite.map(e => Math.abs(e.weights[k]-centre[k]))));
        console.log(JSON.stringify({ generation, elite:elite.map(e => [e.weights,e.stats.fitness]) }));
      }
      weights = best.weights;
      console.log(JSON.stringify({trainingGames:generations*population*samples, best}));
    }
    const inspect = [...(against ? [{ historical: against }] : []), {weights:zero}, {weights}];
    for (const result of await evaluate(inspect, "holdout"))
      console.log(JSON.stringify({ heldOutGames:samples, ...result }));
    if (weights && process.argv.includes("--write")) {
      const body = Object.entries(weights).map(([k,v]) => "  " + k + ": " + v + ",").join("\n");
      await writeFile(root + model, "// Generated by node agent/scripts/train-ai.mjs --write\nexport const priorities = {\n" + body + "\n} as const;\n");
    }
    const complete = workers.map(worker => once(worker, "exit"));
    for (const worker of workers) worker.postMessage(null);
    await Promise.all(complete);
  } catch (error) {
    await Promise.all(workers.map(worker => worker.terminate()));
    throw error;
  }
}
if (isMainThread) await main();
else await trainer();
