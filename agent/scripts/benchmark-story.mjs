/** Example: npm run bench:story -- 5 0
 * Rotate the human seat, which is played by the same AI as the other seats.
 * The regular human-elimination victory condition is deliberately preserved.
 */
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const count = Number(process.argv[2] ?? 5);
const start = Number(process.argv[3] ?? 0);
if (!Number.isSafeInteger(count) || count < 1 || !Number.isSafeInteger(start) ||
    start < 0 || !Number.isSafeInteger(start + count))
  throw new Error("参数依次为对局数和起始种子序号，例如 npm run bench:story -- 5 0");

const nations = ["imperia", "determia", "nosta", "ida", "rina"];
const wins = Object.fromEntries(nations.map(id => [id, 0]));
const votes = Array.from({ length: 3 }, () => ({ passed: 0, total: 0 }));
const server = await createServer({
  root: fileURLToPath(new URL("../../", import.meta.url)),
  configFile: false, appType: "custom", optimizeDeps: { noDiscovery: true, entries: [] },
  server: { middlewareMode: true, ws: false },
});
try {
  const { createGame, DEFAULT_OPTIONS, runAiTurnDetailed } = await server.ssrLoadModule("/src/game/index.ts");
  const { passed } = await server.ssrLoadModule("/src/game/story/campaign.ts");
  const { worldTide, tidePhases } = await server.ssrLoadModule("/src/game/rules/tides.ts");
  const histogram = () => Object.fromEntries(tidePhases.map(phase => [phase, 0]));
  const phases = histogram(), entries = histogram();
  let strongRounds = 0;
  let rounds = 0, actions = 0, truncated = 0;
  for (let i = start; i < start + count; i++) {
    const civilization = nations[i % nations.length], seed = "campaign-qa-" + i;
    let game = createGame({
      ...structuredClone(DEFAULT_OPTIONS), civilization, seed, scenario: "story", aiCount: 4,
      difficulty: "normal", mode: "score", maxRounds: 30, quickMode: false,
    });
    let turns = 0, lastRound = 0, previous, strong = 0;
    const tides = histogram();
    while (game.status === "playing") {
      if (game.round !== lastRound) {
        const tide = worldTide(game);
        phases[tide.phase]++;
        tides[tide.phase]++;
        if (previous && previous !== tide.phase) entries[tide.phase]++;
        if (tide.strong) {
          strong++;
          strongRounds++;
        }
        previous = tide.phase;
        lastRound = game.round;
      }
      const result = runAiTurnDetailed(game);
      game = result.state;
      actions += result.actions.length;
      if (result.diagnostics.truncated) truncated++;
      if (++turns > 30 * nations.length) throw new Error(seed + " 超过预定回合数");
    }
    const winner = game.players[game.winner]?.civilization;
    if (!winner) throw new Error(seed + " 未分出胜负");
    wins[winner]++;
    rounds += game.round;
    const decisions = game.story.reports.map((report, chapter) => {
      const ok = passed(chapter, report);
      votes[chapter].total++;
      if (ok) votes[chapter].passed++;
      return ok;
    });
    console.log(JSON.stringify({ seed, civilization, winner, round: game.round, turns, decisions, tides, strong }));
  }
  console.log(JSON.stringify({ count, start, rounds, actions, truncated, wins, votes, phases, entries, strongRounds }));
} finally {
  await server.close();
}
