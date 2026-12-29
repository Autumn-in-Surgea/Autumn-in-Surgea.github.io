import type { GameState, Tile } from "../game/types";
import { terrainHeight } from "./terrainElevation";

interface ShoreProps {
  tile: Tile;
  tiles: readonly Tile[];
  size: number;
  explored: ReadonlySet<number> | number[];
}

const cardinal = [[0,-1],[-1,0],[0,1],[1,0]] as const;

// Join a known road first, then prefer the bank with the shallowest slope.
export function portShore({ tile, tiles, size, explored }: ShoreProps) {
  let bank: { rotation: number; rise: number; side: number } | undefined;
  let connected = false;
  for (const [dx,dz] of cardinal) {
    const x = tile.x+dx, y = tile.y+dz;
    if (x<0 || y<0 || x>=size || y>=size) continue;
    const id = y*size+x;
    if (!(Array.isArray(explored) ? explored.includes(id) : explored.has(id))) continue;
    const next = tiles[id];
    if (next.terrain === "deep" || next.terrain === "shallow") continue;
    const rise = terrainHeight(next)-terrainHeight(tile);
    const road = next.road || !!next.cityId;
    if (!bank || (road && !connected) || (road === connected && rise < bank.rise)) {
      bank = { rotation: Math.atan2(-dx,-dz), rise, side: dx + dz };
      connected = road;
    }
  }
  return bank;
}

// Adjacent banks at -X and -Z meet at the left corner, +X and +Z at the right.
// Placing the pier at that corner leaves the middle of the tile navigable.
export function berthSide(game: GameState, tile: Tile, explored: ShoreProps["explored"] = game.players[0].explored) {
  return portShore({ tile, tiles: game.tiles, size: game.options.size, explored })?.side ?? -1;
}
