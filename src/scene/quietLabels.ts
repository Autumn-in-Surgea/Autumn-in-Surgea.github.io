import type { GameState, Tile, Unit } from "../game/types";
import { HEROES } from "../game/story/heroes";
import { mapCameraDirection } from "./boardView";
import { pawnOffset } from "./boardStyle";
import { BOARD_UNIT_SCALE } from "./unitMetrics";
import { terrainCapOffset, terrainHeight } from "./terrainElevation";

type Point = { x: number; y: number };
type Box = Point & { w: number; h: number };
type Obstacle = Box & { weight: number };
export type Plate = Point & { expanded: boolean; hidden: boolean };
export type ViewBand = "close" | "field" | "far" | "overview";

export const quietPixelsPerTile = 284;
export function labelBand(zoom: number): ViewBand {
  return zoom >= 96 ? "close" : zoom >= 66 ? "field" : zoom >= 40 ? "far" : "overview";
}

export function heroCaption(unit: Unit) {
  return unit.companionId === "oriha" ? "明瑾×折葉" : unit.heroId && HEROES[unit.heroId].name.split("·")[0];
}

// Coordinates in the plane of the orthographic camera, in tile widths.
// A translation of the camera moves every box equally. Panning never has
// to reassign nameplates or ask the DOM for text bounds.
const vertical = Math.hypot(mapCameraDirection.x, mapCameraDirection.z);
function project(tile: Tile, lift: number, offset = 0): Point {
  return {
    x: (tile.x + tile.y + offset * 2) * Math.SQRT1_2,
    y: (tile.y - tile.x) * Math.SQRT1_2 * mapCameraDirection.y - (terrainHeight(tile) + lift) * vertical,
  };
}

function overlap(a: Box, b: Box) {
  const dx = (a.w + b.w) / 2 - Math.abs(a.x - b.x);
  const dy = (a.h + b.h) / 2 - Math.abs(a.y - b.y);
  return dx > 0 && dy > 0 ? Math.min(dx, a.w, b.w) * Math.min(dy, a.h, b.h) : 0;
}

const foot: Point[] = [
  { x: 0, y: .105 }, { x: -.15, y: .08 }, { x: .15, y: .08 },
  { x: 0, y: .21 }, { x: -.32, y: .04 }, { x: .32, y: .04 },
];
const street: Point[] = [
  { x: 0, y: .32 }, { x: -.23, y: .29 }, { x: .23, y: .29 },
  { x: -.37, y: .13 }, { x: .37, y: .13 }, { x: -.26, y: -.69 },
  { x: -.52, y: -.67 }, { x: -.45, y: -.28 }, { x: .45, y: -.28 },
  { x: -.17, y: .08 },
];

// Try short, local displacements first. When they would cover a face or
// health label, favour a single line over pushing the name onto another tile.
function place(origin: Point, spots: Point[], options: (Pick<Box,"w"|"h"> & {expanded: boolean})[], blocks: Obstacle[]) {
  let best = Infinity;
  let choice!: Plate;
  let rect!: Box;
  const nearby = blocks.filter(b => Math.abs(b.x - origin.x) < 2 && Math.abs(b.y - origin.y) < 1.65);
  for (const [i, option] of options.entries()) {
    for (const [j, delta] of spots.entries()) {
      const box = { x: origin.x + delta.x, y: origin.y + delta.y, w: option.w, h: option.h };
      let cost = i * 4.2 + j * .36;
      for (const obstacle of nearby) cost += obstacle.weight * overlap(box, obstacle);
      if (cost >= best) continue;
      best = cost;
      choice = { ...delta, expanded: option.expanded, hidden: false };
      rect = box;
    }
  }
  blocks.push({ ...rect, weight: 1300 });
  return choice;
}

export function planQuietLabels(game: GameState, pieces: readonly Unit[], explored: ReadonlySet<number>,
  band: ViewBand, selection: number | null, cityDetails: boolean) {
  const cities = new Map<number, Plate>(), units = new Map<string, Plate>();
  const size = game.options.size;
  const id = (p: Point) => p.y * size + p.x;
  const occupied = new Set(pieces.map(id));
  const compact = band === "far" || band === "overview";
  const blocks: Obstacle[] = [];
  const visibleCities = game.cities.filter(city => explored.has(id(city)));
  for (const index of explored) {
    const tile = game.tiles[index];
    if (!tile.building || tile.building === "bridge") continue;
    const p = project(tile, terrainCapOffset, occupied.has(index) ? -.18 : 0);
    blocks.push({ ...p, y: p.y - .16, w: .56, h: .48, weight: 76 });
  }
  for (const city of visibleCities) {
    const index = id(city);
    const offset = occupied.has(index) ? -.125 : 0;
    const p = project(game.tiles[index], terrainCapOffset, offset);
    blocks.push({ ...p, y: p.y - .23, w: offset ? .48 : .62, h: .56, weight: 118 });
  }
  for (const unit of pieces) {
    const t = game.tiles[id(unit)];
    const p = project(t, .08, pawnOffset(game, t));
    const pair = !!unit.companionId;
    blocks.push({ ...p, y: p.y - .41 * BOARD_UNIT_SCALE, w: (pair ? .99 : .515) * BOARD_UNIT_SCALE,
      h: .625 * BOARD_UNIT_SCALE, weight: 1600 });
  }

  // Reserve space for numbers before assigning city plaques. Only the pieces
  // already presented by the fog renderer may influence the visible layout.
  const priority = (u: Unit) => Number(id(u) === selection) * 4 + Number(u.hp < u.maxHp) * 2 + Number(!!u.heroId);
  const order = [...pieces].sort((a,b) => priority(b) - priority(a) || id(a) - id(b));
  for (const unit of order) {
    const index = id(unit), tile = game.tiles[index], picked = index === selection;
    const name = heroCaption(unit);
    const p = project(tile, .08, pawnOffset(game, tile));
    const scale = band === "close" ? 1 : band === "field" ? 1.32 : 1.6;
    const w = (.061 + String(unit.hp).length * .07) * scale;
    const h = .153 * scale;
    const short = { w, h, expanded: false };
    const full = name && { w: w + (name.length * .11 + .055) * scale, h: h + .022, expanded: true };
    if (band === "overview" && !picked && unit.hp === unit.maxHp) {
      units.set(unit.id, { x: 0, y: 0, expanded: false, hidden: true });
      continue;
    }
    units.set(unit.id, place(p, foot, full && (picked || !compact) ? (picked ? [full] : [full,short]) : [short], blocks));
  }
  for (const city of visibleCities) {
    const index = id(city), picked = selection === index;
    const scale = band === "close" ? 1 : band === "field" ? 1.33 : 1.57;
    const w = (.13 * city.name.length + .1) * scale;
    const short = { w, h: .17 * scale, expanded: false };
    const full = { w: Math.max(.57, w / scale + .29) * scale, h: .3 * scale, expanded: true };
    const showRow = cityDetails && city.owner === 0 && (picked || !compact);
    const origin = project(game.tiles[index], terrainCapOffset);
    const plate = place(origin, street, showRow ? (picked ? [full] : [full,short]) : [short], blocks);
    cities.set(index, plate);
  }
  return { cities, units };
}
