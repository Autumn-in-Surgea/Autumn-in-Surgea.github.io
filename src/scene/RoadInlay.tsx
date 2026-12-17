import { useEffect, useMemo } from "react";
import type { BufferGeometry } from "three";
import { isWater } from "../game/map/generate";
import type { Tile } from "../game/types";
import { hasRoadModel } from "../store/structurePlayback";
import { roadSurfaceHeight, type BuildingVisualTier } from "./buildingVisualTier";
import { Miniature } from "./miniature";
import { terrainHeight } from "./terrainElevation";
import { roadOrder, roadOverlay, useTerritoryMaterial } from "./territoryMaterials";

const directions = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
const flatRoads = new Map<number, BufferGeometry>();
const seamWidth = .12;
const roadTints = {
  1: { width: .108, shoulder: "#a96943", paving: "#f3bd79", seam: "#d99851" },
  2: { width: .136, shoulder: "#83645b", paving: "#ffdfac", seam: "#d1a779" },
  3: { width: .164, shoulder: "#445270", paving: "#f3e1c8", seam: "#a5a5ac" },
};
type RoadFinish = typeof roadTints[BuildingVisualTier];
type Point = [number, number, number];
interface End {
  position: Point;
  width: number;
}

function roadStroke(m: Miniature, a: End, b: End, finish: RoadFinish, tier: BuildingVisualTier, simple: boolean) {
  const start = a.position, end = b.position;
  // Bend through the tile's interior with perpendicular joins at tile seams.
  const controlA = start.map((value, axis) => axis === 1 ? 0 : value * 0.43);
  const controlB = end.map((value, axis) => axis === 1 ? 0 : value * 0.43);
  function center(t: number): Point {
    const u = 1 - t;
    return [0, 1, 2].map(i => u ** 3 * start[i] + 3 * u ** 2 * t * controlA[i] +
      3 * u * t ** 2 * controlB[i] + t ** 3 * end[i]) as Point;
  }
  function edge(t: number, side: number, lift: number): Point {
    const [x, y, z] = center(t);
    // The exact curve tangent keeps the end vertices on the border, even
    // when a sharp turn meets a straight approach in the neighbouring tile.
    const u = 1 - t;
    const tangent = (i: number) => u*u*(controlA[i]-start[i]) +
      2*u*t*(controlB[i]-controlA[i]) + t*t*(end[i]-controlB[i]);
    let dx = tangent(0), dz = tangent(2);
    if (!dx && !dz) {
      dx = end[0] - start[0];
      dz = end[2] - start[2];
    }
    const length = Math.hypot(dx, dz) || 1;
    const widen = Math.sin(t * Math.PI) * 0.72;
    const width = (a.width * (1 - t) + b.width * t) * (1 - widen) + finish.width * widen;
    const offset = side * width / (2 * length);
    return [x + dz * offset, y + lift, z - dx * offset];
  }
  function strip(t: number, next: number, low: number, high: number, lift: number, color: string) {
    m.face(color, [edge(t, low, lift), edge(next, low, lift), edge(next, high, lift), edge(t, high, lift)]);
  }
  const segments = simple ? 8 : 12;
  // All three finishes meet with matching shoulder and carriageway widths.
  const carriageway = .76;
  for (let i = 0; i < segments; i++) {
    const t = i/segments, next = (i+1)/segments;
    strip(t,next,-carriageway,carriageway,roadSurfaceHeight,finish.paving);
    for (const side of [-1,1]) {
      const outer = edge(t,side,.003), outerNext = edge(next,side,.003);
      const lip = [outer,outerNext,edge(next,side*carriageway,roadSurfaceHeight),edge(t,side*carriageway,roadSurfaceHeight)];
      m.face(finish.shoulder,side < 0 ? lip : lip.reverse());
      if (outer[1] <= .0031 && outerNext[1] <= .0031) continue;
      const footing: Point[] = [[outer[0],.001,outer[2]],[outerNext[0],.001,outerNext[2]],outerNext,outer];
      m.face(finish.shoulder,side < 0 ? footing.reverse() : footing);
    }
    // Wagon ruts give way to dressed paving, then a pair of inset rails.
    const surface = roadSurfaceHeight + .001;
    if (!simple) {
      const mid = (t+next)/2;
      // Shallow wheel ruts, staggered stone courses, then steel heads over ties.
      if (tier === 1) {
        const s = i%2 ? -.622 : .622;
        strip(t+.012,mid,s-.081,s+.081,surface,finish.seam);
        strip(mid,next-.008,-s*.24-.05,-s*.24+.05,surface,finish.seam);
      } else if (tier === 2) {
        strip(t,next,-.038,.038,surface,finish.seam);
        if (!(i%2)) strip(t,t+.011,.026,.72,surface,finish.seam);
      } else {
        strip(mid-.012,mid+.012,-.642,.642,roadSurfaceHeight+.0006,finish.seam);
        for (const s of [-.39,.39]) strip(t,next,s-.035,s+.035,surface+.0008,finish.seam);
      }
    }
    if (tier === 2) {
      if (i%2) strip(t,t+.014,-.72,simple ? .72 : -.026,surface,finish.seam);
    } else {
      const color = tier === 3 ? finish.shoulder : finish.seam;
      strip(t,next,-.46,-.32,surface,color);
      strip(t,next,.32,.46,surface,color);
    }
  }
}

export function roadGeometry(mask: number, rises: number[], tier: BuildingVisualTier, simple = false) {
  const m = new Miniature(), finish = roadTints[tier];
  const ends = directions.flatMap(([dx, dz], i): End[] =>
    mask & (1 << i) ? [{ position: [dx / 2, rises[i] || 0, dz / 2], width: seamWidth }] : []);
  const center: End = { position: [0, 0, 0], width: finish.width };
  if (ends.length === 2) {
    roadStroke(m, ends[0], ends[1], finish, tier, simple);
  } else if (ends.length === 1) {
    roadStroke(m, { ...center, width: .06 }, ends[0], finish, tier, simple);
  } else if (ends.length) {
    for (const end of ends) roadStroke(m, center, end, finish, tier, simple);
    m.part("disc", finish.paving, 0, roadSurfaceHeight, 0, finish.width * 0.81, 0.001, finish.width * 0.81);
  } else {
    roadStroke(m, { position: [-0.23, 0, -0.16], width: .06 },
      { position: [0.22, 0, 0.22], width: .07 }, finish, tier, simple);
  }
  return m.finish();
}

export function RoadInlay({ tile, tiles, size, explored, tier, simple = false }: {
  tile: Tile;
  tiles: Tile[];
  size: number;
  explored: ReadonlySet<number>;
  tier: BuildingVisualTier;
  simple?: boolean;
}) {
  const material = useTerritoryMaterial();
  const sea = isWater(tile);
  let mask = 0;
  const rises = Array<number>(8).fill(0);
  const knownRoad = (neighbor: Tile) => explored.has(neighbor.id) && hasRoadModel(neighbor);
  for (const [i, [dx, dz]] of directions.entries()) {
    const x = tile.x + dx, y = tile.y + dz;
    if (x < 0 || y < 0 || x >= size || y >= size) continue;
    const next = tiles[y * size + x];
    if (!knownRoad(next) || (sea && isWater(next))) continue;
    if (dx && dz) {
      const cornerTiles = [tiles[tile.y * size + x], tiles[y * size + tile.x]];
      // Leave square junctions clear when two road surfaces already join at a corner.
      if (cornerTiles.some(corner => knownRoad(corner) &&
        !(isWater(corner) && (sea || isWater(next))))) continue;
    }
    mask |= 1 << i;
    rises[i] = Math.max(0, terrainHeight(next) - terrainHeight(tile));
  }
  const slopeKey = rises.join(",");
  const sloped = rises.some((rise) => rise > 0);
  const geometry = useMemo(() => {
    if (!mask && !tile.road) return null;
    if (sloped) return roadGeometry(mask, slopeKey.split(",").map(Number), tier, simple);
    const key = 2 * (mask * 3 + tier - 1) + Number(simple);
    let cached = flatRoads.get(key);
    if (!cached) {
      cached = roadGeometry(mask, [], tier, simple);
      flatRoads.set(key, cached);
    }
    return cached;
  }, [mask, tile.road, tier, slopeKey, sloped, simple]);
  useEffect(() => () => { if (sloped) geometry?.dispose(); }, [geometry, sloped]);
  return geometry && <mesh name="road-inlay" geometry={geometry} renderOrder={roadOrder}
    material={roadOverlay(material)} receiveShadow dispose={null} />;
}
