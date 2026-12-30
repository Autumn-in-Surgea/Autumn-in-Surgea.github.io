import { UNITS } from "../data/config";
import { distance } from "../map/generate";
import {
  getCityCapacity, getCityUnitCount, getMovement, getReachableTiles, hasMovementAllowance,
} from "../rules/engine";
import type { City, Unit } from "../types";
import { approaching, expanding, incomingDamage, type Knowledge, type ThreatMap } from "./knowledge";
import { isFirstStrike } from "./treatyStrategy";

export function reserveForDelivery(k: Knowledge, threats: ThreatMap, city: City): boolean {
  const s = k.view;
  if (!city.training || city.training.readyRound > s.round + 1 ||
    getCityUnitCount(s, city) >= getCityCapacity(city)) return false;
  // A training order cannot intercept an enemy before our next turn.
  return !threats.canOccupy.has(city.y * s.options.size + city.x);
}

export function exposedCities(k: Knowledge, threats: ThreatMap) {
  if (!threats.posts.size) return [];
  const n = k.view.options.size;
  const priority = { immediate: 3, approach: 2, border: 1 };
  const rank = (c: City) => priority[threats.posts.get(c.y * n + c.x)!];
  return k.ownCities.filter(c => {
    const id = c.y * n + c.x;
    return threats.posts.has(id) && !k.occupants.has(id) && !reserveForDelivery(k, threats, c);
  }).sort((a, b) => rank(b) - rank(a) ||
    Number(b.capitalOf === k.player) - Number(a.capitalOf === k.player) ||
    (threats.cityPressure.get(b.id) ?? 0) - (threats.cityPressure.get(a.id) ?? 0) || b.level - a.level);
}

function available(k: Knowledge, threats: ThreatMap, unit: Unit, city: City) {
  if (!hasMovementAllowance(unit)) return false;
  const s = k.view, n = s.options.size;
  const origin = s.tiles[unit.y * n + unit.x];
  // Never pull the sole guard out of another post or abandon a pending capture.
  if (origin.cityId && (origin.owner !== k.player || threats.posts.has(origin.id))) return false;
  // A quiet border can recruit locally instead of recalling the assault force.
  if (threats.posts.get(city.y * n + city.x) === "border" && k.cities.some(target =>
    isFirstStrike(k, target.owner) && k.visible.has(target.y * n + target.x) &&
    distance(unit, target) <= getMovement(s, unit) * 2 + UNITS[unit.type].range)) return false;
  return true;
}

/** Check the actual route before choosing a guard. A rider on a road can
 * arrive ahead of closer infantry. On landing the passenger defends the city. */
export function reliefUnit(k: Knowledge, threats: ThreatMap, city: City) {
  const s = k.view, to = city.y * s.options.size + city.x;
  const urgent = threats.canOccupy.has(to);
  let best: { unit: Unit; canHold: boolean } | undefined, bestScore = -Infinity;
  for (const u of k.own) {
    const steps = distance(u, city);
    if (steps > getMovement(s, u) * 2 || !available(k, threats, u, city)) continue;
    const type = u.carried?.type ?? u.type;
    const def = UNITS[type];
    if (def.skills.includes("infiltrate") || (!urgent && (!def.defense || u.heroId || u.carried))) continue;
    if (!getReachableTiles(s, u.id).includes(to)) continue;
    const remaining = u.hp - incomingDamage(s, k, threats, { ...u, type }, to);
    const canHold = remaining > 0 && def.defense > 0;
    const score = remaining + def.defense * 3 + (def.skills.includes("fortify") ? 5 : 0) - steps;
    if (!best || (canHold !== best.canHold ? canHold : score > bestScore)) {
      best = { unit: u, canHold };
      bestScore = score;
    }
  }
  return best;
}

/** A melee kill includes a compulsory advance. Consider the other column
 * approaching the city even when it cannot reach the centre this turn. */
export function exposesCity(k: Knowledge, threats: ThreatMap, origin: number, target: Unit) {
  if (threats.canOccupy.get(origin)?.some(id => id !== target.id)) return true;
  return k.view.options.difficulty !== "easy" && threats.posts.has(origin) &&
    k.enemies.some(e => e.id !== target.id && approaching(k, e, k.view.tiles[origin]));
}

export function defensiveOrders(k: Knowledge, threats: ThreatMap): Map<string, City> {
  const orders = new Map<string, City>(), s = k.view;
  const scouting = expanding(s, k);
  const endangered = k.ownCities.filter(c => {
    const id = c.y * s.options.size + c.x;
    if (reserveForDelivery(k, threats, c)) return false;
    return threats.posts.has(id) || (s.options.difficulty !== "easy" && threats.cityPressure.has(c.id) &&
      (!scouting || threats.byTile.has(id)));
  }).sort((a, b) => (threats.cityPressure.get(b.id) ?? 0) - (threats.cityPressure.get(a.id) ?? 0));
  // Reserve every occupied centre before allocating any supporting troops.
  for (const city of endangered) {
    const guard = k.occupants.get(city.y * s.options.size + city.x);
    if (guard?.owner === k.player) orders.set(guard.id, city);
  }
  if (s.options.difficulty === "easy") return orders;
  for (const city of endangered) {
    const id = city.y * s.options.size + city.x;
    const posted = k.occupants.get(id)?.owner === k.player;
    const count = ((threats.cityPressure.get(city.id) ?? 0) >= 10 ? 2 : 1) - Number(posted);
    if (!count) continue;
    const radius = threats.posts.get(id) === "border" ? 3 : 7;
    const candidates = k.own.filter(u => !orders.has(u.id) && distance(u, city) <= radius &&
      !UNITS[u.type].skills.includes("water") && UNITS[u.type].defense >= 1 && available(k, threats, u, city));
    const cost = (u: Unit) => distance(u, city) * 4 - UNITS[u.type].defense - u.hp / 10;
    candidates.sort((a, b) => cost(a) - cost(b));
    for (const u of candidates.slice(0, count)) orders.set(u.id, city);
  }
  return orders;
}
