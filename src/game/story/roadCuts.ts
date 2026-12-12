import { capitalNetwork } from "../rules/waterConnections";
import { isCityUnderSiege } from "../rules/cityEconomy";
import { holdsRoad } from "../rules/roadAccess";
import type { GameState } from "../types";

export type RoadCuts = ReadonlyMap<string, { recipient: number; tileId: number }>;

/** A roadblock never changes tile ownership, permanent connections or population.
 * Compare the two networks on this board, so isolated towns cannot be taxed by
 * a patrol and a new bypass takes effect on the action that opens it. */
export function roadCuts(s: GameState, onlyOwner?: number): RoadCuts {
  const cuts = new Map<string, { recipient: number; tileId: number }>();
  if (!s.story) return cuts;

  const size = s.options.size;
  const occupied = new Map<number, number>();
  for (const u of s.units) {
    const tile = s.tiles[u.y * size + u.x];
    if (holdsRoad(s, tile, u)) occupied.set(tile.id, u.owner);
  }
  if (!occupied.size) return cuts;

  for (const p of s.players) {
    if (p.eliminated || (onlyOwner !== undefined && p.id !== onlyOwner)) continue;
    const blocked = new Set<number>();
    for (const [id, enemy] of occupied) {
      const owner = s.tiles[id].owner;
      if (enemy === p.id || p.peaceWith.includes(enemy)) continue;
      if (owner === null || owner === p.id || p.peaceWith.includes(owner)) blocked.add(id);
    }
    if (!blocked.size) continue;
    const capital = s.cities.find(c => c.owner === p.id && c.capitalOf === p.id);
    if (!capital) continue;

    const open = capitalNetwork(s, p, capital, blocked);
    const isolated = s.cities.filter(c => c.owner === p.id && c !== capital && c.connected &&
      !open.has(c.y * size + c.x) && !isCityUnderSiege(s, c));
    if (!isolated.length) continue;
    const incoming = new Map<number, readonly number[]>();
    capitalNetwork(s, p, capital, undefined, incoming);
    for (const city of isolated) {
      // Multiple encircling countries must not collect twice. Walk back along
      // the ordinary shortest route and credit the first occupied road from town.
      let segment = incoming.get(city.y * size + city.x);
      while (segment) {
        const tileId = segment.slice().reverse().find(id => blocked.has(id));
        if (tileId !== undefined) {
          cuts.set(city.id, { recipient: occupied.get(tileId)!, tileId });
          break;
        }
        segment = incoming.get(segment[0]);
      }
    }
  }
  return cuts;
}
