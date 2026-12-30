import { seededRandom } from "../map/random";
import type { CivilizationId, GameState } from "../types";

export const tideNames = {
  wilds: "旷野", home: "故园", forest: "密林", mountain: "高山", cradle: "温床",
} as const;
export type TidePhase = keyof typeof tideNames;
export type TideKind = "train" | "research" | "build" | "recover" | "port" | "naval" | "none";
export const tidePhases = Object.keys(tideNames) as TidePhase[];

// Board coordinates: west = reason, east = feeling, north = numbness, south = passion.
export const tideRadii = { cradle: 2, strong: 4.2, limit: 5 } as const;
// The number of settlements is fixed, so conquest cannot move either threshold.
export function tideWarThresholds(s: GameState) {
  const sites = Math.max(1, s.cities.length);
  return { rise: Math.ceil(sites / 20), fall: Math.ceil(sites / 40) };
}
export const tideForecast = { stake: 3, reward: 10 } as const;
const stableIncome = 3;
const calendarGrant = 8;
const reserveGrant = (s: GameState) => s.options.scenario === "fair" ? 5 : 6;
const passionIncome = (s: GameState) => s.options.scenario === "fair" ? 7 : 8;
export const forecastPayout = (s: GameState) => s.options.scenario === "fair" ? 13 : tideForecast.reward;
export const tideMotion = { retain: 0.9, force: 0.18, period: 12 } as const;
const round2 = (n: number) => Math.round(n * 100) / 100;
const period = (round: number) => Math.floor((round - 1) / tideMotion.period);
function direction(seed: string, round: number) {
  return round2(seededRandom(seed + ":tide:" + period(round))() * 360) % 360;
}
const impulses = [
  ["互设使馆", -1, 0], ["奇观揭幕", 1, 0], ["缔结和约", 0, -1], ["首都易手", 0, 1],
  ["共用时标", -1, 0], ["各自校时", 1, 0], ["联合预警", -1, 0], ["航路失序", 0, 1],
  ["沿岸公约", 0, -1], ["地方历法", 1, 0], ["撕毁和约", 0, 1],
  ["多国研讨", -.75, 0], ["战火蔓延", 0, 1], ["战事降温", 0, -1],
  ["开拓村庄", 1, 0],
] as const;
export const tideMaskLimit = 1 << impulses.length;
// The last published pages in an older save have no origin. Preserve those
// commitments, then feed the last actual endpoint into the new dynamics.
type TidePage = { round: number; main: number; echo: number } & (
  { from: [number,number]; breakout?: never } | { from?: never; breakout: boolean }
);
type TideStep = { label: string; dx: number; dy: number; echo: boolean };
interface TideCountry {
  positiveUsed: number;
  negativeUsed: number;
  isolated?: number;
  forecasts: {round: number; phase: TidePhase}[];
}
export interface TideState {
  pages: TidePage[];
  players: TideCountry[];
  pending: number;
  lastResearch?: number;
  lastVillage?: number;
  lastWonder?: number;
  researchers?: number;
  clashes?: number;
  previousClashes?: number;
  embassies: number[];
  treaties: number[];
  ruptures?: number[];
  capitals: number[];
  // Indexed by original capital. Only actual captures open an entry.
  taken: Record<number,number | null>;
}

export function createTides(s: GameState): TideState {
  return {
    pages: [1,2].map(round => ({round, main: 0, echo: 0, from: [0,0]})),
    players: s.players.map(() => ({positiveUsed: 0, negativeUsed: 0, forecasts: []})),
    pending: 0, researchers: 0, clashes: 0, previousClashes: 0, embassies: [], treaties: [], ruptures: [], capitals: [], taken: {},
  };
}
function resolve(page: TidePage, seed: string, known = true) {
  const {round} = page;
  const legacy = !page.from;
  const trend = known && !legacy ? direction(seed, round) : null;
  const angle = (trend ?? (195 + 30 * ((round - 1) % 12))) * Math.PI / 180;
  const [baseX,baseY] = page.from ?? [round2(3.2 * Math.cos(angle)),round2(3.2 * Math.sin(angle))];
  let x = baseX, y = baseY;
  const steps: TideStep[] = [];
  function push(label: string, dx: number, dy: number, echo = false) {
    const nextX = round2(x + dx), nextY = round2(y + dy);
    steps.push({label,dx:round2(nextX - x),dy:round2(nextY - y),echo});
    x = nextX;
    y = nextY;
  }
  if (!legacy && round > 1) {
    const pull = tideMotion.retain - 1;
    if (round2(x * pull) || round2(y * pull)) push("回落",x * pull,y * pull);
    if (trend !== null) push("自然推力",tideMotion.force * Math.cos(angle),tideMotion.force * Math.sin(angle));
  }
  // An event category contributes once worldwide. Opposite directions cancel
  // before clipping; neither the size of an empire nor seat order breaks ties.
  function shift(mask: number, echo: boolean) {
    if (!mask) return;
    for (const axis of [1,2] as const) {
      const events = impulses.filter((e,i) => (mask & (1 << i)) && e[axis]);
      if (!events.length) continue;
      const label = events.map(e => e[0]).join("、");
      const forces = events.map(e => e[axis]);
      const net = Math.max(0, ...forces) + Math.min(0, ...forces);
      if (!net) {
        push(label + "抵消", 0, 0, echo);
        continue;
      }
      // A reversal breaks an established current more readily than an
      // identical event can keep driving an already saturated axis.
      const at = axis === 1 ? x : y;
      const strength = echo || legacy ? 1 : at * net < 0 && Math.abs(at) >= .5 ? 2 :
        at * net > 0 && Math.abs(at) >= 1 ? .5 : 1;
      const d = net * (echo ? 1 : 2) * strength;
      const note = strength === 2 ? "（逆流）" : strength === .5 ? "（同向衰减）" : "";
      push(label + note,axis === 1 ? d : 0,axis === 2 ? d : 0,echo);
    }
  }
  shift(page.echo,true);
  shift(page.main,false);
  // Clip the sum once so reversing the order of X and Y events cannot turn the needle.
  const radius = Math.hypot(x,y);
  if (radius > tideRadii.limit) {
    const scale = tideRadii.limit / radius;
    push("盘缘限幅",x * scale - x,y * scale - y,false);
  }
  if (page.breakout) push("旧历落点",baseX - x,baseY - y);
  const amp = Math.min(tideRadii.limit,round2(Math.hypot(x,y)));
  const passion = (y || baseY || (trend === null || round === 1 ? 0 : Math.sin(angle))) > 0;
  const feeling = (x || baseX || (trend === null ? 0 : Math.cos(angle))) > 0;
  const phase: TidePhase = amp <= tideRadii.cradle ? "cradle" : passion ? feeling ? "forest" : "mountain" : feeling ? "home" : "wilds";
  return {round, baseX, baseY, x, y, amp, phase, strong: amp >= tideRadii.strong, steps, legacy, trend, remaining: tideMotion.period - 1 - (round - 1) % tideMotion.period, passion};
}
function pageFor(t: TideState | undefined, round: number) {
  return t?.pages.find(p => p.round === round);
}
function project(s: GameState, round: number, main: number): TidePage {
  const latest = s.tides?.pages.filter(p => p.round < round).at(-1);
  let page: TidePage = latest ?? { round: 1, main: 0, echo: 0, from: [0,0] };
  // During play we only ever project one step beyond the sealed calendar.
  // Simulations can request a longer event-free trajectory.
  while (page.round < round) {
    const { x, y } = resolve(page, s.options.seed, period(page.round) <= period(s.round+1));
    const next = page.round + 1;
    page = { round: next, main: next === round ? main : 0, echo: page.main, from: [x,y] };
  }
  return page;
}
/** Last seat and first seat have the same preview. An unannounced wind is
 * omitted, like current-round events. Sealed pages never need to be rerolled. */
export function worldTide(s: GameState, ahead = 0) {
  const round = Math.max(1,s.round + ahead);
  return resolve(pageFor(s.tides,round) ?? project(s,round,0),s.options.seed,period(round) <= period(s.round+1));
}

export function recordTidePact(s: GameState, other: number, kind: "embassy" | "peace" | "rupture") {
  const t = s.tides, id = s.currentPlayer;
  if (!t || (kind === "embassy" && !s.players[other].embassies.includes(id))) return;
  const key = Math.min(id,other) * s.players.length + Math.max(id,other);
  const seen = kind === "embassy" ? t.embassies : kind === "peace" ? t.treaties : (t.ruptures ??= []);
  if (seen.includes(key)) return;
  seen.push(key);
  t.pending |= kind === "embassy" ? 1 : kind === "peace" ? 4 : 1 << 10;
}
export function recordTideReport(s: GameState, chapter: number, passed: boolean) {
  if (s.tides) s.tides.pending |= 1 << (4 + chapter * 2 + Number(!passed));
}

/** Called once immediately before incrementing round, never when switching seats. */
export function closeTideRound(s: GameState) {
  const t = s.tides;
  if (!t) return;
  for (const city of s.cities) {
    const id = city.capitalOf;
    if (id === null || !(id in t.taken) || city.owner === null ||
        city.owner === t.taken[id] || t.capitals.includes(id)) continue;
    t.capitals.push(id);
    t.pending |= 8;
  }
  // One country cannot trigger an international research wave by buying
  // multiple technologies. Count orders, not splash targets or retaliation.
  const researchers = s.players.filter(p => ((t.researchers ?? 0) & (1 << p.id)) !== 0).length;
  if (researchers >= 3 && s.round - (t.lastResearch ?? -4) >= 4) {
    t.pending |= 1 << 11;
    t.lastResearch = s.round;
  }
  if (t.pending & 2) {
    if (s.round - (t.lastWonder ?? -3) < 3) t.pending &= ~2;
    else t.lastWonder = s.round;
  }
  if (t.pending & (1 << 14)) {
    if (s.round - (t.lastVillage ?? -4) < 4) t.pending &= ~(1 << 14);
    else t.lastVillage = s.round;
  }
  const delta = (t.clashes ?? 0) - (t.previousClashes ?? 0);
  const war = tideWarThresholds(s);
  if (delta >= war.rise) t.pending |= 1 << 12;
  if (delta <= -war.fall) t.pending |= 1 << 13;
  t.previousClashes = t.clashes ?? 0;
  t.clashes = t.researchers = 0;
  t.pages.push(project(s,s.round+2,t.pending));
  t.pages = t.pages.filter(page => page.round >= s.round-1);
  t.pending = 0;
  t.taken = {};
  if (s.round % tideMotion.period === 0) {
    t.treaties = [];
    t.ruptures = [];
    t.capitals = [];
  }
  for (const row of t.players) {
    row.positiveUsed = row.negativeUsed = 0;
    row.forecasts = row.forecasts.filter(f => f.round > s.round);
  }
}
type Profile = Record<Exclude<TidePhase,"cradle">, readonly [TideKind, TideKind]>;
// Each pair is a benefit and a cost for a different part of the country's economy.
const profiles: Record<Exclude<CivilizationId,"neutral">, Profile> = {
  imperia: {wilds:["research","train"],home:["recover","build"],forest:["train","research"],mountain:["build","recover"]},
  determia: {wilds:["build","train"],home:["recover","research"],forest:["train","build"],mountain:["research","recover"]},
  nosta: {wilds:["recover","research"],home:["build","train"],forest:["research","recover"],mountain:["train","build"]},
  ida: {wilds:["recover","train"],home:["research","naval"],forest:["train","recover"],mountain:["naval","research"]},
  rina: {wilds:["research","naval"],home:["port","research"],forest:["naval","recover"],mountain:["recover","port"]},
};
const kindTitle: Record<TideKind,string> = {
  train:"训练", build:"设施建设", research:"研究", recover:"本土休整", port:"港口与桥梁", naval:"舰船改装", none:"无",
};
const controls = {imperia:"颁历", determia:"隔潮", nosta:"留时", ida:"放大", rina:"听潮", neutral:"无"};
function describe(kind:TideKind, positive:boolean) {
  if (kind === "none") return "无";
  if (kind === "recover") return kindTitle[kind] + (positive ? " +3 生命" : " −2 生命");
  return kindTitle[kind] + (positive ? " 五折" : " +30%");
}
export function adjustedPrice(base: number, direction: number) {
  if (!base || !direction) return base;
  return direction < 0 ? Math.max(1, Math.floor(base / 2)) : Math.ceil(base * 13 / 10);
}
export function inspiration(s: GameState, ahead = 0) {
  if (!s.tides) return (s.round + ahead) % 2 ? 3 : -1;
  const tide = worldTide(s,ahead);
  return tide.phase === "cradle" ? 3 : tide.passion ? passionIncome(s) : -4;
}

/** Only a sealed page can pay a forecast. A two-round projection is still a guess. */
export function forecastReward(s: GameState, id: number, ahead = 0) {
  const page = pageFor(s.tides, s.round + ahead);
  if (!page || s.players[id].civilization !== "rina" || s.players[id].eliminated) return 0;
  const bet = s.tides?.players[id].forecasts.find(f => f.round === page.round);
  return bet && bet.phase === resolve(page,s.options.seed).phase ? (page.from ? forecastPayout(s) : 2) : 0;
}

function allocation(s:GameState,id:number,ahead:number,publicOnly:boolean) {
  const nation = s.players[id].civilization;
  const tide = worldTide(s,nation === "nosta" ? ahead-1 : ahead);
  const row = publicOnly ? undefined : s.tides?.players[id];
  const round = s.round + ahead;
  const [benefit,malus] = !s.tides || nation === "neutral" || tide.phase === "cradle" ?
    ["none","none"] as const : profiles[nation][tide.phase];
  // Ports and inland works draw from a single construction allowance.
  const bonus = s.options.scenario === "fair" && nation === "rina" && benefit === "port" ? "build" : benefit;
  const isolated = row?.isolated === round;
  const strong = tide.strong && nation !== "determia";
  const limit = isolated || bonus === "none" ? 0 : strong ? 2 : 1;
  let positive = limit ? limit + 1 : 0, negative = limit, matches = true;
  if (limit && nation === "nosta" && tide.phase !== worldTide(s, ahead).phase) positive++;
  if (nation === "imperia") {
    const first = worldTide(s,ahead - (round-1)%3);
    matches = first.phase === "cradle" || (s.options.scenario === "fair" && tide.phase === "cradle") ||
      tide.passion === first.passion;
    if (!matches) positive--;
    else if (limit && round % 3 === 0) { positive++; negative--; }
  }
  return {nation, tide, row, round, strong, isolated, matches, bonus, malus,
    positive: Math.max(0,positive - ((!ahead && row?.positiveUsed) || 0)),
    negative: Math.max(0,negative - ((!ahead && row?.negativeUsed) || 0))};
}

/** Fixed grants arrive with taxes, never when previewing or changing an order. */
export function tideGrant(s: GameState, id: number, ahead = 0) {
  if (!s.tides || s.round + ahead <= 1 || s.players[id].eliminated) return 0;
  const nation = s.players[id].civilization;
  if (nation === "imperia") {
    const {tide,matches} = allocation(s,id,ahead,true);
    if (!matches) return 0;
    if (s.options.scenario === "fair") return (s.round + ahead) % 3 === 0 ? calendarGrant : 0;
    return tide.phase === "cradle" ? 0 : 5;
  }
  if (nation === "determia" && s.options.scenario === "fair" &&
      worldTide(s,ahead-1).phase === worldTide(s,ahead).phase) return stableIncome;
  if (nation === "nosta" && worldTide(s,ahead-1).phase !== worldTide(s,ahead).phase &&
      s.cities.some(c => c.capitalOf === id && c.owner === id)) return reserveGrant(s);
  return 0;
}

export function tideEffects(s:GameState,id=0,ahead=0,publicOnly=false) {
  const {nation,tide,row,round,strong,isolated,matches,bonus,malus,positive,negative} = allocation(s,id,ahead,publicOnly);
  let detail = "";
  switch (nation) {
    case "imperia": {
      const first = worldTide(s,ahead-(round-1)%3);
      const order = first.phase === "cradle" ? "休养" : first.passion ? "新政" : "守成";
      const payment = s.options.scenario === "fair" ? `期末顺势或温床 +${calendarGrant} 星。` : "顺势 +5 星。";
      detail = order + "期，每三轮改制。" + (tide.phase !== "cradle" && !matches ? "逆势，增益少一次。" : payment);
      if (round%3 === 0 && matches && tide.phase !== "cradle") detail += "增益多一次，减益少一次。";
      break;
    }
    case "determia": {
      const cooldown = (row?.isolated ?? -3)+3-round;
      detail = (s.options.scenario === "fair" ? `潮相延续 +${stableIncome} 星。` : "") + (isolated ? "本轮已隔潮，增减益一同取消。" : "Ⅱ 级按 Ⅰ 级结算。" +
        (cooldown>0 ? "隔潮冷却 "+cooldown+" 轮。" : "每三轮可隔潮一次。"));
      break;
    }
    case "nosta":
      detail = (round === 1 ? "首轮同步，此后" : "") + `地方钟慢一轮。保有丰化时，换相 +${reserveGrant(s)} 星。`;
      if (bonus !== "none" && tide.phase !== worldTide(s,ahead).phase) detail += "旧潮增益多一次。";
      break;
    case "ida":
      detail = `激情 +${passionIncome(s)} 星，麻木 −4 星，温床 +3 星。` + (round === 1 ? "首轮不收税。" : "");
      break;
    case "rina": {
      const settled = row?.forecasts.find(f => f.round===round);
      const bet = row?.forecasts.find(f => f.round>round);
      detail = !ahead && settled ? (settled.phase===tide.phase ? `本轮命中，返还 ${forecastReward(s,id)} 星。` : "本轮未命中。") : "";
      detail += bet ? "已预报第 "+bet.round+" 轮为"+tideNames[bet.phase]+"。" : `花 ${tideForecast.stake} 星预报两轮后的潮相，命中返还 ${forecastPayout(s)} 星。`;
      break;
    }
  }
  return {local:tide.phase,strong,ability:controls[nation],detail,benefit:describe(bonus,true),penalty:describe(malus,false),
    positive,negative,bonus,malus};
}
function applies(kind:TideKind, action:TideKind) {
  return kind !== "none" && (kind === action || (kind === "build" && action === "port"));
}
export function tideAdjustment(s:GameState,id:number,kind:TideKind,ahead=0) {
  if (!s.tides) return 0;
  const {positive,negative,bonus,malus} = allocation(s,id,ahead,false);
  if (positive && applies(bonus,kind)) return kind === "recover" ? 3 : -1;
  if (negative && applies(malus,kind)) return kind === "recover" ? -2 : 1;
  return 0;
}
export function useTide(s:GameState,id:number,delta:number,recovery=false) {
  const row = s.tides?.players[id];
  if (!row || !delta) return;
  if ((delta > 0) === recovery) row.positiveUsed++;
  else row.negativeUsed++;
}
