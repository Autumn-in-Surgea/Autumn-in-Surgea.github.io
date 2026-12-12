import type { GameState, Tile, Unit } from "../types";

/** Only an active force on a road or bridge can block traffic. A neutral
 * stretch can be blocked too, but has no national movement bonus to reverse. */
export function holdsRoad(s: GameState, tile: Tile, guard: Unit) {
  return (tile.road || tile.building === "bridge") && !tile.cityId &&
    !guard.hidden && !guard.upkeep && guard.hp > 0 && guard.owner !== tile.owner &&
    (tile.owner === null || !s.players[tile.owner].peaceWith.includes(guard.owner));
}

/** A temporary road claim belongs to a visible, active force on that exact
 * tile. Never store it on the tile or project a moving unit onto later steps. */
export function roadOccupier(
  s: GameState,
  tile: Tile,
  viewer = s.currentPlayer,
  occupancy?: ReadonlyMap<number, Unit>,
): number | null {
  if (!s.story || tile.owner === null || tile.cityId || (!tile.road && tile.building !== "bridge")) return null;
  const guard = occupancy ? occupancy.get(tile.id) : s.units.find(u => u.x === tile.x && u.y === tile.y);
  if (!guard || !holdsRoad(s, tile, guard)) return null;
  if (guard.owner !== viewer && !s.players[viewer].visible.includes(tile.id)) return null;
  return guard.owner;
}
