/** Paired terminal score games, with each country in each starting seat once
 * per map. node agent/scripts/benchmark-tide-balance.mjs [mapCount] [firstMap]
 * --fair rotates the five countries over the same standard openings.
 * --difficulty=easy|normal|hard selects the shared planner level.
 * Optional --tides-only / --control-only let the same seeds run separately.
 * With --trace, stdout contains only one JSON line per tide game. */
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { createServer } from "vite";

const args = process.argv.slice(2);
const fair = args.includes("--fair");
const size = Number(args.find(a => a.startsWith("--size="))?.slice(7) ?? (fair ? 24 : 16));
const difficulty = args.find(a => a.startsWith("--difficulty="))?.slice(13) ?? "normal";
const trace = args.includes("--trace");
const log = trace ? console.error : console.log;
const numbers = args.filter(a => !a.startsWith("--")).map(Number);
const [count = 10, start = 0] = numbers;
const modes = ["tides", "control"].filter(m => !args.includes(m === "control" ? "--tides-only" : "--control-only"));
if (numbers.length > 2 || args.filter(a => a.startsWith("--difficulty=")).length > 1 ||
  args.filter(a => a.startsWith("--size=")).length > 1 ||
  args.some(a => a.startsWith("--") && !/^--difficulty=(easy|normal|hard)$/.test(a) && !/^--size=(12|16|24)$/.test(a) &&
    !["--fair", "--trace", "--tides-only", "--control-only"].includes(a)) ||
  !Number.isSafeInteger(count) || count < 1 || !Number.isSafeInteger(start) || start < 0 ||
  !Number.isSafeInteger(count + start) || !modes.length || (trace && !modes.includes("tides")))
  throw new Error("用法 node agent/scripts/benchmark-tide-balance.mjs [地图数] [首张地图编号] [--fair] [--size=12|16|24] [--difficulty=easy|normal|hard] [--tides-only | --control-only] [--trace]");

const nations = ["imperia", "determia", "nosta", "ida", "rina"];
const terrain = ["dryland", "lakes", "continents", "archipelago", "waterworld"];
const resourceGround = { fruit: "plain", crop: "plain", animal: "forest", ore: "mountain", fish: "shallow", starfish: "deep" };
const localGround = { determia: "mountain", ida: "forest", rina: "shallow" };
const eventNames = ["embassy", "monument", "peace", "capital", "clock", "localTime",
  "warning", "seaDisruption", "coastPact", "localCalendar", "betrayal", "forum", "war", "calm", "village"];
const zeros = keys => Object.fromEntries(keys.map(k => [k, 0]));
const seats = nations.length;

// The normal rival sort keeps the same country in seat two on four of
// five starts. Rotate the seeded roster before map and player creation.
// This virtual module exists only inside this benchmark's Vite process.
const rotatedRoster = {
  name: "rotate-national-openings", enforce: "pre",
  resolveId(id) {
    if (id === "../map/openingNations" || id === "./openingNations") return "\0fair-roster";
  },
  load(id) {
    if (id !== "\0fair-roster") return;
    return `
      import { openingNations as order } from "/src/game/map/openingNations.ts";
      export { openingProfile } from "/src/game/map/openingNations.ts";
      export function openingNations(options) {
        const ring = order({ ...options, civilization: "imperia" });
        const first = ring.findIndex(n => n.id === options.civilization);
        if (options.scenario !== "fair" || first < 0) return order(options);
        return [...ring.slice(first), ...ring.slice(0, first)];
      }
    `;
  },
};

function fairOpening(g, index) {
  const options = { ...structuredClone(g.DEFAULT_OPTIONS), scenario: "fair", civilization: "imperia",
    seed: "tide-fair-" + index, size, mapType: terrain[index % terrain.length], aiCount: seats - 1,
    mode: "score", maxRounds: 30, difficulty, quickMode: false };
  const ring = g.openingNations(options);
  assert.deepEqual(ring.map(n => n.id).sort(), [...nations].sort());
  const map = g.generateMap({ ...options, civilization: "neutral" });
  let firstSight;
  return rotation => {
    const s = g.createGame({ ...options, civilization: ring[rotation].id });
    assert(s.tides && !s.story && s.options.scenario === "fair" && s.options.size === size);
    assert.deepEqual(s.cities.map(c => c.y * size + c.x), [...map.starts, ...map.villages]);
    const sight = s.players.map(p => [p.explored, p.visible]);
    firstSight ??= sight;
    assert.deepEqual(sight, firstSight, "轮换改变了初始勘察或实时视野");
    for (const p of s.players) {
      assert.equal(p.civilization, ring[(rotation + p.id) % seats].id);
      assert.deepEqual(p.technologies, []);
      assert.equal(s.cities[p.id].level, 1);
      assert.deepEqual(s.units.filter(u => u.owner === p.id).map(u => u.type), ["warrior"]);
      assert.equal(g.getSpendableStars(s, p.id), 5);
      const accessible = g.neighbors(s.tiles, size, s.cities[p.id]).filter(t => !t.lighthouse && g.isSettlementTerrain(t));
      assert(accessible.length >= 4, `${options.seed} ${p.civilization} 首都邻接的可通行陆地不足四格`);
      p.isAI = true;
    }
    const produce = new Set();
    for (const t of s.tiles) {
      const base = map.tiles[t.id];
      assert.equal(t.lighthouse, base.lighthouse);
      assert.equal(t.ruin, base.ruin);
      if (t.resource) assert.equal(t.terrain, resourceGround[t.resource]);
      if (t.resource === base.resource && t.terrain === base.terrain) continue;
      assert(!base.resource && t.resource && !t.ruin && !t.lighthouse && !t.cityId);
      const owner = s.players.find(p => p.civilization === t.terrainVariant);
      assert(owner && g.distance(t, s.cities[owner.id]) <= 2 && !produce.has(owner.id));
      if (t.terrain !== base.terrain) {
        assert(g.isSettlementTerrain(base));
        assert.equal(t.terrain, localGround[owner.civilization]);
        if (t.terrain === "shallow") {
          assert.notEqual(options.mapType, "dryland");
          assert(g.neighbors(map.tiles, size, base).some(g.isWater));
        }
      }
      produce.add(owner.id);
    }
    return s;
  };
}

function opening(g, index) {
  const seed = "tide-balance-" + index;
  const initial = g.createGame({ ...structuredClone(g.DEFAULT_OPTIONS), scenario: "fair",
    civilization: "neutral", startingProfiles: nations.map(() => "organization"),
    seed, size, mapType: terrain[index % terrain.length], aiCount: seats - 1,
    mode: "score", maxRounds: 30, difficulty, quickMode: false });
  // Keep the starting map, unit, technology and deposit fixed. Only country
  // identities rotate. Change neighbours between seeds, not within a block.
  const order = [...nations], random = g.seededRandom(seed + ":seating");
  for (let i = seats - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return rotation => {
    const s = structuredClone(initial);
    s.options.scenario = "story";
    for (const p of s.players) {
      const nation = g.getNation(order[(rotation + p.id) % seats]);
      Object.assign(p, { civilization: nation.id, name: nation.name, color: nation.color, isAI: true });
    }
    s.options.civilization = s.players[0].civilization;
    s.story = g.createCampaign(s);
    // Story mode starts with the same score in every seat.
    const initialScore = s.players.map(p => g.getScore(s, p.id));
    const high = Math.max(...initialScore);
    for (const p of s.players) {
      p.bonusScore += high - initialScore[p.id];
      p.score = high;
    }
    return s;
  };
}

function tally(g, mode) {
  return { mode, games: 0, rounds: 0, turns: 0, early: 0, truncated: 0, unpaid: 0,
    wins: zeros(nations), completedWins: zeros(nations), seatWins: zeros(nations.map((_, i) => i)),
    ...(mode === "tides" && { phases: zeros(g.tidePhases), entries: zeros(g.tidePhases), strong: 0, eventRounds: 0, echoOnly: 0,
      events: zeros(eventNames) }) };
}

function play(g, s, row) {
  if (row.mode === "control") delete s.tides;
  else s.tides ??= g.createTides(s);
  const timeline = trace && s.tides ? [] : undefined;
  let turns = 0, round = 0, previous;
  while (s.status === "playing") {
    if (s.round !== round) {
      row.rounds++;
      round = s.round;
      if (s.tides) {
        const tide = g.worldTide(s);
        row.phases[tide.phase]++;
        if (previous && previous !== tide.phase) row.entries[tide.phase]++;
        previous = tide.phase;
        if (tide.strong) row.strong++;
        // Count only published impulses that reached their target round.
        const { main, echo } = s.tides.pages.find(p => p.round === round);
        timeline?.push({ round, main, trend: tide.trend, clashes: 0, researchers: 0 });
        if (main >>> eventNames.length) throw new Error("新事件尚未列入统计");
        if (main) row.eventRounds++;
        else if (echo) row.echoOnly++;
        eventNames.forEach((name, i) => { if (main & (1 << i)) row.events[name]++; });
      }
    }
    const id = s.currentPlayer;
    let last = s;
    const result = g.runAiTurnDetailed(s, undefined, timeline ? (_, after) => { last = after; } : undefined);
    if (timeline) {
      // main belongs to this round's published tide. The two activity
      // counters are measured here, before they reset at END_TURN.
      const point = timeline.at(-1);
      point.clashes = last.tides.clashes ?? 0;
      const mask = last.tides.researchers ?? 0;
      point.researchers = last.players.filter(p => mask & (1 << p.id)).length;
    }
    s = result.state;
    row.truncated += Number(result.diagnostics.truncated);
    row.unpaid += s.units.filter(u => u.owner === id && u.upkeep).length;
    if (++turns > seats * s.options.maxRounds) throw new Error("超出计分局最大回合数");
  }
  row.games++;
  row.turns += turns;
  row.early += Number(s.players[0].eliminated);
  const winner = s.players[s.winner]?.civilization;
  if (!nations.includes(winner)) throw new Error("计分局未正常结算");
  row.wins[winner]++;
  if (!s.players[0].eliminated) row.completedWins[winner]++;
  row.seatWins[s.winner]++;
  if (timeline) console.log(JSON.stringify({ seed: s.options.seed, map: s.options.mapType, size, difficulty,
    seats: s.players.map(p => p.civilization), winner,
    scores: s.players.map(p => g.getScore(s, p.id)), rounds: timeline }));
  return winner;
}

const server = await createServer({
  root: fileURLToPath(new URL("../../", import.meta.url)),
  configFile: false, appType: "custom", optimizeDeps: { noDiscovery: true, entries: [] },
  server: { middlewareMode: true, ws: false, watch: null },
  plugins: fair ? [rotatedRoster] : [],
});
try {
  const game = {};
  for (const path of ["game/index", "game/map/openingNations", "game/story/campaign", "game/rules/tides", "nations/registry"])
    Object.assign(game, await server.ssrLoadModule("/src/" + path + ".ts"));
  const totals = modes.map(m => tally(game, m));
  const began = performance.now();
  let changed = 0;
  for (let i = start; i < start + count; i++) {
    const make = fair ? fairOpening(game, i) : opening(game, i);
    const winners = [];
    for (let seat = 0; seat < seats; seat++) {
      const sameStart = make(seat);
      const result = totals.map(row => play(game, structuredClone(sameStart), row));
      if (new Set(result).size > 1) changed++;
      winners.push(result);
    }
    log(JSON.stringify({ index: i, map: terrain[i % terrain.length], modes, winners,
      elapsed: Math.round(performance.now() - began) / 1000, cumulative: totals }));
  }
  log(JSON.stringify({ start, count, size, difficulty, fair, ...(modes.length === 2 && { changed }), totals }));
} finally { await server.close(); }
