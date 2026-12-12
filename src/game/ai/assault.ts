import { UNITS } from "../data/config";
import { distance, isWater } from "../map/generate";
import { getReachableTiles, movementCost, previewCombat } from "../rules/engine";
import type { City, GameState, Unit } from "../types";
import { incomingDamage, type Knowledge, type ThreatMap } from "./knowledge";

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
  const guardsTown = (u: Unit) => guards.has(u.id) && distance(guards.get(u.id)!, u) === 0;
  const attackers = k.own.filter(u => {
    const def = UNITS[u.type], tile = s.tiles[index(u)];
    return !u.upkeep && !u.navalTraining && !u.attacked && def.attack > 0 &&
      !def.skills.includes("infiltrate") && (!u.moved || def.skills.includes("dash")) &&
      !tile.ruin && !(tile.cityId && tile.owner !== u.owner);
  });
  if (attackers.length < 2) return;
  const targets = k.enemies.flatMap(target => {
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
    const value = (rescue ? 140 : city ? 36 : urgent ? 17 : 0) + def.cost * 2 +
      def.attack * 4 + def.range * 2 + (def.skills.includes("convert") ? 14 : 0) + 14;
    return [{ target, adjacent, value, city }];
  }).sort((a,b) => b.value - a.value);

  let best: Assault | undefined;
  const moves = new Map<string, number[]>();
  for (const { target, adjacent, value, city } of targets.slice(0, 6)) {
    const options: Shot[] = [];
    for (const u of adjacent) {
      const def = UNITS[u.type], start = index(u);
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
    const afterKill = without(k, target.id);
    const attack = (victim: Unit, order: Shot[], left: number, expense: number) => {
      for (const shot of branches) {
        const a = shot.attacker, def = UNITS[a.type];
        const available = left - (shot.move ? 2 : 1);
        if (available < 0 || order.some(r => r.from === shot.from || r.attacker.id === a.id)) continue;
        const preview: GameState = { ...s, units: [a, victim] };
        const { damage, retaliation } = previewCombat(preview, a.id, victim.id);
        if (!damage) continue;
        const kill = damage >= victim.hp;
        const advances = kill && def.range === 1 &&
          Number.isFinite(movementCost(s,a,s.tiles[shot.from],s.tiles[index(target)]));
        const risk = kill
          ? incomingDamage(s, afterKill, threats, a, advances ? index(target) : shot.from)
          : shot.exposure;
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

function without(k: Knowledge, id: string) {
  const units = new Map(k.units);
  units.delete(id);
  return { ...k, units };
}
