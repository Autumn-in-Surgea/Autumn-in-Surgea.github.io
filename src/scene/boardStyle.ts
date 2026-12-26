import { getTerrainColor } from "../nations/terrainColors";
import type { GameState, Tile } from "../game/types";
import { getVisibleResource, isUnitVisible } from "../game/rules/engine";

// Only a discovered crop can change the colour of a plain.
export function hasFieldSurface(game: GameState, tile: Tile) {
  return tile.terrain === "plain" && !tile.cityId &&
    (tile.building === "farm" || (!tile.building && tile.resource === "crop" && getVisibleResource(game, tile, 0) === "crop"));
}

// Keep the same side-by-side arrangement for the model, its shadow, movement
// and its health plate. A concealed deposit must not move a pawn.
export function pawnOffset(game: GameState, tile: Tile) {
  if (tile.cityId) return .24;
  if (tile.building === "bridge" || tile.building === "port") return 0;
  if (tile.building || tile.ruin) return .185;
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
