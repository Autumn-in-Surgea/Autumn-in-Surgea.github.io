/** node agent/scripts/duel-ai.mjs [baseline git revision|self] [score|conquest] [--world|--frontier] [--quick] [--keep-going]
 * Without a revision, pair normal against easy. With a revision, only load
 * its AI directory. Both sides play the current engine with current prices.
 * "self" collects recruitment data for normal against normal on each map.
 * --world compares five-seat self-play on identical maps. Conquest measures
 * the opening only, while score includes the full diplomatic campaign.
 * --frontier compares unguarded cities at the end of each player's turn.
 * --keep-going records crashes in an old duelling planner separately. It
 * never catches errors in the current planner or treats a crash as a win.
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const [revision, mode = "score"] = process.argv.slice(2);
if (!["score", "conquest"].includes(mode)) throw new Error("Choose score or conquest");
const root = fileURLToPath(new URL("../../", import.meta.url));
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const selfPlay = revision === "self";
const quickMode = process.argv.includes("--quick");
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

const maps = ["dryland","lakes","continents","archipelago","waterworld"];

function worldSample(game, planner, revision) {
  const orders = { recruitment: 0, warriors: 0, offers: 0, accepted: 0, refused: 0,
    broken: 0, embassies: 0, attacks: 0 };
  const opening = { samples: 0, units: 0, cities: 0, explored: 0, income: 0, suspended: 0 };
  const track = (before, _after, action) => {
    switch (action.type) {
      case "TRAIN":
        orders.recruitment++;
        if (action.unitType === "warrior") orders.warriors++;
        break;
      case "PEACE":
        if (before.players[before.currentPlayer].peaceOffers.includes(action.targetPlayer)) orders.accepted++;
        else orders.offers++;
        break;
      case "DECLINE_PEACE": orders.refused++; break;
      case "BREAK_PEACE": orders.broken++; break;
      case "EMBASSY": orders.embassies++; break;
      case "ATTACK": orders.attacks++; break;
    }
  };
  const games = 20;
  for (let i = 0; i < games; i++) {
    let s = game.createGame({ ...structuredClone(game.DEFAULT_OPTIONS), seed: "coast-" + i,
      scenario: "fair", mode, mapType: maps[i % maps.length], size: 24, aiCount: 4,
      difficulty: "normal", quickMode, maxRounds: 30 });
    while (s.status === "playing" && s.round <= (mode === "score" ? 30 : 10)) {
      const id = s.currentPlayer, round = s.round;
      s = planner.runAiTurnDetailed(s, undefined, track).state;
      if (round !== 10) continue;
      const troops = s.units.filter(u => u.owner === id);
      opening.samples++;
      opening.units += troops.length;
      opening.suspended += troops.filter(u => u.upkeep).length;
      opening.cities += s.cities.filter(c => c.owner === id).length;
      opening.explored += s.players[id].explored.length;
      opening.income += game.getIncome(s, id);
    }
  }
  console.log(JSON.stringify({ revision, mode, quickMode, games, round10Totals: opening, orders }));
}

// Compare both planners with the same observer and movement rules. A city
// already occupied by the enemy is under siege, not an empty post.
function frontierSample(game, observer, planner, revision) {
  const stats = { immediate: 0, immediateEmpty: 0, nearby: 0, nearbyEmpty: 0, front: 0, frontEmpty: 0,
    turns: 0, unpaid: 0, truncated: 0, unfinished: 0 };
  for (let i = 0; i < 4; i++) {
    let s = game.createGame({ ...structuredClone(game.DEFAULT_OPTIONS), seed: "coast-" + i,
      scenario: "fair", mode, mapType: maps[i], size: 24, aiCount: 3, difficulty: "normal", quickMode });
    for (const p of s.players) p.isAI = true;
    while (s.status === "playing" && s.round <= 40) {
      const seat = s.currentPlayer;
      let last = s;
      const turn = planner.runAiTurnDetailed(s, undefined, (_, after, order) => {
        if (order.type !== "END_TURN") last = after;
      });
      s = turn.state;
      stats.turns++;
      stats.truncated += Number(turn.diagnostics.truncated);
      stats.unpaid += s.units.filter(u => u.owner === seat && u.upkeep).length;
      if (last.status !== "playing" || last.currentPlayer !== seat) continue;
      const k = observer.observe(last);
      const { canOccupy } = observer.buildThreatMap(last, k, false);
      const rivals = k.cities.filter(c => c.owner !== null && c.owner !== seat &&
        !last.players[seat].peaceWith.includes(c.owner));
      for (const city of k.ownCities) {
        const id = city.y * last.options.size + city.x, guard = k.occupants.get(id);
        if (guard && guard.owner !== seat) continue;
        const nearby = k.enemies.some(e => e.upkeep !== "suspended" && game.distance(city, e) <= 3 &&
          !game.UNITS[e.type].skills.some(skill => skill === "infiltrate" || skill === "navalOnly"));
        const front = rivals.some(c => game.distance(city, c) <= 5);
        if (canOccupy.has(id)) { stats.immediate++; if (!guard) stats.immediateEmpty++; }
        if (nearby) { stats.nearby++; if (!guard) stats.nearbyEmpty++; }
        if (front) { stats.front++; if (!guard) stats.frontEmpty++; }
      }
    }
    stats.unfinished += Number(s.status !== "finished");
  }
  console.log(JSON.stringify({ revision, mode, quickMode, ...stats }));
}

async function benchmark() {
  const game = await server.ssrLoadModule("/src/game/index.ts");
  const opponent = ref ? await server.ssrLoadModule("/src/game/baseline-ai/ai.ts") : game;
  if (process.argv.includes("--frontier")) {
    const observer = await server.ssrLoadModule("/src/game/ai/knowledge.ts");
    if (ref) frontierSample(game, observer, opponent, ref);
    frontierSample(game, observer, game, "current");
    return;
  }
  if (process.argv.includes("--world")) {
    if (ref) worldSample(game, opponent, ref);
    worldSample(game, game, "current");
    return;
  }
  const results = [];
  const orders = {};
  let baselineErrors = 0;
  for (let i = 0; i < 20; i++) {
    const seed = "coast-" + i, mapType = maps[i % maps.length];
    match: for (const seat of selfPlay ? [0] : [0,1]) {
      let s = game.createGame({ ...structuredClone(game.DEFAULT_OPTIONS),
        scenario: "fair", size: 24, aiCount: 1, seed, mode, mapType, maxRounds: 30, quickMode });
      // Seat swaps change the planner, never the map, opening or turn order.
      while (s.status === "playing" && s.round <= (selfPlay ? 120 : 60)) {
        const current = s.currentPlayer === seat;
        const difficulty = current || ref || selfPlay ? "normal" : "easy";
        const planner = current ? game : opponent;
        let turn;
        try {
          turn = planner.runAiTurnDetailed({ ...s, options: { ...s.options, difficulty } });
        } catch (error) {
          if (current || !ref || !process.argv.includes("--keep-going")) throw error;
          console.error(JSON.stringify({ seed, mapType, seat, round: s.round, baseline: ref, error: String(error) }));
          baselineErrors++;
          process.exitCode = 1;
          continue match;
        }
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
  console.log(JSON.stringify(selfPlay ? { mode, games: results.length, orders, unfinished,
    longest: Math.max(...results.map(r => r.rounds)) } :
    { baseline: ref || "easy", mode, games: results.length, baselineErrors, wins,
    losses: results.length - wins - unfinished, unfinished,
    first: results.filter(r => r.win && r.seat === 0).length,
    second: results.filter(r => r.win && r.seat === 1).length }));
}

try {
  await benchmark();
} finally {
  await server.close();
}
