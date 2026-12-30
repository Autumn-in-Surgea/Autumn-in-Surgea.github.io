import { UNITS } from "../data/config";
import { distance, isWater, neighbors } from "../map/generate";
import { getVisibleResource, movementCost } from "../rules/engine";
import { grantsPassage } from "../rules/relations";
import { roadTile } from "../rules/movement";
import { cityBaseTax } from "../rules/cityEconomy";
import type { City, GameState, Tile, Unit } from "../types";
import { expanding, frontierTiles, observableTownIncome, type Knowledge, type ThreatMap } from "./knowledge";
import { AI_PROFILES } from "./profiles";

/** A binary heap keeps map-wide navigation O(V log V), including 64² boards. */
class MinHeap {
  entries: [number, number][] = [];
  push(id: number, cost: number) {
    const a = this.entries, entry: [number, number] = [id, cost];
    a.push(entry); let i = a.length - 1;
    while (i) { const p = (i - 1) >> 1; if (a[p][1] <= cost) break; a[i] = a[p]; i = p; }
    a[i] = entry;
  }
  pop(): [number, number] | undefined {
    const a = this.entries, top = a[0], last = a.pop();
    if (!a.length || !last) return top;
    let i = 0;
    while (i * 2 + 1 < a.length) {
      let child = i * 2 + 1;
      if (child + 1 < a.length && a[child + 1][1] < a[child][1]) child++;
      if (a[child][1] >= last[1]) break;
      a[i] = a[child]; i = child;
    }
    a[i] = last; return top;
  }
}

export function defensiveOrders(s: GameState, k: Knowledge, threats: ThreatMap): Map<string, City> {
  const orders = new Map<string, City>();
  if (s.options.difficulty === "easy") return orders;
  const scouting = expanding(s, k);
  const urgency = (city: City) => (threats.cityPressure.get(city.id) ?? 0) + (city.capitalOf === k.player ? 5 : 0);
  const endangered = k.ownCities.filter(c => {
    const id = c.y * s.options.size + c.x;
    return threats.canOccupy.has(id) || (threats.cityPressure.has(c.id) &&
      (!scouting || threats.byTile.has(id) || k.enemies.some(e => distance(c, e) <= 2)));
  }).sort((a, b) => urgency(b) - urgency(a));
  for (const city of endangered) {
    // A unit cannot be delivered through a garrison. Keep the centre free
    // unless a visible opponent could step in before the reinforcement.
    if (reserveForDelivery(s,k,city)) continue;
    const candidates = k.own.filter((u) => !u.upkeep && !orders.has(u.id) && !UNITS[u.type].skills.includes("water") &&
      UNITS[u.type].defense >= 1 && !UNITS[u.type].skills.includes("infiltrate") &&
      // A unit already besieging an enemy settlement must keep its capture.
      !k.cities.some((c) => c.owner !== k.player && distance(c, u) === 0) && distance(u, city) <= 7)
      .sort((a, b) =>
        (distance(a, city) * 4 - UNITS[a.type].defense - a.hp / 10) -
        (distance(b, city) * 4 - UNITS[b.type].defense - b.hp / 10));
    const count = (threats.cityPressure.get(city.id) ?? 0) >= 10 ? 2 : 1;
    for (const u of candidates.slice(0, count)) orders.set(u.id, city);
  }
  return orders;
}

export function reserveForDelivery(s: GameState, k: Knowledge, city: City): boolean {
  if (!city.training || city.training.readyRound > s.round + 1) return false;
  return !k.enemies.some(e => {
    if (e.upkeep === "suspended" || UNITS[e.type].skills.includes("infiltrate") ||
        UNITS[e.type].skills.includes("navalOnly")) return false;
    const from = s.tiles[e.y * s.options.size + e.x];
    const speed = UNITS[e.type].movement;
    return distance(e, city) <= (from.road || from.cityId || from.building === "bridge" ? speed * 2 : speed);
  });
}

/** Navigation includes a future embark/disembark leg. Ground soldiers can
 * therefore deliberately reach a port when their objective is overseas. */
function routeCost(s: GameState, k: Knowledge, u: Unit, from: Tile, to: Tile): number {
  if (UNITS[u.type].skills.includes("navalOnly"))
    return isWater(from) ? movementCost(k.view, u, from, to, k.occupants) / UNITS[u.type].movement : Infinity;
  const tech = s.players[k.player].technologies;
  const naval = UNITS[u.type].skills.includes("water");
  const afloatFrom = isWater(from) && from.building !== "bridge";
  const afloatTo = isWater(to) && to.building !== "bridge";
  if (!naval && (afloatFrom || afloatTo) && !tech.includes("fishing")) return Infinity;
  if (afloatTo && to.terrain === "deep" && !tech.includes("sailing")) return Infinity;
  if (!afloatFrom && afloatTo) {
    if (to.building !== "port" || (to.owner !== k.player &&
      (to.owner === null || !grantsPassage(s, to.owner, k.player)))) return Infinity;
    return 1;
  }
  if (afloatFrom && afloatTo) return 1 / (naval ? UNITS[u.type].movement : 2);
  if (afloatFrom && !afloatTo) {
    if (naval && !u.carried) return Infinity;
    if (to.terrain === "mountain" && !tech.includes("climbing")) return Infinity;
    return 1;
  }
  const ground = naval ? { ...u, type: u.carried?.type ?? "warrior" as const } : u;
  return movementCost(k.view, ground, from, to, k.occupants) / UNITS[ground.type].movement;
}

const villageIncome = cityBaseTax(1);

/** Surveyed city levels and buildings stay on the map after the army leaves. */
export function captureIncome(s: GameState, k: Knowledge, city: City): number {
  const id = city.y * s.options.size + city.x;
  if (!k.known.has(id)) return villageIncome;
  let income = cityBaseTax(city.level) + city.incomeBonus;
  for (const id of city.territory) {
    if (!k.known.has(id)) continue;
    const tile = s.tiles[id];
    if (tile.building !== "town" || tile.owner !== city.owner) continue;
    income += observableTownIncome(s, k, tile);
  }
  return Math.max(villageIncome, income);
}

/** Compare targets against the income from claiming an ordinary village. */
export function extraCaptureIncome(s: GameState, k: Knowledge, city: City) {
  return captureIncome(s, k, city) - villageIncome;
}

export function navigationField(s: GameState, k: Knowledge, u: Unit, guard?: City, withdrawFrom?: number): Map<number, number> {
  const values = new Map<number, number>(), heap = new MinHeap();
  const navalOnly = UNITS[u.type].skills.includes("navalOnly");
  const goal = (id: number, cost: number) => {
    if (navalOnly && !isWater(s.tiles[id])) return;
    if (cost >= (values.get(id) ?? Infinity)) return;
    values.set(id, cost); heap.push(id, cost);
  };
  if (withdrawFrom !== undefined) {
    // A treaty break disbands our troops across this border. Route to
    // the nearest charted exit, even when it takes more than one turn.
    for (const id of k.known) if (s.tiles[id].owner === withdrawFrom)
      for (const tile of neighbors(s.tiles, s.options.size, s.tiles[id]))
        if (k.known.has(tile.id) && tile.owner !== withdrawFrom && !k.occupants.has(tile.id)) goal(tile.id, 0);
  } else if (guard) goal(guard.y * s.options.size + guard.x, 0);
  else {
    const scouting = expanding(s, k);
    // Dedicated warships can support a landing from offshore, but never
    // capture a city. Only aim at known waters in range of observed targets.
    if (navalOnly) {
      const range = UNITS[u.type].range, n = s.options.size;
      for (const enemy of k.enemies) {
        if (k.restrained.has(enemy.owner)) continue;
        for (let y = Math.max(0, enemy.y - range); y <= Math.min(n - 1, enemy.y + range); y++)
          for (let x = Math.max(0, enemy.x - range); x <= Math.min(n - 1, enemy.x + range); x++) {
            const id = y * n + x;
            if (k.known.has(id) && (!k.occupants.has(id) || k.occupants.get(id)?.id === u.id)) goal(id, 0);
          }
      }
    } else for (const c of k.cities) {
      if (c.owner === k.player || (c.owner !== null &&
        (s.players[k.player].peaceWith.includes(c.owner) || k.restrained.has(c.owner)))) continue;
      if (UNITS[u.type].skills.includes("infiltrate") && c.owner !== null) {
        for (const tile of neighbors(s.tiles, s.options.size, c))
          if (k.known.has(tile.id)) goal(tile.id, 1);
      } else {
        const id = c.y * s.options.size + c.x;
        const rival = c.owner !== null;
        let cost = rival ? 2 : 0;
        if (scouting && !rival && !k.occupants.has(id)) {
          // Let the nearer explorer finish the trip. A reserved village
          // remains a fallback if every other route ends at a barrier.
          const d = distance(c, u);
          const covered = d > 1 && k.own.some(other => other.id !== u.id && !other.upkeep &&
            other.capturedTurn === null && !UNITS[other.type].skills.includes("water") &&
            distance(other, c) < d && distance(other, c) <= 3);
          cost += covered ? 5 : -2;
        }
        if (s.options.difficulty !== "easy") {
          const planningTurns = AI_PROFILES[s.options.difficulty].economicHorizon;
          const horizon = s.options.mode === "score" ? Math.min(planningTurns, Math.max(1, s.options.maxRounds - s.round)) : planningTurns;
          const incomeValue = Math.min(5, extraCaptureIncome(s, k, c)) * horizon / planningTurns;
          const occupant = k.occupants.get(id);
          // Estimate the resistance from the current garrison, and avoid
          // directing a whole army to the city a friendly unit is securing.
          // A friendly scout will capture the village next turn. Do not send
          // the rest of the opening army there. A contested siege needs help.
          if (occupant?.owner === k.player && !k.enemies.some(e => distance(e, c) <= 3)) continue;
          const contest = occupant?.owner === k.player ? 1 : occupant ? Math.min(2, UNITS[occupant.type].defense) : 0;
          cost += contest - incomeValue;
          if (rival && c.capitalOf === c.owner) cost -= 1.5;
          if (rival && scouting && occupant && occupant.owner !== k.player) cost += 3;
        }
        goal(id, cost);
      }
    }
    // Keeping frontier goals even after seeing an unreachable city prevents
    // an isolated island or mountain barrier from stopping exploration.
    const exploring = s.options.difficulty !== "easy";
    for (const id of frontierTiles(s, k)) {
      const tile = s.tiles[id];
      // Prefer outward corners and mountain lookouts to walking in circles
      // along the same coast. Only count coordinates outside our knowledge.
      const coverage = exploring ? neighbors(s.tiles, s.options.size, tile)
        .filter(t => !k.known.has(t.id)).length : 0;
      goal(id, exploring ? 6 - coverage * .35 - (tile.terrain === "mountain" ? 1 : 0) : 7);
    }
    if (UNITS[u.type].skills.includes("water") && s.players[k.player].technologies.includes("navigation")) {
      for (const id of k.visible) {
        if (getVisibleResource(s, s.tiles[id], k.player) === "starfish" && !k.occupants.has(id))
          goal(id, -1);
      }
    }
    for (const id of k.known) if (s.tiles[id].ruin && (!exploring || !k.occupants.has(id))) goal(id, 2);
  }
  while (heap.entries.length) {
    const [id, cost] = heap.pop()!;
    if (cost !== values.get(id)) continue;
    const target = s.tiles[id], connects = roadTile(target);
    // Check before reusing an edge cost. Future legs of a transport route
    // can cross a border by sea even when this piece is still on land.
    const closed = target.owner !== null && s.players[k.player].peaceWith.includes(target.owner) &&
      !grantsPassage(s, target.owner, k.player);
    if (closed && target.building === "port") continue;
    // Incoming edges from ordinary ground cost the same for this destination,
    // as do edges from water. Road-to-road travel depends on both garrisons.
    let fromLand: number | undefined, fromWater: number | undefined;
    for (const from of neighbors(s.tiles, s.options.size, target)) {
      if (!k.known.has(from.id) || (closed && from.owner !== target.owner)) continue;
      const best = values.get(from.id) ?? Infinity;
      if (best <= cost) continue;
      let step: number;
      if (connects && roadTile(from)) step = routeCost(s, k, u, from, target);
      else if (isWater(from) && (navalOnly || from.building !== "bridge"))
        step = fromWater ??= routeCost(s, k, u, from, target);
      else step = fromLand ??= routeCost(s, k, u, from, target);
      const next = cost + step;
      if (!Number.isFinite(next) || next >= best) continue;
      values.set(from.id, next); heap.push(from.id, next);
    }
  }
  return values;
}
