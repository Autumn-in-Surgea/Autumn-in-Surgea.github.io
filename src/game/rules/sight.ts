import { UNITS } from "../data/config";
import { isWater } from "../map/generate";
import type { GameState, Position, Tile, Unit } from "../types";
import { friendlyRoadClaims, searchMovement } from "./movement";
import { sharesVisionWith } from "./relations";
export { isUnitVisible } from "./unitVisibility";

/** The exploration radius also covers impassable coast and mountain tiles. */
export function getUnitVision(s: GameState, unit: Unit, destination?: Tile): number {
  const tile = destination ?? s.tiles[unit.y * s.options.size + unit.x];
  if (unit.companionId === "oriha") {
    const sailing = destination ? isWater(tile) && (tile.building !== "bridge" || !!unit.carried) : !!unit.carried;
    return sailing ? UNITS[unit.carried ? unit.type : "raft"].vision : 2;
  }
  return Math.max(UNITS[unit.type].vision, tile.terrain === "mountain" ? 2 : 1);
}

function addSquare(cells: Set<number>, size: number, at: Position, radius: number) {
  for (let y = Math.max(0, at.y - radius); y <= Math.min(size - 1, at.y + radius); y++)
    for (let x = Math.max(0, at.x - radius); x <= Math.min(size - 1, at.x + radius); x++)
      cells.add(y * size + x);
}

function addUnitSight(s: GameState, unit: Unit, cells: Set<number>, occupancy: ReadonlyMap<number, Unit>) {
  // Both sources start at the unit, so reaching a distant road tile does
  // not also reveal a ring of terrain around that hypothetical destination.
  addSquare(cells, s.options.size, unit, getUnitVision(s, unit));
  const projection = searchMovement(s, unit, false, false, { occupancy, sight: true });
  for (const id of projection.reachable) cells.add(id);
}

export function getUnitSightTiles(s: GameState, unit: Unit): number[] {
  const cells = new Set<number>();
  addUnitSight(s, unit, cells, friendlyRoadClaims(s, unit.owner));
  return [...cells];
}

/** Rebuild current sight separately from permanently surveyed terrain. */
export function sightByPlayer(s: GameState): number[][] {
  const size = s.options.size;
  const sight = s.players.map(() => new Set<number>());
  const claims = s.players.map(p => friendlyRoadClaims(s, p.id));
  for (const unit of s.units)
    addUnitSight(s, unit, sight[unit.owner], claims[unit.owner]);
  // Snapshot unit coverage before adding other sources. Sharing is strictly
  // one hop and directional, even when several treaty partners opt in.
  const unitSight = sight.map(cells => [...cells]);
  for (const source of s.players)
    for (const to of source.peaceWith)
      if (sharesVisionWith(s, source.id, to))
        for (const id of unitSight[source.id]) sight[to].add(id);
  for (const city of s.cities) {
    if (city.owner === null) continue;
    addSquare(sight[city.owner], size, city, 1);
    if (city.capitalOf === city.owner)
      for (const p of s.players)
        if (p.embassies.includes(city.owner)) addSquare(sight[p.id], size, city, 1);
  }
  return sight.map(cells => [...cells].sort((a, b) => a - b));
}
