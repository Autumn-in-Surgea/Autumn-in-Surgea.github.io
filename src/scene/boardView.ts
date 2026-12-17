import { Vector3, type Matrix4 } from "three";
import type { Tile } from "../game/types";

export const mapCameraOffset = new Vector3(-13, 17, 13);
export const mapCameraDirection = mapCameraOffset.clone().normalize();
export const overscanX = 1.18, overscanY = 1.2;
export const detailBudget = 420;
export const distantBudget = 650;

// The target can pan 0.7 board widths from the centre. Allow another half
// board on each axis plus the tallest tower and the target's vertical drift.
export function mapCameraDistance(side: number) {
  return Math.max(mapCameraOffset.length(), 1.3 * side + 4);
}

export function sceneryTileIds(
  tiles: readonly Pick<Tile, "x" | "y" | "cityId">[], explored: ReadonlySet<number>,
  offset: number, projection: Matrix4, simple: boolean,
) {
  // Project a 1.1 × 2 × 1.1 city box, including its flag and bounce.
  // At high zoom a tower can still be visible with its whole tile offscreen.
  const m = projection.elements;
  const padding = (axis: number) => .55 * (Math.abs(m[axis]) + Math.abs(m[axis + 8])) + Math.abs(m[axis + 4]);
  const cityX = overscanX + padding(0), cityY = overscanY + padding(1);
  const point = new Vector3();
  const candidates: { id: number; city: boolean; rank: number }[] = [];
  for (const id of explored) {
    const tile = tiles[id];
    if (!tile) continue;
    const city = !!tile.cityId;
    const { x, y, z } = point.set(tile.x - offset, city ? 1 : .25, tile.y - offset).applyMatrix4(projection);
    if (Math.abs(x) < (city ? cityX : overscanX) && Math.abs(y) < (city ? cityY : overscanY) && Math.abs(z) < 1)
      candidates.push({ id, city, rank: x * x + y * y });
  }
  // Reserve places for cities before spending the rest on nearby decorations.
  const budget = simple ? distantBudget : detailBudget;
  if (candidates.length > budget) {
    candidates.sort((a, b) => Number(b.city) - Number(a.city) || a.rank - b.rank);
    candidates.length = budget;
  }
  return candidates.map(tile => tile.id).sort((a, b) => a - b);
}

// On the diagonal grid, moving by a fraction of a tile can add an entire row
// to the scan. Use projected area for the detail tier, actual IDs for culling.
export function preferDistantModels(width: number, height: number, zoom: number, known: number, distant: boolean) {
  const area = width * overscanX * height * overscanY;
  const budgetZoom = known > detailBudget ? Math.sqrt(area / (mapCameraDirection.y * detailBudget)) : 0;
  // Require a small zoom-in before restoring detail during a pinch.
  return zoom < Math.max(48, budgetZoom) * (distant ? 1.04 : 1);
}

export const sunlightOffset = new Vector3(-10, 16, 5);
const right = new Vector3(0, 1, 0).cross(sunlightOffset).normalize();
const up = new Vector3().crossVectors(sunlightOffset, right).normalize();

export function shadowSpan(width: number, height: number, zoom: number, previous: number) {
  const span = Math.hypot(width, height) / zoom * .8;
  // Avoid rebuilding the projection back and forth at an integer boundary.
  const margin = previous * .04;
  if (previous >= 7 && span >= previous - 1 - margin && span <= previous + margin) return previous;
  return Math.min(38, Math.max(7, Math.ceil(span)));
}

// Whole map squares are fractional shadow texels. Snap in the light's own
// axes, then move along the sun ray to put the target back on the board.
export function alignShadowTarget(point: Vector3, texel: number) {
  point.set(Math.round(point.x), 0, Math.round(point.z));
  const x = point.dot(right), y = point.dot(up);
  point.addScaledVector(right, Math.round(x / texel) * texel - x);
  point.addScaledVector(up, Math.round(y / texel) * texel - y);
  return point.addScaledVector(sunlightOffset, -point.y / sunlightOffset.y);
}
