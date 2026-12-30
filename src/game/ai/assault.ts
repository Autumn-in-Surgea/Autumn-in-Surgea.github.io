import { UNITS } from "../data/config";
import { distance, isWater } from "../map/generate";
import { getMovement, getReachableTiles, getUnitSightTiles, movementCost, previewCombat } from "../rules/engine";
import { sharesVisionWith } from "../rules/relations";
import type { City, GameState, Unit } from "../types";
import { exposesCity } from "./defense";
import { isFirstStrike } from "./treatyStrategy";
import { incomingDamage, nearPartner, simulationState, type Knowledge, type ThreatMap } from "./knowledge";

interface Shot {
  attacker: Unit;
  from: number;
  move: boolean;
  exposure: number;
}

export interface Assault {
  target: string;
  shots: Shot[];
  value: number;
}

/** Search short exchanges before issuing individual orders. In particular a
 * melee unit that could not safely open the fight may be the ideal finisher.
 * Occupancy, damage and the cost of moving all depend on order. */
export function bestAssault(
  k: Knowledge, threats: ThreatMap, guards: Map<string, City>, commands: number,
): Assault | undefined {
  if (commands < 2 || k.enemies.length === 0 || k.own.length < 2) return;
  const s = k.view, n = s.options.size;
  const index = (u: Unit) => u.y * n + u.x;
  const guardsTown = (u: Unit) => threats.canOccupy.has(index(u)) ||
    (guards.has(u.id) && distance(guards.get(u.id)!, u) === 0);
  const attackers = k.own.filter(u => {
    const def = UNITS[u.type], tile = s.tiles[index(u)];
    return !u.upkeep && !u.navalTraining && !u.attacked && def.attack > 0 &&
      !def.skills.includes("infiltrate") && (!u.moved || def.skills.includes("dash")) &&
      !tile.ruin && !(tile.cityId && tile.owner !== u.owner);
  });
  if (attackers.length < 2) return;
  const targets = k.enemies.flatMap(target => {
    if (k.restrained.has(target.owner)) return [];
    const def = UNITS[target.type];
    const adjacent = attackers.filter(u => {
      const a = UNITS[u.type];
      const steps = !u.moved && a.skills.includes("dash") && !guardsTown(u) ? a.movement * 2 : 0;
      return distance(u, target) <= a.range + steps;
    });
    if (adjacent.length < 2) return [];
    const tile = s.tiles[index(target)];
    const rescue = tile.cityId && tile.owner === k.player;
    const city = !!tile.cityId && tile.owner === target.owner;
    const urgent = k.ownCities.some(c => distance(c, target) <= 2);
    const value = (rescue ? 140 : city ? 36 + (isFirstStrike(k, target.owner) ? 32 : 0) : urgent ? 17 : 0) + def.cost * 2 +
      def.attack * 4 + def.range * 2 + (def.skills.includes("convert") ? 14 : 0) + 14;
    return [{ target, adjacent, value, city }];
  }).sort((a,b) => b.value - a.value);

  if (!targets.length) return;
  const projected = k.known.size === s.tiles.length ? s : simulationState(s, k);
  const observers = s.units.filter(u => u.owner === k.player || sharesVisionWith(s, u.owner, k.player));
  const coverage = new Map<Unit, number[]>();
  const spots = (observer: Unit, target: Unit) => {
    if (distance(observer, target) > getMovement(s, observer) * 2) return false;
    if (!coverage.has(observer)) coverage.set(observer, getUnitSightTiles(projected, observer));
    return coverage.get(observer)!.includes(index(target));
  };
  let best: Assault | undefined;
  const moves = new Map<string, number[]>();
  for (const { target, adjacent, value, city } of targets.slice(0, 6)) {
    // A temporary sighting can be lost when the first order refreshes sight.
    // Prefer a first shooter who can also spot for the rest of the volley.
    const spotted = observers.some(u => spots(u, target)) ||
      k.cities.some(c => distance(c, target) <= 1 && (c.owner === k.player ||
        (c.owner !== null && c.capitalOf === c.owner && s.players[k.player].embassies.includes(c.owner))));
    const options: Shot[] = [];
    const collateral = nearPartner(k, target);
    for (const u of adjacent) {
      const def = UNITS[u.type], start = index(u);
      if (collateral && (def.skills.includes("splash") || u.type === "juggernaut")) continue;
      const places = [start];
      if (def.skills.includes("dash") && !u.moved && !guardsTown(u)) {
        if (!moves.has(u.id)) moves.set(u.id, getReachableTiles(s, u.id).filter(id =>
          !k.occupants.has(id) && isWater(s.tiles[start]) === isWater(s.tiles[id])));
        places.push(...moves.get(u.id)!);
      }
      const candidates: Shot[] = [];
      for (const id of places) {
        const t = s.tiles[id];
        if (distance(t,target) > def.range) continue;
        if (id !== start && t.cityId && t.owner !== null && k.restrained.has(t.owner)) continue;
        const attacker = id === start ? u : { ...u, x: t.x, y: t.y, moved: true };
        const exposure = incomingDamage(s, k, threats, u, id);
        candidates.push({ attacker, from: id, move: id !== start, exposure });
      }
      // Prefer attacks without retaliation. Keep one alternate square in
      // case the preferred one is already used by an earlier participant.
      const cost = (shot: Shot) => shot.exposure + Number(shot.move) +
        (distance(shot.attacker, target) <= UNITS[target.type].range ? 7 : 0);
      candidates.sort((a,b) => cost(a) - cost(b) || a.from - b.from);
      options.push(...candidates.slice(0,2));
    }
    if (new Set(options.map(o => o.attacker.id)).size < 2) continue;
    const power = ({ attacker: a }: Shot) => UNITS[a.type].attack * a.hp / a.maxHp + UNITS[a.type].range * .5;
    options.sort((a,b) => power(b) - power(a));
    // At most 8 origins and 3 strikes per target. Only project the units
    // involved in this duel, never clone a 64x64 game for each permutation.
    const branches = options.slice(0,8);
    const defeated = { ...target, hp: 0 };
    const attack = (victim: Unit, order: Shot[], left: number, expense: number) => {
      for (const shot of branches) {
        const a = shot.attacker, def = UNITS[a.type];
        const available = left - (shot.move ? 2 : 1);
        if (available < 0 || order.some(r => r.from === shot.from || r.attacker.id === a.id)) continue;
        const preview: GameState = { ...s, units: [a, victim] };
        const { damage, retaliation } = previewCombat(preview, a.id, victim.id);
        if (!damage) continue;
        const kill = damage >= victim.hp;
        if (!kill && !order.length && !spotted && !spots(a, victim)) continue;
        const advances = kill && def.range === 1 &&
          Number.isFinite(movementCost(s,a,s.tiles[shot.from],s.tiles[index(target)]));
        // Every accepted sequence finishes the target. Check the survivors
        // against the rest of the enemy line, including forced advances.
        const exposed = { ...a, hp: a.hp - retaliation };
        const risk = incomingDamage(s, k, threats, exposed, advances ? index(target) : shot.from, defeated);
        if (guardsTown(a) && (
          (advances && exposesCity(k, threats, shot.from, target)) ||
          (!kill && (risk >= exposed.hp || retaliation > damage))
        )) continue;
        const loss = retaliation >= a.hp ? 16 + 3 * def.cost :
          (risk + retaliation >= a.hp && !def.skills.includes("escape") ? 8 + def.cost : 0);
        const cost = expense + 3 + retaliation * 2 + Number(shot.move) +
          loss + Math.min(a.hp, risk) * .28 + (advances && guardsTown(a) ? 18 : 0);
        if (kill) {
          // Compare a single decisive shot with the combinations as well.
          const score = value - cost + (advances && city ? 24 : 0) +
            (def.skills.includes("persist") ? 8 : 0);
          if (score > 0 && (!best || score > best.value))
            best = { target: target.id, shots: [...order,shot], value: score };
        } else if (available && order.length < 2 && cost < value) {
          attack({ ...victim, hp: victim.hp - damage }, [...order,shot], available, cost);
        }
      }
    };
    attack(target, [], commands, 0);
  }
  return best;
}
