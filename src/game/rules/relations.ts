import { UNITS } from "../data/config";
import { distance, neighbors } from "../map/generate";
import type { GameState, Player, RelationMemory, Unit } from "../types";
import { isUnitVisible } from "./unitVisibility";

const clamp = (n: number) => Math.max(0, Math.min(100, n));
export const relationStep = 4;
export const replyTurns = 3;

export function relationValue(p: Player, other: number) {
  return p.relations?.[other]?.value ?? (p.peaceWith.includes(other) ? 70 : 50);
}

/** Write only on a new game or inside an engine-owned copy. Read-only
 * forecasts, including the UI, must not create a contact or change a save. */
export function remember(s: GameState, actor: number, other: number): RelationMemory {
  const p = s.players[actor];
  p.relations ??= {};
  return p.relations[other] ??= {
    value: relationValue(p, other), metRound: s.round,
    ...(p.peaceWith.includes(other) && { signedOn: s.round }),
  };
}

export function initializeContacts(s: GameState) {
  for (const player of s.players) {
    for (const id of player.metPlayers) remember(s, player.id, id);
    for (const id of player.peaceOffers) remember(s, id, player.id).offeredOn ??= s.round;
  }
}

/** The breaker gets the first combat turn. Seats before the breaker act
 * in the following round, seats after it in the round of the break. */
export function truceBreaker(s: GameState, a: number, b: number) {
  if (s.players[a].peaceWith.includes(b)) return;
  if (s.players[a].relations?.[b]?.brokeOn === s.round - Number(s.currentPlayer < a)) return a;
  if (s.players[b].relations?.[a]?.brokeOn === s.round - Number(s.currentPlayer < b)) return b;
}

export function isTruce(s: GameState, a: number, b: number) {
  return truceBreaker(s, a, b) !== undefined;
}

/** A break immediately ends passage, shared sight and treaty income.
 * Only the prohibition on attacking each other survives for one turn. */
export function hostilitiesBlocked(s: GameState, a: number, b: number) {
  return s.players[a].peaceWith.includes(b) || isTruce(s, a, b);
}

function activeTreaty(s: GameState, from: number, to: number) {
  const p = s.players[from], q = s.players[to];
  return from !== to && !!p && !!q && !p.eliminated && !q.eliminated &&
    p.peaceWith.includes(to) && q.peaceWith.includes(from);
}

/** The country owning the territory grants access to the visiting country. */
export function grantsPassage(s: GameState, from: number, to: number): boolean {
  return activeTreaty(s, from, to) && !s.players[from].relations?.[to]?.passageClosed;
}

export function passageError(s: GameState, from: number, to: number, enabled: boolean) {
  if (!activeTreaty(s, from, to) || !s.players[from].metPlayers.includes(to)) return "需要双方缔结和约。";
  if (typeof enabled !== "boolean" || grantsPassage(s, from, to) === enabled) return "请选择新的通行状态。";
  return null;
}

export function setPassage(s: GameState, from: number, to: number, enabled: boolean) {
  const contact = remember(s, from, to);
  contact.passageChangedOn = s.round;
  if (enabled) delete contact.passageClosed;
  else contact.passageClosed = true;
}

export function sharesVisionWith(s: GameState, from: number, to: number): boolean {
  return s.players[from]?.relations?.[to]?.sharesVision === true && activeTreaty(s, from, to);
}

export function visionSharingError(s: GameState, from: number, to: number, enabled: boolean) {
  if (!activeTreaty(s, from, to) || !s.players[from].metPlayers.includes(to)) return "需要双方缔结和约。";
  if (typeof enabled !== "boolean" || sharesVisionWith(s, from, to) === enabled) return "请选择新的共享状态。";
  return null;
}

export function setVisionSharing(s: GameState, from: number, to: number, enabled: boolean) {
  const contact = remember(s, from, to);
  if (enabled) {
    contact.sharesVision = true;
    delete contact.visionWithdrawnOn;
  } else {
    delete contact.sharesVision;
    contact.visionWithdrawnOn = s.round;
  }
}

/** A new treaty starts with open borders and private sight in both directions. */
export function resetTreatyPermissions(s: GameState, a: number, b: number) {
  for (const contact of [remember(s, a, b), remember(s, b, a)]) {
    delete contact.sharesVision;
    delete contact.visionWithdrawnOn;
    delete contact.passageClosed;
    delete contact.passageChangedOn;
  }
}

export function recordHostility(s: GameState, actor: number, other: number, capture = false) {
  const outgoing = remember(s, actor, other);
  outgoing.attackedOn = s.round;
  if (capture) outgoing.capturedOn = s.round;
  // An unanswered offer cannot be accepted after either party attacks.
  for (const [a,b] of [[actor,other], [other,actor]]) {
    const p = s.players[a];
    if (p.peaceOffers.includes(b)) p.peaceOffers = p.peaceOffers.filter(id => id !== b);
    if (p.embassies.includes(b)) p.embassies = p.embassies.filter(id => id !== b);
  }
}

export function roundsSince(s: GameState, date?: number) {
  return date === undefined ? Infinity : s.round - date;
}

export function quietRounds(s: GameState, a: number, b: number) {
  return Math.min(roundsSince(s, s.players[a].relations?.[b]?.attackedOn),
    roundsSince(s, s.players[b].relations?.[a]?.attackedOn));
}

export function diplomaticStatus(s: GameState, a: number, b: number) {
  return s.players[a].peaceWith.includes(b) ? "和平" : quietRounds(s, a, b) <= 1 ? "交战" : "中立";
}

/** A conquest has no shared victory. A country at peace with everyone
 * will eventually have to choose one of its partners to compete with. */
export function onlyTreatyPartners(s: GameState, p: Player) {
  return s.options.mode === "conquest" && !p.eliminated &&
    p.peaceWith.some(id => !s.players[id].eliminated) &&
    s.players.every(q => q.id === p.id || q.eliminated || p.peaceWith.includes(q.id));
}

/** Whoever goes second in the seating order can answer in the same round.
 * Give both recipients the same number of actual turns to decide. */
export function replyTurnsLeft(s: GameState, sender: number, receiver: number) {
  const sent = s.players[sender].relations?.[receiver]?.offeredOn;
  if (sent === undefined) return replyTurns;
  const first = sent + Number(sender > receiver);
  return Math.max(0, Math.min(replyTurns, first + replyTurns - s.round));
}

export type RelationFactor = { label: string; weight: number };
export interface RelationReport {
  value: number;
  target: number;
  change: number;
  factors: RelationFactor[];
}

export function attitudeName(value: number) {
  return value >= 80 ? "信赖" : value >= 60 ? "友好" : value >= 40 ? "观望" : value >= 20 ? "戒备" : "敌视";
}

function report(value: number, reasons: RelationFactor[]): RelationReport {
  // Stable ties favour direct interactions over indirect geopolitical signals.
  const factors = reasons.sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight)).slice(0, 3);
  const target = clamp(50 + factors.reduce((sum, f) => sum + f.weight, 0));
  const gap = target - value;
  const change = Math.sign(gap) * Math.min(relationStep, Math.ceil(Math.abs(gap) / 5));
  return { value, target, change, factors };
}

function strength(u: Unit) {
  const d = UNITS[u.type];
  return (d.attack + d.defense + .5 * d.range) * u.hp / 10;
}

/** Remember an ally's loss for a few rounds even after its last city falls.
 * A defender's automatic counter does not make it the aggressor. */
export function allyConflict(s: GameState, observer: number, other: number) {
  const p = s.players[observer], q = s.players[other];
  const allies = p.peaceWith.filter(id => id !== other && !q.peaceWith.includes(id));
  const losses = allies.filter(id => roundsSince(s, q.relations?.[id]?.capturedOn) <= 3);
  if (losses.some(id => s.players[id].eliminated)) return "annexation";
  if (losses.length) return "capture";
  if (allies.some(id => roundsSince(s, q.relations?.[id]?.attackedOn) <= 3)) return "attack";
  if (allies.some(id => quietRounds(s, other, id) <= 3)) return "defending";
}

/** Evaluate the whole neighbourhood from a single observer's survey. Do not
 * use hidden armies, treasuries, private research or the total score. */
export function assessRelations(s: GameState, observer: number) {
  const p = s.players[observer];
  const others = p.metPlayers.filter(id => !s.players[id].eliminated);
  const reports = new Map<number, RelationReport>();
  if (!others.length || p.eliminated) return reports;
  const n = s.options.size, known = new Set(p.explored), sight = new Set(p.visible);
  const borders = new Set<number>();
  const forces = s.players.map(() => [] as Unit[]);
  const cityStrength = s.players.map(() => 0), capitals = s.players.map(() => 0);
  for (const u of s.units)
    if (isUnitVisible(s, u, observer, sight) && !u.upkeep) forces[u.owner].push(u);
  for (const city of s.cities) {
    const owner = city.owner;
    if (owner === null || !known.has(city.y * n + city.x)) continue;
    cityStrength[owner] += city.level + 1;
    if (city.capitalOf !== null) capitals[owner]++;
    if (owner === observer) for (const tile of city.territory) {
      for (const adj of neighbors(s.tiles, n, s.tiles[tile]))
        if (known.has(adj.id) && adj.owner !== null && adj.owner !== observer) borders.add(adj.owner);
    }
  }
  const leader = [observer, ...others].sort((a, b) => cityStrength[b] - cityStrength[a] || a - b)[0];
  const leading = cityStrength[leader] >= 10 && cityStrength[leader] > 1.4 * Math.max(...[observer, ...others]
    .filter(id => id !== leader).map(id => cityStrength[id]));
  const war = (a: number, b: number) => !s.players[a].peaceWith.includes(b) && quietRounds(s, a, b) <= 3;
  const standoff = onlyTreatyPartners(s, p);

  for (const id of others) {
    const q = s.players[id], own = p.relations?.[id], their = q.relations?.[observer];
    const peace = p.peaceWith.includes(id);
    const factors: RelationFactor[] = [];
    const add = (label: string, weight: number) => { if (weight) factors.push({ label, weight }); };
    const fade = (date: number | undefined, magnitude: number, decay: number) =>
      Math.max(0, magnitude - decay * roundsSince(s, date));
    const attack = fade(their?.attackedOn, 36, 5), capture = fade(their?.capturedOn, 46, 4);
    add("背弃和约", -fade(their?.brokeOn, 46, 3));
    if (capture > 0 && capture >= attack) add("夺我城池", -capture);
    else add("近期来袭", -attack);
    if (peace) {
      add("信守和约", 19);
      // Judge what the partner grants us. Only the final state at the
      // round boundary counts, regardless of how many switches were made.
      if (grantsPassage(s, id, observer)) add("开放边境", 8);
      else add("收回通行权", -21);
      if (sharesVisionWith(s, id, observer)) add("共享视野", 15);
      else add("中断共享", -fade(their?.visionWithdrawnOn, 16, 4));
      if (standoff) add("争夺统治权", -30);
    } else {
      add("拒绝议和", -fade(their?.declinedOn, 10, 2));
      if (p.peaceOffers.includes(id)) add("主动示好", 7);
    }
    const missions = Number(p.embassies.includes(id)) + Number(q.embassies.includes(observer));
    if (missions) add(missions === 2 ? "互设使馆" : "使馆往来", missions === 2 ? 23 : 16);
    const grant = s.story?.mandates[id].decisions.find(d => d.giftTo === observer);
    add("协查援助", fade(grant?.round, 22, 2));

    // Only refer to a third power the observer knows. Coalitions emerge
    // from actions, not fixed affinities between named countries.
    const third = others.filter(other => other !== id);
    if (third.some(o => war(observer, o) && war(id, o))) add("共同对敌", 23);
    else if (leading && leader !== observer && leader !== id && !p.peaceWith.includes(leader) &&
      !q.peaceWith.includes(leader)) add(war(id, leader) ? "抗衡强邻" : "共防强邻", war(id, leader) ? 18 : 11);
    const dispute = allyConflict(s, observer, id);
    if (dispute === "annexation") add("吞并盟国", -43);
    else if (dispute === "capture") add("夺取盟城", -35);
    else if (dispute === "attack") add("进攻盟友", -26);
    else if (dispute === "defending") add("与盟友交战", -9);
    else if (third.some(o => war(observer, o) && q.peaceWith.includes(o))) add("与敌方结盟", -15);
    else if (third.some(o => p.peaceWith.includes(o) && q.peaceWith.includes(o))) add("共同盟友", 10);
    if (third.some(o => roundsSince(s, q.relations?.[o]?.brokeOn) <= 4)) add("近期毁约", -18);

    const intruders = forces[id].filter(u => s.tiles[u.y * n + u.x].owner === observer);
    const pressure = intruders.length || forces[id].some(u =>
      neighbors(s.tiles, n, u).some(t => t.owner === observer));
    if (!peace && pressure) add(intruders.length ? "兵入国境" : "边境集兵", intruders.length ? -22 : -10);
    if (!peace && borders.has(id)) add("疆界相接", -6);
    const calm = Math.min(quietRounds(s, observer, id), roundsSince(s, own?.metRound ?? s.round),
      roundsSince(s, their?.brokeOn), roundsSince(s, own?.brokeOn));
    if (calm >= 3 && (!pressure || peace)) {
      // The benefit of a lull may overlap with the memory of an attack.
      const recovering = quietRounds(s, observer, id) < 12 || roundsSince(s, their?.brokeOn) < 16;
      add(recovering ? "战事缓和" : "相安无事", Math.min(14, 4 + calm * 2));
    }

    // Compare armies seen on the same front. A lack of sightings alone
    // cannot prove weakness. Only a charted empire can signal dominance.
    const force = forces[id].reduce((v,u) => v + strength(u), 0);
    const local = forces[observer].filter(u => forces[id].some(v => distance(u,v) <= 4))
      .reduce((v,u) => v + strength(u), 0);
    if ((capitals[id] >= 2 && capitals[id] * 2 >= s.players.length) || (leading && leader === id))
      add("势力独大", -24);
    else if (force && local) {
      if (force > local * 1.5) add("军力可畏", 9);
      else if (local > force * 1.5) add("兵力单薄", -8);
    }
    reports.set(id, report(relationValue(p, id), factors));
  }
  return reports;
}

/** Exactly one update per full round, regardless of seat, order count, saves
 * and whether AI actions are being shown individually or in a short report. */
export function advanceRelations(s: GameState) {
  // The calendar has just advanced. Evaluate the closing round before
  // fading its interactions, expiring unanswered mail or starting a new turn.
  const closing = { ...s, round: s.round - 1 };
  initializeContacts(closing);
  for (const player of s.players) {
    if (player.eliminated) continue;
    for (const [id, { value, change }] of assessRelations(closing, player.id))
      remember(closing, player.id, id).value = value + change;
    player.peaceOffers = player.peaceOffers.filter(id =>
      !s.players[id].eliminated && replyTurnsLeft(s, id, player.id) > 0);
  }
}
