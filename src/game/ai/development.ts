import { cityRates } from "../rules/cityRates";
import { populationNeeded } from "../rules/cityEconomy";
import { UNITS } from "../data/config";
import { distance, isWater, neighbors } from "../map/generate";
import { blocksDevelopment, getCityCapacity, getCityUnitCount } from "../rules/engine";
import type { City, GameState, Tile, Unit, UnitType } from "../types";
import { grantsPassage } from "../rules/relations";
import { priorities } from "./trainedPriorities";
import { incomingDamage, type Knowledge, type ThreatMap } from "./knowledge";

// Look only as far as the next objective. An unexplored neighbour of
// passable land is a useful frontier, regardless of its actual terrain.
export function expansionAccess(s: GameState, k: Knowledge) {
  const player = s.players[k.player];
  const climbing = player.technologies.includes("climbing");
  const routes = k.ownCities.map(city => s.tiles[city.y * s.options.size + city.x]);
  const seen = new Set(routes.map(t => t.id));
  let mountain = false, coast = false;
  for (let i = 0; i < routes.length && i < 96; i++) {
    const at = routes[i];
    if ((at.cityId && at.owner !== k.player && !player.peaceWith.includes(at.owner ?? -1)) || at.ruin)
      return "land";
    for (const tile of neighbors(s.tiles, s.options.size, at)) {
      if (!k.known.has(tile.id)) return "land";
      if (seen.has(tile.id)) continue;
      seen.add(tile.id);
      if (tile.owner !== null && player.peaceWith.includes(tile.owner) &&
        (tile.cityId || !grantsPassage(s, tile.owner, player.id))) continue;
      if (isWater(tile) && tile.building !== "bridge") { coast = true; continue; }
      if (tile.terrain === "mountain" && !climbing) { mountain = true; continue; }
      routes.push(tile);
    }
  }
  if (routes.length > 96) return "land";
  return mountain ? "mountain" : coast ? "sea" : "land";
}

export function recruitmentOpen(s: GameState, k: Knowledge, city: City) {
  if (city.training || getCityUnitCount(k.view, city) >= getCityCapacity(city)) return false;
  const occupant = k.occupants.get(city.y * s.options.size + city.x);
  return !occupant || (occupant.owner === k.player && s.options.quickMode === false);
}

// The choice of city matters as much as the unit. Prefer an empty frontier
// city over a barracks on the opposite coast, and count pending reinforcements.
export function localRecruitment(s: GameState, k: Knowledge, city: City, army: Unit[], armySize: number, danger: number, urgent: boolean) {
  const nearby = army.filter(u => distance(u, city) <= 4);
  const enemies = k.enemies.filter(e => !e.upkeep && distance(e, city) <= 7);
  const occupied = k.occupants.has(city.y * s.options.size + city.x);
  const types = nearby.map(u => u.type);
  for (const c of k.ownCities)
    if (c.training && distance(c, city) <= 4) types.push(c.training.unitType);
  const armored = enemies.some(e => UNITS[e.type].defense >= 3 || e.maxHp >= 30);
  const ships = enemies.some(e => UNITS[e.type].skills.includes("water"));
  const light = enemies.filter(e => e.hp <= 10 && UNITS[e.type].defense <= 2).length;
  const front = types.filter(type => UNITS[type].defense >= 2 && !UNITS[type].skills.includes("water")).length;
  const rival = k.cities.some(c => c.owner !== null && c.owner !== k.player &&
    !s.players[k.player].peaceWith.includes(c.owner) && distance(c, city) <= 8);
  const militia = armySize < 2 || armySize < k.ownCities.length;
  const priority = (army.length === 0 ? 98 : militia ? 64 : 29) +
    Math.min(44, danger * 4) + (enemies.length ? 6 : 0) +
    (!types.length ? 8 : 0) - Math.min(9, types.length * 1.5);
  return (type: UnitType, delay: number) => {
    const count = types.filter(t => t === type).length;
    const novelty = count ? -Math.min(20, count * 6) : 4;
    let score = priority + novelty;
    if (urgent) score += 75;
    if (occupied && delay > 0 && danger) score -= 12;
    switch (type) {
      case "warrior":
        return score + (!front && enemies.length ? 12 : 0) - (!urgent && count >= 2 ? 12 : 0);
      case "rider":
        return score + (danger ? 0 : !enemies.length && !count ? 21 : 7);
      case "defender":
        return score + (!count && danger ? 31 : !front && enemies.length ? 9 : -17);
      case "archer":
        return score + (ships ? 31 : front && enemies.length ? 22 : front ? 12 : enemies.length ? 9 : 2);
      case "swordsman":
        return score + (!front ? 38 : enemies.length || rival ? 23 : 17);
      case "catapult":
        return !count && front && (armored || ships || (rival && front >= 2)) ? score + 38 : 0;
      case "knight":
        return score + (light >= 3 ? 49 : light ? 24 : !danger && front ? 22 : 8);
      case "mindBender":
        return !count && (enemies.some(e => e.maxHp >= 30) || nearby.filter(u => u.hp < u.maxHp).length >= 2)
          ? score + 37 + priorities.specialist : 0;
      case "cloak":
        return !count && !danger && front && rival ? score + 18 + priorities.specialist : 0;
      default: return 0;
    }
  };
}

/** A distant infantry screen does not protect a new gun crew from a ship
 * already alongside the city. Score the actual defence of each recruit. */
export function recruitmentRisk(s: GameState, k: Knowledge, threats: ThreatMap, tile: number,
  type: UnitType, delay: number) {
  if (!threats.byTile.has(tile)) return 0;
  const { hp, defense } = UNITS[type];
  const damage = incomingDamage(s, k, threats, { type, owner: k.player, hp, maxHp: hp }, tile);
  if (!damage) return 0;
  if (damage >= hp) {
    // If nothing can hold, a cheap emergency garrison can still buy a turn.
    if (type !== "warrior") return Infinity;
    return 44;
  }
  if (!defense && damage >= hp / 2) return Infinity;
  return (damage / hp) * (delay ? 24 : 42) + (defense < 1 ? 24 : 0);
}

/** Search outward from the existing capital network. Each frontier is one
 * additional paid road segment; crossing an existing road or city is free.
 * Keep only a first step to a proven destination, never a road into the fog. */
export function roadLink(s: GameState, k: Knowledge, budget: number) {
  const capital = k.ownCities.find(c => c.capitalOf === k.player);
  if (!capital || budget < 3) return;
  const targets = new Map<number, City>();
  const connected: Tile[] = [];
  for (const city of k.ownCities) {
    const tile = s.tiles[city.y * s.options.size + city.x];
    if (city === capital || city.connected) connected.push(tile);
    else targets.set(tile.id, city);
  }
  if (!targets.size) return;
  const pop = cityRates(s.players[k.player]).connectionDevelopment;
  const layers = Array.from({ length: Math.min(6, Math.floor(budget / 3)) + 1 }, () => [] as Tile[]);
  layers[0].push(...connected);
  const first = new Map(connected.map(t => [t.id, -1]));
  let best: { tileId: number; score: number } | undefined;
  for (const [cost, layer] of layers.entries()) {
    for (let i = 0; i < layer.length && first.size <= 512; i++) {
      const tile = layer[i], step = first.get(tile.id)!;
      const city = targets.get(tile.id);
      if (city && step >= 0) {
        const upgrades = Number(city.population + pop >= populationNeeded(city)) +
          Number(capital.population + pop >= populationNeeded(capital));
        const score = 46 + 20 * upgrades - 6 * cost;
        if (!best || score > best.score) best = { tileId: step, score };
      }
      for (const next of neighbors(s.tiles, s.options.size, tile)) {
        if (!k.known.has(next.id) || first.has(next.id)) continue;
        const free = !!next.cityId || next.road || next.building === "bridge" || next.building === "port";
        const player = s.players[k.player];
        if (next.owner !== null && next.owner !== k.player && !(free && player.peaceWith.includes(next.owner))) continue;
        if (blocksDevelopment(s, player, k.occupants.get(next.id))) continue;
        if (!free && (!layers[cost+1] || !k.visible.has(next.id) || isWater(next) || next.terrain === "mountain")) continue;
        first.set(next.id, step >= 0 || free ? step : next.id);
        layers[cost + Number(!free)].push(next);
      }
    }
  }
  return best;
}
