import type { Action, BuildingId, GameState, HeroId, Player } from "../types";
import type { NationId } from "../../nations/types";
import { ACTIVE_TECHNOLOGIES, BUILDINGS, countActiveTechnologies, LOGGING_YIELDS, UNITS } from "../data/config";
import { forecastReward, inspiration, recordTideReport, tideGrant } from "../rules/tides";
import { distance } from "../map/generate";
import { seededRandom } from "../map/random";
import { quietRounds, relationValue } from "../rules/relations";
import { isUnitVisible } from "../rules/sight";
import { isCityUnderSiege } from "../rules/cityEconomy";
import { CAMPAIGNS, type Assignment } from "./chapters";
import { roadCuts } from "./roadCuts";
import { findHeroUnit, HEROES } from "./heroes";

export { CAMPAIGNS };

type Route = "open" | "local" | "late";
interface Decision { round: number; route: Route; giftTo?: number }
type Counts = Record<Assignment["measure"], number>;
interface Mandate {
  // Imported sawmills count only until a vote or a deadline replaces this baseline.
  baseline: Counts & { retiredMills?: number };
  decisions: Decision[];
}

/** At a global checkpoint we freeze the outcome for all five sides together.
 * Only the underlying facts are saved. Descriptions, objectives, choices and
 * the chronicle are derived, never supplied as executable data by a save. */
interface Report { votes: number; ports: number; linked: boolean }
export interface CampaignState {
  mandates: Mandate[];
  reports: Report[];
}

interface Choice { id: string; label: string; effect: string; next?: string; cost: number }
interface Entry { round: number; playerId: number | null; text: string; bulletin?: number }
interface TaskDetails {
  measure: Assignment["measure"];
  gain: number;
  assistance: string;
  votingRound?: number;
  relief?: { measure: Assignment["measure"]; description: string; objective: string; gain: number; target: number };
}
export interface CampaignView {
  title: string;
  intro: string;
  trait: string;
  advice: string;
  income: number;
  breakdown: string[];
  stage: number;
  lead: HeroId | null;
  phase: string;
  world: string;
  phaseEffect?: string;
  poll?: { round: number; status: string; effect: string; detail?: string };
  headline: string;
  description: string;
  objective: string;
  task?: TaskDetails;
  overdue?: boolean;
  progress: number;
  target: number;
  deadline: number | null;
  choices: Choice[];
  history: Entry[];
}

const measures: Record<Assignment["measure"], string> = {
  works: "设施", science: "科技", levels: "城市等级总和", ports: "港口", ships: "海上单位",
  links: "连通首都的城市",
};

function goal({ measure, target }: Pick<Assignment, "measure" | "target">) {
  return `${measures[measure]}净增 ${target}`;
}

function counts(s: GameState, id: number): Counts {
  const cuts = roadCuts(s, id);
  const result = { works: 0, ports: 0, science: countActiveTechnologies(s.players[id].technologies), levels: 0, ships: 0, links: 0 };
  for (const c of s.cities) if (c.owner === id) {
    result.levels += c.level;
    if (c.connected && !cuts.has(c.id)) result.links++;
    for (const index of c.territory) {
      const t = s.tiles[index];
      if (t.owner !== id || !t.building) continue;
      result.works++;
      if (t.building === "port") result.ports++;
    }
  }
  for (const u of s.units) if (u.owner === id && UNITS[u.type].skills.includes("water")) result.ships++;
  return result;
}

export function createCampaign(s: GameState): CampaignState {
  return {
    mandates: s.players.map(p => ({ baseline: counts(s, p.id), decisions: [] })),
    reports: [],
  };
}

// Inclusive deadlines. Short imported score settings still get every chapter
// and one turn with the consequences of the final vote before scoring.
function deadlines(s: GameState) {
  const end = s.options.mode === "score" ? Math.min(17, s.options.maxRounds - 1) : 17;
  return [Math.round(end * 3 / 17), Math.round(end * 9 / 17), end];
}

function linked(a: Player, b: Player) {
  return a.id !== b.id && !a.eliminated && !b.eliminated &&
    (a.peaceWith.includes(b.id) || a.embassies.includes(b.id) || b.embassies.includes(a.id));
}

const harbours: Record<string, NationId> = { 大台: "imperia", 春州: "imperia", 丰化: "nosta", 千华: "rina" };
function harbourStatus(s: GameState, viewer = 0) {
  const cuts = roadCuts(s);
  const blocked: string[] = [];
  let available = 0;
  for (const city of s.cities) {
    if (!Object.hasOwn(harbours, city.name)) continue;
    if (city.owner === null || harbours[city.name] !== s.players[city.owner].civilization) blocked.push(city.name + "易手");
    else if (isCityUnderSiege(s, city)) {
      const witnessed = s.units.some(u => u.x === city.x && u.y === city.y && isUnitVisible(s, u, viewer));
      blocked.push(city.name + (witnessed ? "被围" : ""));
    } else if (cuts.has(city.id)) {
      const witnessed = city.owner === viewer || s.players[viewer].visible.includes(cuts.get(city.id)!.tileId);
      blocked.push(city.name + (witnessed ? "断路" : ""));
    } else available++;
  }
  return { available, blocked };
}

function tally(s: GameState, chapter: number, ports = harbourStatus(s).available): Report {
  const voters = s.players.filter(p => !p.eliminated && s.story!.mandates[p.id].decisions[chapter]?.route === "open");
  return { votes: voters.length, ports, linked: voters.some(a => voters.some(b => linked(a, b))) };
}

export function passed(chapter: number, report: Report) {
  if (chapter === 0) return report.votes >= 4;
  if (chapter === 1) return report.votes >= 2 && report.ports >= 3;
  return report.linked;
}

function phaseName(chapter: number, report: Report) {
  const success = passed(chapter, report);
  if (chapter === 0) return success ? "共用时标" : "各自校时";
  if (chapter === 1) return success ? "联合预警" : "航路失序";
  return success ? "沿岸公约" : "地方历法";
}

function phaseEffect(chapter: number, report: Report) {
  const success = passed(chapter, report);
  if (chapter === 0) return success ? "有和约的国家每回合 +1 星" : "各地沿用本地时钟";
  if (chapter === 1) return `各国每回合 ${success ? "+1" : "−1"} 星`;
  return success ? "联署国每回合 +2 星" : "各国保留本地历法";
}

function pollStatus(chapter: number, report: Report) {
  if (chapter === 0) return `${report.votes} 国公开记录`;
  if (chapter === 1) return `${report.votes} 国互通资料 · ${report.ports} 港通报`;
  return `${report.votes} 国联署 · ${report.linked ? "已有和约或使馆" : "待缔约或设馆"}`;
}

function reportText(chapter: number, report: Report) {
  return [phaseName(chapter, report), pollStatus(chapter, report), phaseEffect(chapter, report)].join(" · ");
}

function worldView(s: GameState, viewer: number) {
  const reports = s.story!.reports;
  const chapter = reports.length;
  const phase = chapter ? phaseName(chapter - 1, reports[chapter - 1]) : "潮差初现";
  // The last result is fixed. Only the next vote follows the live board.
  const current = {
    phase,
    world: chapter ? reportText(chapter - 1, reports[chapter - 1]) : phase,
    phaseEffect: chapter ? phaseEffect(chapter - 1, reports[chapter - 1]) : undefined,
  };
  if (chapter === 3) return current;
  const ports = chapter === 1 ? harbourStatus(s, viewer) : undefined;
  const poll = tally(s, chapter, ports?.available ?? 0);
  return { ...current, poll: {
    round: deadlines(s)[chapter] + 1,
    status: pollStatus(chapter, poll),
    detail: ports && (ports.blocked.length ? "停报 · " + ports.blocked.join("、") : Object.keys(harbours).join("、")),
    effect: [
      "至少 4 国公开，有和约的国家每回合 +1 星。",
      "至少 2 国互通、3 港通报，各国每回合 +1 星。否则 −1 星。",
      "任意两联署国有和约或使馆往来，全体联署国每回合 +2 星。",
    ][chapter],
  } };
}

/** Called at the start of a turn, before income. No decisions block END_TURN. */
export function advanceCampaign(s: GameState): void {
  const story = s.story;
  if (!story) return;
  const ends = deadlines(s);
  while (story.reports.length < ends.length && s.round > ends[story.reports.length]) {
    const chapter = story.reports.length;
    for (const p of s.players) {
      const row = story.mandates[p.id];
      if (p.eliminated || row.decisions.length > chapter) continue;
      row.decisions.push({ round: ends[chapter], route: "late" });
      row.baseline = counts(s, p.id);
    }
    const report = tally(s,chapter);
    story.reports.push(report);
    recordTideReport(s,chapter,passed(chapter,report));
  }
}

function modifiers(s: GameState, id: number, tideAhead = 0): [string, number][] {
  const p = s.players[id], story = s.story;
  if (!p || p.eliminated) return [];
  if (!story) {
    if (!s.tides || s.options.scenario !== "fair") return [];
    // Fair games share the national tide abilities without chapter or campaign taxes.
    switch (p.civilization) {
      case "imperia": return [["颁历顺势", tideGrant(s,id,tideAhead)]];
      case "determia": return [["精密排程", tideGrant(s,id,tideAhead)]];
      case "nosta": return [["换相储备", tideGrant(s,id,tideAhead)]];
      case "ida": return [["灵感浪潮", inspiration(s,tideAhead)]];
      case "rina": return [["听潮命中", forecastReward(s,id,tideAhead)]];
      default: return [];
    }
  }
  const { reports, mandates } = story;
  const votes = mandates[id].decisions;
  const parts: [string, number][] = [];
  const cities = s.cities.filter(c => c.owner === id);
  switch (p.civilization) {
    case "imperia": {
      const cost = Math.min(12, Math.floor(cities.length / 2));
      parts.push(["层层转呈", -cost]);
      if (votes[2]?.route === "local") parts.push(["裁撤转呈衙署", Math.min(cost, 3)]);
      break;
    }
    case "determia":
      parts.push(["精密排程", cities.length <= 4 ? 2 : 1]);
      break;
    case "nosta":
      if (cities.some(c => c.capitalOf === id)) parts.push(["丰化储备", 1]);
      if (reports.length && (!votes[1] || votes[1].route === "late")) parts.push(["空站补贴", -2]);
      break;
    case "ida":
      parts.push(["灵感浪潮", inspiration(s, tideAhead)]);
      break;
    case "rina": {
      const contacts = s.players.filter(other => linked(p, other)).length;
      const reward = forecastReward(s, id, tideAhead);
      if (reward) parts.push(["听潮命中", reward]);
      parts.push(["海上往来", contacts ? Math.min(2, contacts) : -1]);
      break;
    }
  }
  const grant = tideGrant(s,id,tideAhead);
  if (grant) parts.push([p.civilization === "nosta" ? "换相储备" : "颁历顺势", grant]);
  votes.forEach((d, chapter) => {
    if (d.route === "late") return;
    const i = branch(d);
    const { income } = rewardFor(p, chapter, i);
    if (income) parts.push([decisionTitle(p, chapter, i, d.giftTo === undefined ? undefined : s.players[d.giftTo]), income]);
  });
  if (reports.length === 1 && passed(0, reports[0]) &&
    p.peaceWith.some(other => !s.players[other].eliminated)) parts.push(["共用时标", 1]);
  if (reports.length === 2) parts.push([phaseName(1, reports[1]), passed(1, reports[1]) ? 1 : -1]);
  if (reports.length === 3 && votes[2]?.route === "open" && passed(2, reports[2])) parts.push(["沿岸公约", 2]);
  return parts;
}

export function getCampaignIncome(s: GameState, playerId: number, tideAhead = 0): number {
  return modifiers(s, playerId, tideAhead).reduce((total, [, amount]) => total + amount, 0);
}

const nation = (p: Player) => CAMPAIGNS[p.civilization as NationId];
const branch = (item: Decision) => item.route === "open" ? 0 : 1;
const routes = ["open", "local"] as const;

// A joint investigation actually funds the partner, even if it is a rival.
// The final treaty needs real diplomacy. Mere parallel votes do not suffice.
const outcomes = [
  [{ stars: -4, income: 1, score: 0 }, { stars: 4, income: 0, score: 0 }],
  [{ stars: 2, income: 1, score: 80 }, { stars: 9, income: 0, score: 50 }],
  [{ stars: 0, income: 1, score: 200 }, { stars: 8, income: 2, score: 80 }],
];
const grant = 3;

function decisionTitle(p: Player, chapter: number, index: number, partner?: Player) {
  if (chapter === 1 && index === 0 && !partner) return "向海外开放备份";
  return nation(p).decisions[chapter][index];
}

function rewardFor(p: Player, chapter: number, index: number) {
  const relief = p.civilization === "imperia" && chapter === 2 && index === 1;
  const reward = outcomes[chapter][index];
  return { ...reward, income: relief ? 0 : reward.income, relief };
}

function effect(p: Player, chapter: number, index: number, partner?: Player) {
  const { stars, income, score, relief } = rewardFor(p, chapter, index);
  return [
    stars ? `国库 ${stars < 0 ? "−" : "+"}${Math.abs(stars)} 星` : "",
    income ? `每回合 +${income} 星` : "",
    relief ? "转呈开销每回合减免至多 3 星" : "",
    score ? `+${score} 分` : "",
    partner ? `${partner.name} +${grant} 星` : "",
    index === 0 ? ["公开记录", "互通资料", "联署公约"][chapter] : "",
  ].filter(Boolean).join(" · ");
}

function chronicle(s: GameState) {
  const { mandates, reports } = s.story!;
  const ends = deadlines(s);
  const entries: Entry[] = [];
  for (const p of s.players) {
    mandates[p.id].decisions.forEach((d, chapter) => {
      const i = branch(d);
      const partner = d.giftTo === undefined ? undefined : s.players[d.giftTo];
      const text = d.route === "late"
        ? ["错过公开记录的期限，按旧例调查。", "调查逾期，转由地方处置。", "错过最后的表决，各地维持现状。"][chapter]
        : decisionTitle(p, chapter, i, partner) + " · " + effect(p, chapter, i, partner);
      entries.push({ round: d.round, playerId: p.id, text });
    });
  }
  reports.forEach((report, chapter) => entries.push({
    round: ends[chapter] + 1, playerId: null, text: reportText(chapter, report), bulletin: chapter,
  }));
  return entries.sort((a, b) => b.round - a.round || (b.playerId ?? -1) - (a.playerId ?? -1));
}

// Fix the goal when the assignment starts. Remaining research can run
// out, particularly after a long build-up before the second vote.
function attainable<T extends Pick<Assignment, "measure" | "target" | "description">>(mission: T, science: number) {
  if (mission.measure !== "science" || science + mission.target <= ACTIVE_TECHNOLOGIES.length) return mission;
  return {
    ...mission, measure: "works" as const, target: 2,
    description: mission.description + "可研究的项目已不足，改建两处示范设施，供各地试行。",
  };
}

function assignmentFor(p: Player, { baseline, decisions }: Mandate) {
  const definition = nation(p);
  if (decisions.length === 1) return attainable(definition.investigations[branch(decisions[0])], baseline.science);
  if (decisions.length === 2) return attainable(definition.responses[branch(decisions[1])], baseline.science);
  return null;
}

function proposal(s: GameState, p: Player) {
  const definition = nation(p);
  const { decisions, baseline } = s.story!.mandates[p.id];
  const chapter = decisions.length;
  const ends = deadlines(s);
  const deadline = ends[chapter] ?? null;
  const choices: Choice[] = [];
  if (chapter === 3) {
    const last = decisions[2];
    return {
      headline: last.route === "late" ? "议案搁置" : definition.decisions[2][branch(last)],
      description: last.route === "late" ? "答复未至，议事厅已散会。" : definition.endings[branch(last)],
      lead: null, objective: "本国议程结束", target: 0, progress: 0, deadline, choices,
    };
  }
  const prior = decisions[chapter - 1];
  const assignment = assignmentFor(p, s.story!.mandates[p.id]);
  const lead = assignment?.lead ?? definition.lead;
  const character = findHeroUnit(s, lead);
  const hero = character?.owner === p.id ? character : undefined;
  const target = assignment?.target ?? 0;
  let progress = 0;
  const description = prior?.route === "late"
    ? definition.overdue[chapter - 1] : assignment?.description ?? definition.opening;
  const objective = assignment ? goal(assignment) : definition.openingGoal;
  let task: TaskDetails | undefined;
  if (assignment) {
    const { measure } = assignment;
    const origin = s.cities.find(c => assignment.city === null ? c.capitalOf === p.id : c.name === assignment.city);
    const city = origin?.name ?? assignment.city ?? "帝都";
    const site = origin?.owner === p.id ? origin : undefined;
    const bonus = hero && site && distance(hero, site) <= 2;
    const current = counts(s, p.id);
    current.works += baseline.retiredMills ?? 0;
    const gain = current[measure] - baseline[measure];
    progress = Math.min(target, Math.max(0, gain + Number(!!bonus)));
    task = {
      measure, gain,
      assistance: hero ? `${HEROES[lead].name} · ${city} 2 格内 +1` +
        (bonus ? "（已计入）" : site ? "（待抵达）" : "（城市易手）") : `${HEROES[lead].name}已离场`,
      votingRound: s.round <= ends[chapter - 1] ? ends[chapter - 1] + 1 : undefined,
    };
    // A failed international warning opens an emergency path without
    // discarding work done in advance for the original assignment.
    const warning = s.story!.reports[1];
    if (chapter === 2 && warning && !passed(1, warning)) {
      const relief = attainable(definition.relief, baseline.science);
      const alternative = current[relief.measure] - baseline[relief.measure];
      task.relief = { measure: relief.measure, description: relief.description, objective: goal(relief), gain: alternative, target: relief.target };
      if (alternative >= relief.target) progress = target;
    }
  }
  if (!p.eliminated && s.status === "playing" && s.story!.reports.length === chapter &&
    s.round <= deadline && progress >= target) {
    const other = s.players.find(q => q.civilization === definition.partner && !q.eliminated);
    const next = chapter === 0 ? definition.investigations : definition.responses;
    const science = countActiveTechnologies(p.technologies);
    routes.forEach((route, i) => {
      const mission = next[i];
      const result = effect(p, chapter, i, chapter === 1 && i === 0 ? other : undefined);
      choices.push({
        id: `${p.civilization}.${chapter}.${route}`,
        label: decisionTitle(p, chapter, i, other),
        effect: result,
        next: chapter < 2 ? goal(attainable(mission, science)) : undefined,
        cost: Math.max(0, -outcomes[chapter][i].stars),
      });
    });
  }
  return {
    headline: assignment?.headline ?? definition.title,
    description, task, overdue: prior?.route === "late",
    lead: hero ? lead : null, objective, progress, target, deadline, choices,
  };
}

export function newlyCompletedTask(before: GameState, next: GameState, playerId: number) {
  if (!before.story || !next.story || next.players[playerId].eliminated ||
    before.story.mandates[playerId].decisions.length !== next.story.mandates[playerId].decisions.length) return;
  const current = proposal(next, next.players[playerId]);
  if (!current.target || current.progress < current.target) return;
  const prior = proposal(before, before.players[playerId]);
  if (prior.progress < prior.target) return current;
}

export function getCampaignView(s: GameState, playerId: number): CampaignView | null {
  const p = s.players[playerId];
  if (!s.story || !p || p.civilization === "neutral") return null;
  const { title, intro, trait, advice } = nation(p);
  return {
    title, intro,
    trait: !s.tides && p.civilization==="ida" ? "灵感浪潮 · 奇数回合 +3 星，偶数回合 −1 星。" : trait,
    advice: !s.tides && p.civilization==="ida" ? "趁奇数轮的盈余备船，给下一轮的驻军留足军费。" : advice,
    income: getCampaignIncome(s, playerId),
    breakdown: modifiers(s, playerId).map(([name, n]) => `${name} ${n >= 0 ? "+" : ""}${n}`),
    stage: s.story.mandates[playerId].decisions.length + 1,
    ...worldView(s, playerId), ...proposal(s, p), history: chronicle(s),
  };
}

export function validateCampaignChoice(s: GameState, choiceId: string, spendable: number): string | null {
  const p = s.players[s.currentPlayer];
  if (!s.story || !p || s.status !== "playing" || p.eliminated) return "当前没有可处理的故事议案。";
  const choice = proposal(s, p).choices.find(item => item.id === choiceId);
  if (!choice) return "议案尚未开放、已经处理或条件发生了变化。";
  return choice.cost > Math.min(p.resources, spendable) ? "可支配星星不足。" : null;
}

function credit(p: Player, stars: number) {
  p.resources += stars;
  p.stats.resourcesEarned += Math.max(0, stars);
}

/** Called only after validation, on the engine's working copy. */
export function applyCampaignChoice(s: GameState, choiceId: string): void {
  const p = s.players[s.currentPlayer];
  const row = s.story!.mandates[p.id];
  const chapter = row.decisions.length;
  const choice = proposal(s, p).choices.findIndex(item => item.id === choiceId);
  const decision: Decision = { round: s.round, route: routes[choice] };
  const reward = outcomes[chapter][choice];
  credit(p, reward.stars);
  p.bonusScore += reward.score;
  if (chapter === 1 && choice === 0) {
    const other = s.players.find(q => q.civilization === nation(p).partner && !q.eliminated);
    if (other) {
      credit(other, grant);
      decision.giftTo = other.id;
    }
  }
  row.decisions.push(decision);
  row.baseline = counts(s, p.id);
}

// A single stable preference per country and issue, unchanged by save /
// reload, seat order or repeated queries during the same planning pass.
const publicLean: Record<NationId, number> = {
  imperia: .55, determia: .48, nosta: .60, ida: .49, rina: .64,
};

export function getCampaignAiAction(s: GameState, spendable: number): Action | null {
  if (!s.story || s.status !== "playing") return null;
  const p = s.players[s.currentPlayer];
  const { decisions } = s.story.mandates[p.id];
  if (decisions.length !== s.story.reports.length || decisions.length === 3) return null;
  const { choices } = proposal(s, p);
  if (!choices.length) return null;
  const partner = s.players.find(q => q.civilization === nation(p).partner && !q.eliminated);
  const allies = s.players.filter(q => linked(p, q));
  const chapter = decisions.length;
  const threshold = seededRandom(`${s.options.seed}:council:${p.civilization}:${chapter}`)();
  const lean = publicLean[p.civilization as NationId];
  const siege = s.cities.some(c => c.owner === p.id && isCityUnderSiege(s, c));
  const scarce = spendable - choices[0].cost < 5;
  let support = lean;
  if (chapter === 0) {
    // Opening the books costs four now, with the benefit spread over many turns.
    support += (allies.length ? .16 : 0) - (scarce ? .55 : 0);
  } else if (chapter === 1) {
    // Sharing actually pays a grant to the partner. A fresh attack can
    // veto it even when an embassy is still standing.
    if (partner) {
      if (!p.peaceWith.includes(partner.id) && quietRounds(s, p.id, partner.id) <= 3) support = -1;
      else support += (linked(p, partner) ? .16 : -.11) + (relationValue(p, partner.id) - 50) / 150;
    } else support -= .2;
    support += decisions[0].route === "open" ? .08 : -.08;
    // Keeping the records at home pays seven more stars immediately.
    // A strained treasury or a second front makes that relief attractive.
    support -= spendable < 9 ? .34 : .13;
    if (s.players.some(q => q.id !== p.id && !q.eliminated && !p.peaceWith.includes(q.id) &&
      quietRounds(s, p.id, q.id) <= 2)) support -= .14;
  } else {
    const signed = allies.some(q => s.story!.mandates[q.id].decisions[2]?.route === "open");
    support += signed ? .36 : allies.length > 0 ? .09 : -.35;
    support += decisions[1].route === "open" ? .14 : -.12;
    if (scarce) support -= .18;
  }
  const preferOpen = spendable >= choices[0].cost && support - (siege ? .48 : 0) > threshold;
  return { type: "STORY_CHOICE", choiceId: choices[preferOpen ? 0 : 1].id };
}

/** One normal construction order, charged to the existing AI budget. The
 * caller passes the AI's observed board. Never divert funds during a siege.
 * Other assignments are already pursued by research, naval and city AI. */
export function getCampaignProject(s: GameState, legal: (state: GameState, action: Action) => boolean,
  nextRoad?: () => number | undefined): Action | null {
  if (!s.story || s.status !== "playing") return null;
  const p = s.players[s.currentPlayer];
  const task = assignmentFor(p, s.story.mandates[p.id]);
  if (p.eliminated || !task || !["works", "ports", "links"].includes(task.measure)) return null;
  const { progress, target, task: details } = proposal(s, p);
  if (progress >= target) return null;
  const cities = s.cities.filter(c => c.owner === p.id);
  if (cities.some(c => isCityUnderSiege(s, c))) return null;
  if (task.measure === "links") {
    const tileId = nextRoad?.();
    if (tileId === undefined) return null;
    const road = { type: "ROAD", tileId } as const;
    return legal(s, road) ? road : null;
  }

  const known = new Set(p.visible);
  // Prefer productive, connected cities where the investment pays off sooner.
  const cuts = roadCuts(s, p.id);
  const connected = (c: typeof cities[number]) => Number((c.connected && !cuts.has(c.id)) || c.capitalOf === p.id);
  const sites = cities.sort((a, b) => connected(b) - connected(a))
    .flatMap(c => c.territory).filter(id => known.has(id)).map(id => s.tiles[id])
    .filter(t => t.owner === p.id && !t.cityId && !t.building && !t.ruin);
  const projects: BuildingId[] = task.measure === "ports" ? ["port"] : ["farm", "mine", "port"];
  // Works are counted when the vote is taken. A camp expires at the
  // beginning of its final payout turn, before any choices can be made.
  if (task.measure === "works" && (details?.votingRound ?? s.round) < s.round + LOGGING_YIELDS.length)
    projects.push("lumberHut");
  for (const building of projects) for (const t of sites) {
    if (!BUILDINGS[building].terrain.includes(t.terrain)) continue;
    const action = { type: "BUILD", building, tileId: t.id } as const;
    if (building === "lumberHut" && t.resource === "animal" && legal(s, { type: "HARVEST", tileId: t.id })) continue;
    if (legal(s, action)) return action;
  }
  return null;
}

/** Saves before the story update deliberately have no campaign. A partial
 * current campaign cannot be reset on import to collect its rewards twice. */
export function isValidCampaign(s: GameState): boolean {
  const story = s.story;
  if (story === undefined) return true;
  if (s.options.scenario !== "story" || !story || s.players.length !== 5 ||
    new Set(s.players.map(p => p.civilization)).size !== 5 ||
    s.players.some(p => !Object.hasOwn(CAMPAIGNS, p.civilization)) ||
    !Array.isArray(story.mandates) || story.mandates.length !== s.players.length ||
    !Array.isArray(story.reports)) return false;
  const ends = deadlines(s);
  const finished = ends.filter(end => end < s.round).length;
  if (story.reports.length !== finished) return false;

  const count = (value: number, max: number) => Number.isSafeInteger(value) && value >= 0 && value <= max;
  const worldLevels = s.cities.reduce((sum, c) => sum + c.level, 0);
  for (const p of s.players) {
    const row = story.mandates[p.id];
    if (!row || !row.baseline || !Array.isArray(row.decisions) ||
      (!p.eliminated && row.decisions.length < finished) ||
      row.decisions.length > Math.min(3, finished + 1)) return false;
    const { science, levels, ships, works, ports, links, retiredMills } = row.baseline;
    if (retiredMills !== undefined && (!count(retiredMills, s.tiles.length) || retiredMills === 0 ||
      (row.decisions.length !== 1 && row.decisions.length !== 2))) return false;
    if (!count(science, countActiveTechnologies(p.technologies)) || !count(levels, worldLevels) ||
      !count(ships, s.tiles.length) || !count(works, s.tiles.length) || !count(ports, works) ||
      !count(links, s.cities.length)) return false;
    for (const [chapter, d] of row.decisions.entries()) {
      if (!d || !["open", "local", "late"].includes(d.route) ||
        !count(d.round, Math.min(s.round, ends[chapter])) || d.round <= (ends[chapter - 1] ?? 0) ||
        (d.route === "late" && (chapter >= finished || d.round !== ends[chapter]))) return false;
      if (d.giftTo !== undefined && (chapter !== 1 || d.route !== "open" ||
        !count(d.giftTo, s.players.length - 1) || s.players[d.giftTo].civilization !== nation(p).partner)) return false;
    }
  }
  return story.reports.every((r, i) => !!r && typeof r.linked === "boolean" &&
    (!r.linked || r.votes >= 2) && count(r.ports, 4) &&
    count(r.votes, story.mandates.filter(row => row.decisions[i]?.route === "open").length));
}
