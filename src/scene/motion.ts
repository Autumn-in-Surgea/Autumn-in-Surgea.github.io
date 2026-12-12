import type { Strike, TravelLeg } from "./combatMotion";
import type { UnitFacing, UnitTurn } from "./unitFacing";
import type { GameEvent, GameState, Position, Unit } from "../game/types";

export type MotionVector = [number, number, number];
export const clampProgress = (value: number) => Math.max(0, Math.min(1, value));
export const easeInOut = (value: number) => {
  const t = clampProgress(value);
  return t * t * t * (t * (6 * t - 15) + 10);
};
export const easeIn = (value: number) => clampProgress(value) ** 3;
export const easeOut = (value: number) => 1 - (1 - clampProgress(value)) ** 3;
/** A bounded, deterministic duration keeps a one-tile move legible at any FPS. */
export const movementDuration = (distance: number) =>
  Math.min(0.78, 0.5 + Math.max(0, distance - 1) * 0.08);
export function sampleMovement(
  from: MotionVector,
  to: MotionVector,
  elapsed: number,
  duration: number,
  out: MotionVector,
): MotionVector {
  const t = duration <= 0 ? 1 : easeInOut(elapsed / duration);
  out[0] = from[0] + (to[0] - from[0]) * t;
  out[1] = from[1] + (to[1] - from[1]) * t;
  out[2] = from[2] + (to[2] - from[2]) * t;
  return out;
}
export function turnTowards(
  from: number,
  to: number,
  progress: number,
): number {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + delta * easeInOut(progress);
}
/** An enemy may never be drawn travelling through a cell hidden in either snapshot. */
export function isVisibleTransition(
  from: Position,
  to: Position,
  previous: ReadonlySet<number>,
  current: ReadonlySet<number>,
  size: number,
): boolean {
  const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
  for (let i = 0; i <= steps; i++) {
    const t = steps ? i / steps : 0;
    const x = Math.round(from.x + (to.x - from.x) * t);
    const y = Math.round(from.y + (to.y - from.y) * t);
    const id = y * size + x;
    if (!previous.has(id) || !current.has(id)) return false;
  }
  return true;
}
export interface UnitCue {
  serial: number;
  issuedAt: number;
  from?: Position;
  path?: Position[];
  journey?: TravelLeg[];
  attacks?: Strike[];
  impacts?: Strike[];
  deathAt?: number;
  initialHp?: number;
  attackFirst: boolean;
  hit: boolean;
  appear: boolean;
  trained: boolean;
  dying: boolean;
}
export interface PresentedUnit {
  unit: Unit;
  cue: UnitCue;
  initialFacing: UnitFacing;
  turns: readonly UnitTurn[];
}
export function getFreshEvents(
  previous: GameState,
  current: GameState,
): GameEvent[] {
  const lastId = previous.events.at(-1)?.id ?? 0;
  return current.events.filter((event) => event.id > lastId);
}

export interface MotionPath {
  points: MotionVector[];
  lengths: number[];
  total: number;
  clearance?: Map<number, [number, number]>;
}
/** Cache lengths once per action; frame sampling performs no allocations. */
export function createMotionPath(points: MotionVector[], passing?: number[]): MotionPath {
  const lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(
      lengths[i - 1] +
        Math.hypot(
          points[i][0] - points[i - 1][0],
          points[i][2] - points[i - 1][2],
        ),
    );
  let clearance: MotionPath["clearance"];
  if (passing?.length) {
    clearance = new Map();
    for (const i of passing) {
      const from = points[i - 1], to = points[i + 1];
      if (!from || !to) continue;
      const dx = to[0] - from[0], dz = to[2] - from[2];
      const offset = 0.46 / (Math.hypot(dx, dz) || 1);
      clearance.set(i, [-dz * offset, dx * offset]);
    }
  }
  return { points, lengths, total: lengths.at(-1) ?? 0, clearance };
}
export function sampleMotionPath(
  path: MotionPath,
  elapsed: number,
  duration: number,
  out: MotionVector,
  swap = false,
): number {
  const progress = duration <= 0 ? 1 : easeInOut(elapsed / duration);
  const distance = path.total * progress;
  let segment = 1;
  while (segment < path.points.length - 1 && path.lengths[segment] < distance)
    segment++;
  const from = path.points[segment - 1] ?? path.points[0];
  const to = path.points[segment] ?? from;
  const length =
    (path.lengths[segment] ?? 0) - (path.lengths[segment - 1] ?? 0);
  const fraction =
    length > 0
      ? clampProgress((distance - path.lengths[segment - 1]) / length)
      : 1;
  out[0] = from[0] + (to[0] - from[0]) * fraction;
  out[1] = from[1] + (to[1] - from[1]) * easeInOut(fraction);
  out[2] = from[2] + (to[2] - from[2]) * fraction;
  if (swap && length > 0 && fraction > 0 && fraction < 1) {
    // Mirroring the endpoints reverses the direction of the perpendicular.
    const side = 0.36 * Math.sin(Math.PI * fraction) ** 2 / length;
    out[0] -= (to[2] - from[2]) * side;
    out[2] += (to[0] - from[0]) * side;
  } else if (path.clearance) {
    const leave = path.clearance.get(segment - 1), arrive = path.clearance.get(segment);
    const blend = easeInOut(fraction);
    out[0] += (leave?.[0] ?? 0) * (1 - blend) + (arrive?.[0] ?? 0) * blend;
    out[2] += (leave?.[1] ?? 0) * (1 - blend) + (arrive?.[1] ?? 0) * blend;
  }
  return segment;
}

export function sampleCarriedPath(
  path: MotionPath, elapsed: number, duration: number, out: MotionVector, swap = false,
): number {
  // Leave room to lift off before the glide and to land after reaching the target.
  return sampleMotionPath(path, elapsed - duration * 0.15, duration * 0.65, out, swap);
}

export function carryHeight(progress: number, distance: number, naval: boolean): number {
  const height = (naval ? 0.27 : 0.35) + Math.min(0.09, Math.max(0, distance - 1) * 0.035);
  const lift = easeInOut(progress / 0.19);
  const descent = easeInOut((0.89 - progress) / 0.23);
  const carryArc = 1 - easeInOut(Math.abs(progress - 0.42) / 0.23);
  const settle = 1 - clampProgress((1 - progress) / 0.11);
  const rebound = 4 * settle * (1 - settle);
  return height * lift * descent + (naval ? 0.015 : 0.026) * carryArc +
    (naval ? 0.01 : 0.016) * rebound ** 2;
}

// A short press, release and smaller second rebound. This curve is sampled
// from the presentation clock only. A dropped frame can never delay input.
export function pickUpPulse(seconds: number) {
  if (seconds <= 0 || seconds >= .4) return 0;
  const t = seconds / .4;
  return Math.sin(t * Math.PI * 3) * (1-t) ** 2;
}
export function landingPulse(progress: number) {
  const t = clampProgress((progress - .76) / .24);
  return Math.sin(t * Math.PI * 2) * (1-t);
}
