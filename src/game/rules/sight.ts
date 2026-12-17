import { UNITS } from "../data/config";
import { isWater } from "../map/generate";
import type { GameState, Position, Tile, Unit } from "../types";
import { friendlyRoadClaims, getUnitSightTiles } from "./movement";
import { sharesVisionWith } from "./relations";
export { isUnitVisible } from "./unitVisibility";

/** Exploration charts adjacent terrain, including impassable coast and
 * mountain tiles. Current unit sight is calculated separately below. */
export function getUnitVision(s: GameState, unit: Unit, destination?: Tile): number {
  const tile = destination ?? s.tiles[unit.y * s.options.size + unit.x];
  if (unit.companionId === "oriha") {
    const sailing = destination ? isWater(tile) && (tile.building !== "bridge" || !!unit.carried) : !!unit.carried;
    return sailing ? UNITS[unit.carried ? unit.type : "raft"].vision : 2;
  }
  return Math.max(UNITS[unit.type].vision, tile.terrain === "mountain" ? 2 : 1);
}

/** Rebuild current sight separately from permanently surveyed terrain. */
export function sightByPlayer(s: GameState): number[][] {
  const size = s.options.size;
  const sight = s.players.map(() => new Set<number>());
  const claims = s.players.map(p => friendlyRoadClaims(s, p.id));
  function add(owner: number, at: Position, radius: number) {
    const cells = sight[owner];
    for (let y = Math.max(0, at.y - radius); y <= Math.min(size - 1, at.y + radius); y++)
      for (let x = Math.max(0, at.x - radius); x <= Math.min(size - 1, at.x + radius); x++)
        cells.add(y * size + x);
  }
  for (const unit of s.units)
    for (const id of getUnitSightTiles(s, unit, claims[unit.owner])) sight[unit.owner].add(id);
  // Snapshot unit coverage before adding other sources. Sharing is strictly
  // one hop and directional, even when several treaty partners opt in.
  const unitSight = sight.map(cells => [...cells]);
  for (const source of s.players)
    for (const to of source.peaceWith)
      if (sharesVisionWith(s, source.id, to))
        for (const id of unitSight[source.id]) sight[to].add(id);
  for (const city of s.cities) {
    if (city.owner === null) continue;
    add(city.owner, city, 1);
    if (city.capitalOf === city.owner)
      for (const p of s.players)
        if (p.embassies.includes(city.owner)) add(p.id, city, 1);
  }
  return sight.map(cells => [...cells].sort((a, b) => a - b));
}
