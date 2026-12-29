import { berthSide } from "./portLayout";
import { getTerrainColor } from "../nations/terrainColors";
import type { GameState, Tile } from "../game/types";
import { getVisibleResource, isUnitVisible } from "../game/rules/engine";

// Only a discovered crop can change the colour of a plain.
export function hasFieldSurface(game: GameState, tile: Tile) {
  return tile.terrain === "plain" && !tile.cityId &&
    (tile.building === "farm" || (!tile.building && tile.resource === "crop" && getVisibleResource(game, tile, 0) === "crop"));
}

// The wharf and bridge meet fixed shorelines. Structures retain the same
// silhouette when occupied. Only loose natural scenery makes room by shrinking.
const building = { x: -.21, z: -.085, shrink: 0, pawn: .177 };
const crossing = { x: 0, z: 0, shrink: 0, pawn: 0 };
const city = { x: -.148, z: -.148, shrink: 0, pawn: .24 };
const scenery = { x: -.172, z: -.19, shrink: .34, pawn: .185 };
export function occupiedLayout(tile: Pick<Tile, "building" | "cityId">) {
  if (tile.cityId) return city;
  if (tile.building === "bridge" || tile.building === "port") return crossing;
  return tile.building ? building : scenery;
}

// Keep the same side-by-side arrangement for the model, its shadow, movement
// and its health plate. A concealed deposit must not move a pawn.
export function pawnOffset(game: GameState, tile: Tile) {
  if (tile.building === "port") return -.115 * berthSide(game, tile);
  if (tile.cityId || tile.building || tile.ruin) return occupiedLayout(tile).pawn;
  const resource = getVisibleResource(game, tile, 0);
  // The shared two-person figure extends further towards the next rank.
  // Keep the forward piece clear of its second face without moving a tile.
  if (game.story && (resource === "crop" || resource === "fruit")) {
    const pair = game.units.find(u => u.companionId && u.x === tile.x &&
      (u.y === tile.y || u.y + 1 === tile.y) && isUnitVisible(game, u, 0));
    if (pair) return pair.y === tile.y ? .08 : .145;
  }
  if (tile.terrain === "forest" || tile.terrain === "mountain" || (resource && resource !== "crop")) return .155;
  return 0;
}

export function quietSurface(tile: Pick<Tile, "terrain" | "terrainVariant">, field = false) {
  return getTerrainColor(tile.terrainVariant, tile.terrain, field);
}
