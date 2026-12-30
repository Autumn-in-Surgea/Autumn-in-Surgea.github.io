/** Fit three policy parameters in seeded five-seat matches. Only --write
 * updates the game. --evaluate reruns the comparison with the shipped model.
 * The tide rules, command budgets and economic price checks never change. */
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = fileURLToPath(new URL("../../", import.meta.url));
const model = "src/game/ai/trainedTides.ts";
const maps = ["dryland", "lakes", "continents", "archipelago", "waterworld"];
const nations = ["imperia", "determia", "nosta", "ida", "rina"];
const passive = { price: 0, timing: 0, reserve: 0 };
const candidates = [6, 12, 18].flatMap(price => [2, 6].flatMap(timing =>
  [2, 5].map(reserve => ({ price, timing, reserve }))));

function price(game, s, action) {
  const id = s.currentPlayer;
  switch (action.type) {
    case "BUILD": return game.getBuildingCost(s, id, action.building);
    case "TRAIN": return game.getTrainingOrderCost(s, s.cities.find(c => c.id === action.cityId), action.unitType);
    case "RESEARCH": return game.getTechCost(s, id, action.techId);
    case "UPGRADE_NAVAL": return game.getNavalUpgradeOrderCost(s, s.units.find(u => u.id === action.unitId), action.unitType);
    default: return 0;
  }
}

function play(game, { split, index }) {
  const story = split === "story";
  let s = game.createGame({ ...structuredClone(game.DEFAULT_OPTIONS),
    seed: "tide-" + split + "-" + index, mapType: maps[index], size: 16,
    civilization: nations[index], aiCount: 4, scenario: story ? "story" : "fair",
    mode: "score", maxRounds: 30, difficulty: "normal", quickMode: false });
  // Synthetic training openings use small maps and normal sight. Attach
  // the real national economy, campaign events and clock only in this script.
  if (!story) {
    s.options.scenario = "story";
    s.story = game.createCampaign(s);
    s.tides = game.createTides(s);
  }
  if (!s.tides || !nations.every(n => s.players.some(p => p.civilization === n)))
    throw new Error("Expected all five nations and an active tide");
  for (const p of s.players) p.isAI = true;
  const score = () => s.players.reduce((v,p) => v + game.getScore(s, p.id), 0);
  const start = score();
  const m = { turns: 0, rounds: 0, cradle: 0, strong: 0, discounted: 0, surcharge: 0,
    insulate: 0, forecasts: 0, resolved: 0, hits: 0, threatened: 0, vacant: 0, unpaid: 0, truncated: 0 };
  const pending = new Map();
  while (s.status === "playing" && s.round <= 12) {
    const id = s.currentPlayer;
    if (m.rounds !== s.round) {
      m.rounds = s.round;
      const tide = game.worldTide(s);
      m.cradle += Number(tide.phase === "cradle");
      m.strong += Number(tide.strong);
    }
    const prediction = pending.get(s.round);
    if (prediction?.id === id) {
      m.resolved++;
      m.hits += Number(prediction.phase === game.worldTide(s).phase);
    }
    let end = s;
    const result = game.runAiTurnDetailed(s, undefined, (before, after, action) => {
      end = after;
      if (action.type === "TIDE_INSULATE") m.insulate++;
      if (action.type === "TIDE_FORECAST") {
        pending.set(before.round + 2, { id, phase: action.phase });
        m.forecasts++;
      }
      const delta = price(game, { ...before, tides: undefined }, action) - price(game, before, action);
      m.discounted += Math.max(0, delta);
      m.surcharge += Math.max(0, -delta);
    });
    const k = game.observe(end);
    for (const tile of game.buildThreatMap(end, k, false).canOccupy.keys()) {
      const guard = k.occupants.get(tile);
      if (guard && guard.owner !== id) continue;
      m.threatened++;
      if (!guard) m.vacant++;
    }
    m.turns++;
    m.truncated += Number(result.diagnostics.truncated);
    s = result.state;
    m.unpaid += s.units.filter(u => u.owner === id && u.upkeep).length;
  }
  m.development = s.cities.reduce((v,c) => v + (c.owner === null ? 0 : c.level), 0);
  m.scoreGain = score() - start;
  m.income = s.players.reduce((v,p) => v + game.getIncome(s, p.id), 0);
  m.forecastNet = game.tideForecast.reward * m.hits - game.tideForecast.stake * m.resolved;
  m.fitness = m.discounted - m.surcharge + m.forecastNet +
    m.development + m.scoreGain / 500 + m.income / 2 - 8 * m.vacant - 4 * m.unpaid - 20 * m.truncated;
  return m;
}

async function train() {
  const server = await createServer({
    root, configFile: false, appType: "custom", optimizeDeps: { noDiscovery: true, entries: [] },
    server: { middlewareMode: true, ws: false, watch: null },
  });
  try {
    const game = {};
    for (const path of ["index", "ai/knowledge", "story/campaign", "rules/tides", "rules/engine"]) {
      Object.assign(game, await server.ssrLoadModule("/src/game/" + path + ".ts"));
    }
    const { tideWeights } = await server.ssrLoadModule("/" + model);
    const saved = { ...tideWeights };
    const batch = (split, policies) => {
      const rows = policies.map(weights => {
        Object.assign(tideWeights, weights ?? saved);
        const indices = split === "story" ? [0] : maps.map((_, i) => i);
        return indices.map(index => play(game, { split, index }));
      });
      return rows.map((games, i) => {
        const totals = {};
        for (const row of games) for (const [key, value] of Object.entries(row)) totals[key] = (totals[key] ?? 0) + value;
        console.log(split, JSON.stringify({ weights: policies[i] ?? "saved", ...totals }));
        return { weights: policies[i], ...totals };
      });
    };
    let best;
    if (!process.argv.includes("--evaluate")) {
      const rows = batch("fit", candidates);
      best = rows.sort((a, b) => b.fitness - a.fitness)[0].weights;
      console.log("Selected", best);
    }
    const holdout = batch("holdout", [passive, best]);
    const story = batch("story", [passive, best]);
    if (best && process.argv.includes("--write")) {
      if ([...holdout, ...story].some(row => row.truncated)) throw new Error("Truncated validation game");
      const fields = Object.entries(best).map(([k,v]) => "  " + k + ": " + v + ",").join("\n");
      await writeFile(root + model, "// Generated by node agent/scripts/train-tides.mjs --write\n" +
        "export const tideWeights = {\n" + fields + "\n} as const;\n");
    }
  } finally { await server.close(); }
}
await train();
