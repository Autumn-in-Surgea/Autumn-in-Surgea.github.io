import type { BuildingId, GameState, Resource, Tile } from "../game/types";
import { getVisibleResource } from "../game/rules/engine";
import { hashSeed } from "../game/map/random";

export type Motif = BuildingId | Resource | "ruin" | "lighthouse";
export const east = 1, south = 2, west = 4, north = 8;
export interface Neighbourhood {
  ground: Uint8Array;
  objects: Uint8Array;
  motifs: (Motif | null)[];
  seed: number;
}

// The ground and what grows on it have independent edges. Only compare
// objects that the board renderer actually draws, never buried stock.
function displayed(game: GameState, tile: Tile): Motif | null {
  if (tile.cityId) return null;
  if (tile.lighthouse) return "lighthouse";
  if (tile.building) return tile.building;
  if (tile.ruin) return "ruin";
  return getVisibleResource(game, tile, 0);
}

export function neighbourhood(game: GameState, known: ReadonlySet<number>): Neighbourhood {
  const { tiles, options: { size, seed } } = game;
  const ground = new Uint8Array(tiles.length), objects = new Uint8Array(tiles.length);
  const motifs = new Array<Motif | null>(tiles.length).fill(null);
  for (const id of known) motifs[id] = displayed(game, tiles[id]);
  function pair(a: number, b: number, direction: number) {
    if (!known.has(b)) return;
    const reverse = direction << 2;
    if (tiles[a].terrain === tiles[b].terrain) {
      ground[a] |= direction;
      ground[b] |= reverse;
    }
    if (motifs[a] && motifs[a] === motifs[b]) {
      objects[a] |= direction;
      objects[b] |= reverse;
    }
  }
  // Write both neighbours together. Neither camera culling nor the player's
  // turn can re-roll a seam, and the last column cannot wrap to the first.
  for (const id of known) {
    if (tiles[id].x + 1 < size) pair(id, id + 1, east);
    if (tiles[id].y + 1 < size) pair(id, id + size, south);
  }
  return { ground, objects, motifs, seed: hashSeed(seed) };
}

// Only the north-west tile owns this corner. Close a patch if its four
// existing side connections make a complete square, never on a diagonal.
export function hasFilledCorner(mask: Uint8Array, id: number, size: number) {
  return (mask[id] & (east | south)) === (east | south) &&
    id % size + 1 < size && id + size + 1 < mask.length &&
    !!(mask[id+1] & south) && !!(mask[id+size] & east);
}

export function edgeNoise(seed: number, id: number, direction: number) {
  const n = Math.imul(seed ^ Math.imul(id+1, 0x9e3779b1) ^ direction, 0x85ebca6b);
  return (Math.imul(n ^ (n >>> 16), 0xc2b2ae35) >>> 0) / 4294967296;
}
