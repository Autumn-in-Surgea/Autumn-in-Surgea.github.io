import { UNITS } from "../data/config";
import { distance } from "../map/generate";
import { combatDamage, getMovement, getReachableTiles, getTerrainDefense } from "../rules/engine";
import { travelsByWater } from "../rules/movement";
import {
  allyConflict, grantsPassage, hostilitiesBlocked, isTruce, onlyTreatyPartners,
  quietRounds, relationValue, roundsSince, sharesVisionWith,
} from "../rules/relations";
import { sightByPlayer } from "../rules/sight";
import type { City, Position, Unit } from "../types";
import { approaching, type Knowledge } from "./knowledge";

/** Only the actor that broke this particular treaty gets the initiative. */
export function isFirstStrike(k: Knowledge, opponent: number | null): boolean {
  const s = k.view, p = s.players[k.player];
  return opponent !== null && opponent !== p.id && !s.players[opponent].eliminated &&
    roundsSince(s, p.relations?.[opponent]?.brokeOn) === 1 && !hostilitiesBlocked(s, p.id, opponent);
}

/** Project our first combat turn without treaty passage. The other side can
 * reinforce during the truce. Count only visible troops and surveyed routes. */
function strikeValue(k: Knowledge, id: number) {
  const s = k.view, n = s.options.size;
  const index = (u: Position) => u.y * n + u.x;
  const mobile = k.own.filter(u => !u.upkeep && !u.navalTraining && u.hp >= u.maxHp / 2 &&
    !s.tiles[index(u)].cityId && s.tiles[index(u)].owner !== id && !UNITS[u.type].skills.includes("infiltrate"));
  const worth = (city: City) => 10 + Math.min(city.level, 8) + (city.capitalOf === id ? 5 : 0);
  const targets = k.cities.filter(c => c.owner === id && k.visible.has(index(c)) &&
    mobile.some(u => distance(u, c) <= getMovement(s, u) * 2 + 1)).sort((a, b) => worth(b) - worth(a));
  if (!targets.length) return 0;
  const next = {
    ...s, round: s.round + 1,
    players: s.players.map(p => p.id === k.player || p.id === id
      ? { ...p, peaceWith: p.peaceWith.filter(other => other !== k.player && other !== id) } : p),
    units: s.units.filter(u => u.owner !== k.player || s.tiles[index(u)].owner !== id)
      .map(u => ({ ...u, moved: false, attacked: false, escapeUsed: false })),
  };
  // A partner's scouts and roads may be the only reason we see a target.
  // Require current intelligence as well as a sight line after the break.
  const sight = new Set(sightByPlayer(next)[k.player]);
  const reserves = next.units.filter(u => u.owner === id && !u.upkeep && !u.navalTraining);
  const value = (unit: Unit) => UNITS[unit.carried?.type ?? unit.type].defense * unit.hp;
  const reinforcement = { ...next, currentPlayer: id };
  const moves = new Map<string, number[]>();
  const canArrive = (u: Unit, to: number) => {
    if (distance(u, s.tiles[to]) > getMovement(s, u) * 2) return false;
    if (!moves.has(u.id)) moves.set(u.id, getReachableTiles(u.owner === id ? reinforcement : next, u.id));
    return moves.get(u.id)!.includes(to);
  };
  for (const city of targets.slice(0, 6)) {
    const to = index(city), occupant = k.occupants.get(to);
    if (!sight.has(to) || (occupant && occupant.owner !== id)) continue;
    const guard = occupant ?? reserves.filter(u => canArrive(u, to)).sort((a, b) => value(b) - value(a))[0];
    if (!guard) {
      if (mobile.some(u => canArrive(u, to))) return worth(city);
      continue;
    }
    // With a defender, we need a melee finisher and up to two supporting
    // shots. A ship that lands or a stationary gun that moves loses its shot.
    const defender = { ...guard, type: guard.carried?.type ?? guard.type, x: city.x, y: city.y };
    const battle = { ...next, units: next.units.map(u => u.id === guard.id ? defender : u) };
    const defense = getTerrainDefense(battle, defender);
    const shots = mobile.flatMap(u => {
      const d = UNITS[u.type], gap = distance(u, city);
      if (!d.attack || gap > d.range + 2 * getMovement(s, u)) return [];
      const water = d.skills.includes("water");
      const origins = gap <= d.range ? [index(u)] : !d.skills.includes("dash") ? [] :
        getReachableTiles(battle, u.id).filter(at => !k.occupants.has(at) &&
          travelsByWater(u, s.tiles[at]) === water && distance(s.tiles[at], city) <= d.range);
      if (!origins.length) return [];
      return [{ origins, melee: !water && d.range === 1, damage: combatDamage(u, defender, defense).damage }];
    }).sort((a, b) => b.damage - a.damage);
    const finisher = shots.find(shot => shot.melee);
    if (!finisher) continue;
    const used = new Set([finisher.origins[0]]);
    let damage = finisher.damage;
    for (const shot of shots) {
      if (used.size === 3) break;
      if (shot === finisher) continue;
      const origin = shot.origins.find(at => !used.has(at));
      if (origin === undefined) continue;
      used.add(origin);
      damage += shot.damage;
    }
    if (damage >= defender.hp) return worth(city);
  }
  return 0;
}

/** A low opinion alone is not a war aim. Keep a useful counterweight, or
 * choose an attainable city. A conquest with no rivals must eventually resume. */
export function treatyTarget(k: Knowledge, minimumAge = 5) {
  const s = k.view, p = s.players[k.player];
  if (!p.peaceWith.length || (s.options.mode === "score" && s.options.maxRounds - s.round < 2)) return;
  const deadlock = onlyTreatyPartners(s, p);
  const rivals = p.metPlayers.filter(id => !s.players[id].eliminated && !p.peaceWith.includes(id));
  // A second break would exhaust the army on its first combat turn.
  if (k.own.some(u => u.capturedTurn !== null) ||
    rivals.some(id => isTruce(s, p.id, id) || isFirstStrike(k, id) || quietRounds(s, p.id, id) <= 3) ||
    k.enemies.some(e => k.ownCities.some(c => approaching(k, e, c)))) return;
  const strength = s.players.map(() => 0);
  for (const c of k.cities) if (c.owner !== null) strength[c.owner] += c.level + 1;
  const candidates = p.peaceWith.flatMap(id => {
    const q = s.players[id], age = roundsSince(s, p.relations?.[id]?.signedOn);
    if (q.eliminated || age < minimumAge) return [];
    const abroad = k.own.filter(u => s.tiles[u.y * s.options.size + u.x].owner === id);
    const trust = relationValue(p, id), dispute = allyConflict(s, p.id, id);
    const defendAlly = (dispute === "capture" && trust < 60) || (dispute === "annexation" && trust < 70);
    if (!deadlock) {
      if (abroad.length) return [];
      // An increasingly dominant third power gives both partners a reason to
      // hold their line. The partner's displayed attitude and grants are public.
      const commonThreat = rivals.some(other => !q.peaceWith.includes(other) &&
        strength[other] >= 10 && strength[other] > 1.4 * Math.max(strength[id], strength[p.id]));
      if (commonThreat) return [];
      const cooperative = relationValue(q, p.id) >= 60 && grantsPassage(s, id, p.id) &&
        (sharesVisionWith(s, id, p.id) || q.embassies.includes(p.id));
      const closed = !grantsPassage(s, id, p.id) && relationValue(q, p.id) < 40;
      if (!defendAlly && (cooperative || trust >= (closed ? 60 : 35))) return [];
    }
    const exposed = k.ownCities.some(c => !k.occupants.has(c.y * s.options.size + c.x) &&
      s.units.some(u => u.owner === id && approaching(k, u, c)));
    if (exposed && (!deadlock || age < 8)) return [];
    const strike = strikeValue(k, id);
    if (!strike && !deadlock && !defendAlly) return [];
    return [{ id, abroad, score: strike + (defendAlly ? 6 : 0) - (exposed ? 24 : 0) - trust / 10 }];
  });
  return candidates.sort((a, b) => a.abroad.length - b.abroad.length || b.score - a.score || a.id - b.id)[0];
}
