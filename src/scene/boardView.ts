import { Vector3 } from "three";

export const mapCameraOffset = new Vector3(-13, 17, 13);
export const mapCameraDirection = mapCameraOffset.clone().normalize();
export const overscanX = 1.18, overscanY = 1.2;
export const detailBudget = 420;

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
