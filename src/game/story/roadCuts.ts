import { capitalNetwork } from "../rules/waterConnections";
import { holdsRoad } from "../rules/roadAccess";
import type { GameState, Player } from "../types";

export type RoadCuts = ReadonlyMap<string, { tileId: number }>;

/** A unit blocks only the road or bridge it currently occupies. */
export function blockedRoads(s: GameState, player: Player) {
  const blocked = new Set<number>();
  for (const unit of s.units) {
    if (unit.owner === player.id || player.peaceWith.includes(unit.owner)) continue;
    const tile = s.tiles[unit.y * s.options.size + unit.x];
    if (tile.owner !== null && tile.owner !== player.id && !player.peaceWith.includes(tile.owner)) continue;
    if (holdsRoad(s, tile, unit)) blocked.add(tile.id);
  }
  return blocked.size ? blocked : undefined;
}

/** For map markers, locate the first obstruction on a normal route back
 * from each isolated city. A city with any open route needs no marker. */
export function roadCuts(s: GameState, onlyOwner?: number): RoadCuts {
  const cuts = new Map<string, { tileId: number }>();
  for (const p of s.players) {
    if (p.eliminated || (onlyOwner !== undefined && p.id !== onlyOwner)) continue;
    const blocked = blockedRoads(s, p);
    if (!blocked) continue;
    const capital = s.cities.find(c => c.owner === p.id && c.capitalOf === p.id);
    if (!capital) continue;
    const open = capitalNetwork(s, p, capital, blocked);
    const incoming = new Map<number, readonly number[]>();
    capitalNetwork(s, p, capital, undefined, incoming);
    for (const city of s.cities) {
      if (city.owner !== p.id || city === capital) continue;
      const id = city.y * s.options.size + city.x;
      if (open.has(id)) continue;
      let segment = incoming.get(id);
      while (segment) {
        const tileId = segment.slice().reverse().find(tile => blocked.has(tile));
        if (tileId !== undefined) {
          cuts.set(city.id, { tileId });
          break;
        }
        segment = incoming.get(segment[0]);
      }
    }
  }
  return cuts;
}
