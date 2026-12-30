import { distance } from "../map/generate";
import { canApplyAction, getReachableTiles } from "../rules/engine";
import { allyConflict, assessRelations, grantsPassage, onlyTreatyPartners, quietRounds, relationValue, roundsSince, sharesVisionWith, type RelationReport } from "../rules/relations";
import type { Action, Unit } from "../types";
import type { Knowledge } from "./knowledge";
import { priorities } from "./trainedPriorities";
import { navigationField } from "./navigation";

function underSiege(k: Knowledge, other: number) {
  const n = k.view.options.size;
  return k.cities.some(c => {
    if (c.owner !== k.player && c.owner !== other) return false;
    const occupier = k.occupants.get(c.y * n + c.x);
    return occupier?.owner === (c.owner === other ? k.player : other);
  });
}

function peaceInterest(k: Knowledge, id: number, opinion: RelationReport, replying: boolean) {
  const s = k.view, p = s.players[k.player], q = s.players[id];
  const memory = p.relations?.[id], theirs = q.relations?.[p.id];
  if (q.eliminated || underSiege(k, id) || quietRounds(s, p.id, id) < 2 ||
    roundsSince(s, memory?.brokeOn) < 7 || roundsSince(s, theirs?.brokeOn) < 7) return -Infinity;

  const rivals = s.players.filter(r => !r.eliminated && r.id !== p.id);
  const allies = rivals.filter(r => p.peaceWith.includes(r.id)).length;
  const last = s.options.mode === "conquest" && rivals.length === 1;
  const embassy = p.embassies.includes(id) || q.embassies.includes(p.id);
  const close = k.enemies.some(e => e.owner === id &&
    (s.tiles[e.y * s.options.size + e.x].owner === p.id || k.ownCities.some(c => distance(e,c) <= 1)));
  // Don't give up a clear capture or offer peace to every remaining rival.
  if (!replying && (close || roundsSince(s, memory?.offeredOn) < 8 ||
    roundsSince(s, memory?.declinedOn) < 5 || roundsSince(s, theirs?.declinedOn) < 6)) return -Infinity;
  if (last) {
    // A single negotiated respite can be useful in a duel. Repeating it
    // indefinitely would make a conquest impossible.
    if (memory?.signedOn || (!replying && (!embassy || opinion.value < 70))) return -Infinity;
    if (replying && s.options.difficulty !== "easy" && opinion.value < 65 && !embassy) return -Infinity;
  } else if (s.options.mode === "conquest" && allies >= Math.ceil(rivals.length / 2)) return -Infinity;

  const fighting = p.metPlayers.filter(o => o !== id && !p.peaceWith.includes(o) && !s.players[o].eliminated &&
    (quietRounds(s, p.id, o) <= 3 || k.enemies.some(e => e.owner === o &&
      k.ownCities.some(c => distance(e, c) <= 2))));
  const common = fighting.some(o => !q.peaceWith.includes(o) && quietRounds(s, o, id) <= 3);
  const threatened = k.enemies.filter(e => e.owner === id && k.ownCities.some(c => distance(c, e) <= 3)).length;
  const secondFront = fighting.length > 0 && (close || threatened >= 2);
  const dispute = allyConflict(s, p.id, id);
  // Treat the fall of a partner's city as an immediate strategic change,
  // even though the long-term relationship is still cooling gradually.
  if (dispute === "annexation" || (dispute === "capture" && !secondFront)) return -Infinity;
  const alignedAgainstUs = fighting.some(o => q.peaceWith.includes(o));
  // Durable trust carries most of the vote. A shared enemy or the need to
  // withdraw from one front can outweigh temporary distrust.
  let interest = .7 * opinion.value + .3 * opinion.target + (embassy ? 8 : 0)
    + (common ? 16 : secondFront ? 14 : fighting.length ? 7 : 0)
    - (dispute === "attack" || dispute === "capture" ? 17 : alignedAgainstUs && !common ? 11 : 0)
    - (allies * 4) - (close && !secondFront ? 12 : 0);
  if (s.options.mode === "score") interest += 4;
  if (common || (quietRounds(s, p.id, id) >= 4 && roundsSince(s, memory?.metRound) >= 3 &&
    (embassy || opinion.value >= 54))) interest += priorities.envoy * .4;
  if (replying && s.options.difficulty === "easy") interest += 9;
  return interest;
}

export function respondToPeace(k: Knowledge): Action | undefined {
  const s = k.view, p = s.players[k.player];
  if (!p.peaceOffers.length) return;
  const reports = assessRelations(s, k.player);
  // If two rivals ask at once, choose the better partner before using up
  // diplomatic room. Answer the rest explicitly instead of leaving stale mail.
  const offers = p.peaceOffers.flatMap(id => {
    const opinion = reports.get(id);
    return opinion ? [{ id, score: peaceInterest(k, id, opinion, true) }] : [];
  }).sort((a, b) => b.score - a.score || a.id - b.id);
  if (!offers.length) return;
  const best = offers[0];
  return { type: best.score >= 52 ? "PEACE" : "DECLINE_PEACE", targetPlayer: best.id };
}

export function proposePeace(k: Knowledge): Action | undefined {
  const s = k.view, p = s.players[k.player];
  if (!p.technologies.includes("strategy") || !p.metPlayers.length ||
    (s.options.mode === "score" && s.round >= s.options.maxRounds)) return;
  if (p.metPlayers.some(id => !s.players[id].eliminated &&
    (s.players[id].peaceOffers.includes(p.id) || roundsSince(s, p.relations?.[id]?.offeredOn) < 3))) return;
  const reports = assessRelations(s, p.id);
  let best: Action | undefined, bestScore = 58;
  for (const [id, opinion] of reports) {
    if (p.peaceWith.includes(id) || p.peaceOffers.includes(id)) continue;
    const score = peaceInterest(k, id, opinion, false);
    const action = { type: "PEACE", targetPlayer: id } as const;
    if (score > bestScore && canApplyAction(s, action)) {
      best = action;
      bestScore = score;
    }
  }
  return best;
}

export function reconsiderPeace(k: Knowledge): Action | undefined {
  const s = k.view, p = s.players[k.player];
  const allies = p.peaceWith.filter(id => !s.players[id].eliminated);
  if (!allies.length) return;
  const deadlock = onlyTreatyPartners(s, p);
  const stationed = (id: number) => k.own.filter(u => s.tiles[u.y * s.options.size + u.x].owner === id);
  const candidates = allies.filter(id => {
    const memory = p.relations?.[id];
    if (roundsSince(s, memory?.signedOn) < 5) return false;
    if (deadlock) return true;
    // A hostile realignment may prompt a break, but never abandon an army
    // inside a partner's territory just to change sides.
    const value = relationValue(p, id);
    const dispute = allyConflict(s, p.id, id);
    return (value < 35 || (value < 60 && dispute === "capture") || (value < 70 && dispute === "annexation")) &&
      !stationed(id).length;
  }).sort((a,b) => stationed(a).length - stationed(b).length || relationValue(p, a) - relationValue(p, b) || a - b);
  if (!candidates.length) return;
  const id = candidates[0], abroad = stationed(id);
  // In a conquest endgame, bring the army home before ending the truce.
  // Re-evaluate after each legal move so the same exit cannot be used twice.
  const withdraw = withdrawal(k, id, abroad);
  if (withdraw) return withdraw;
  // Wait for a moving column, but do not stall forever for a trapped unit.
  if (abroad.some(u => u.moved)) return;
  return { type: "BREAK_PEACE", targetPlayer: id };
}

function withdrawal(k: Knowledge, id: number, units: Unit[]): Action | undefined {
  const s = k.view;
  for (const u of units) {
    const moves = getReachableTiles(s, u.id).filter(to => !k.occupants.has(to));
    if (!moves.length) continue;
    const exit = moves.find(to => s.tiles[to].owner !== id);
    if (exit !== undefined) return { type: "MOVE", unitId: u.id, to: exit };
    const route = navigationField(s,k,u,undefined,id);
    const here = route.get(u.y * s.options.size + u.x) ?? Infinity;
    const next = moves.filter(to => (route.get(to) ?? Infinity) < here).sort((a,b) => route.get(a)! - route.get(b)!);
    if (next.length) return { type: "MOVE", unitId: u.id, to: next[0] };
    // Under a closed border the engine itself limits movement to a
    // retreat. A partial survey may omit the final exit from our field.
    if (!grantsPassage(s, id, k.player)) return { type: "MOVE", unitId: u.id, to: moves[0] };
  }
}

export function leaveClosedBorders(k: Knowledge): Action | undefined {
  const s = k.view, p = s.players[k.player];
  for (const id of p.peaceWith) {
    if (grantsPassage(s, id, p.id)) continue;
    const abroad = k.own.filter(u => s.tiles[u.y * s.options.size + u.x].owner === id);
    const exit = withdrawal(k, id, abroad);
    if (exit) return exit;
  }
}

/** An open border is normal between partners. Disagreeing over sight or
 * receiving a closure from the other side is not a reason to retaliate. */
export function passageOrders(k: Knowledge): Action[] {
  const s = k.view, p = s.players[k.player], orders: Action[] = [];
  if (!p.isAI || !p.peaceWith.length) return orders;
  const allies = p.peaceWith.filter(id => !s.players[id].eliminated);
  const age = (id: number) => roundsSince(s, p.relations?.[id]?.signedOn);
  const stationed = (id: number) => k.own.filter(u => s.tiles[u.y * s.options.size + u.x].owner === id).length;
  const rival = onlyTreatyPartners(s, p) ? allies.filter(id => age(id) >= 4)
    .sort((a,b) => stationed(a) - stationed(b) || relationValue(p,a) - relationValue(p,b) || a-b)[0] : undefined;
  for (const id of allies) {
    const open = grantsPassage(s, p.id, id), trust = relationValue(p, id);
    const dispute = allyConflict(s, p.id, id);
    const breach = dispute === "annexation" || (dispute === "capture" && trust < 65);
    const enabled = id !== rival && !breach && (age(id) < 2 || trust >= (open ? 40 : 52));
    if (enabled === open) continue;
    const action = { type: "SET_PASSAGE", targetPlayer: id, enabled } as const;
    if (canApplyAction(s, action)) orders.push(action);
  }
  return orders;
}

/** Only grant our own sight. The partner can independently keep theirs private. */
export function visionSharingOrders(k: Knowledge): Action[] {
  const s = k.view, p = s.players[k.player];
  if (!p.isAI || !p.peaceWith.length) return [];
  const deadlock = onlyTreatyPartners(s, p);
  const orders: Action[] = [];
  for (const id of p.peaceWith) {
    const q = s.players[id];
    if (q.eliminated) continue;
    const active = sharesVisionWith(s, p.id, id);
    const trust = relationValue(p, id);
    const commonEnemy = p.metPlayers.some(other =>
      other !== id && !s.players[other].eliminated &&
      !p.peaceWith.includes(other) && !q.peaceWith.includes(other) &&
      quietRounds(s, p.id, other) <= 3 && quietRounds(s, id, other) <= 3);
    const dispute = allyConflict(s, p.id, id);
    const cooperative = commonEnemy || sharesVisionWith(s, id, p.id);
    // A small buffer avoids alternating between grant and withdrawal at the threshold.
    const enabled = !deadlock && (!dispute || dispute === "defending") &&
      trust >= (cooperative ? 60 : 70) - (active ? 5 : 0);
    if (enabled === active) continue;
    const action = { type: "SET_VISION_SHARING", targetPlayer: id, enabled } as const;
    if (canApplyAction(s, action)) {
      if (enabled) orders.push(action);
      else orders.unshift(action);
    }
  }
  return orders;
}

/** Value a prospective embassy even before the technology is unlocked.
 * Its income is shared: financing the enemy on our front is rarely useful. */
export function embassyPartners(k: Knowledge) {
  const s = k.view, p = s.players[k.player];
  const remaining = s.options.mode === "score" ? s.options.maxRounds - s.round : 20;
  if (remaining < 2 || !p.metPlayers.length || !k.own.length) return [];
  const duel = s.options.mode === "conquest" && s.players.filter(q => !q.eliminated).length === 2;
  if (onlyTreatyPartners(s, p)) return [];
  return p.metPlayers.flatMap(id => {
    const q = s.players[id], ally = p.peaceWith.includes(id);
    const value = relationValue(p, id), incoming = q.embassies.includes(p.id);
    if (q.eliminated || p.embassies.includes(id) || underSiege(k, id) ||
      (!ally && (duel || remaining < 4 || value < 47 || quietRounds(s, p.id, id) < 4 ||
        k.enemies.some(e => e.owner === id && k.ownCities.some(c => distance(e,c) <= 2))))) return [];
    if (roundsSince(s, p.relations?.[id]?.brokeOn) < 6 || roundsSince(s, q.relations?.[p.id]?.brokeOn) < 6)
      return [];
    const dispute = allyConflict(s, p.id, id);
    if (dispute === "annexation" || dispute === "capture" || dispute === "attack") return [];
    if (p.technologies.includes("diplomacy") &&
      k.cities.some(c => c.capitalOf === id && c.owner !== id)) return [];
    const score = priorities.envoy + (ally ? 79 : 40) + (value - 50) * .6 + (incoming ? 9 : 0) +
      (q.peaceOffers.includes(p.id) ? 9 : 0);
    return [{ id, score, income: ally ? 4 : 2 }];
  }).sort((a,b) => b.score - a.score || a.id - b.id);
}
