import type { TravelLeg } from "./combatMotion";
import type { Unit } from "../game/types";

export const mistDuration = 0.32;
type LegTiming = Pick<TravelLeg, "start" | "duration" | "entered" | "exited">;

// Motion starts once the piece has emerged. Give even a single-tile sighting
// a readable still frame between the two clouds.
const hideAt = (leg: LegTiming) => leg.start + leg.duration +
  (leg.entered && leg.exited && !leg.duration ? 0.16 : 0);
export const legEndsAt = (leg: LegTiming) => hideAt(leg) + (leg.exited ? mistDuration : 0);

export function activeLeg<T extends LegTiming>(legs: readonly T[], time: number): T | undefined {
  for (let i = legs.length - 1; i > 0; i--) {
    const leg = legs[i];
    if (time >= leg.start - (leg.entered ? mistDuration : 0)) return leg;
  }
  return legs[0];
}

/** 0 hidden, 1 fully present. The cloud is thickest halfway between. */
export function sightFraction(leg: LegTiming, time: number) {
  if (leg.entered && time < leg.start) return Math.max(0, 1 + (time - leg.start) / mistDuration);
  if (leg.exited && time >= hideAt(leg))
    return Math.max(0, Math.min(1, (legEndsAt(leg) - time) / mistDuration));
  return 1;
}

/** Never retain the offscreen endpoint, its terrain, HP changes or a naval
 * conversion. Only the last observed square may anchor a disappearing model. */
export function lastSighting(previous: Unit, leg: TravelLeg, observedDamage = 0): Unit {
  const { x, y } = leg.path.at(-1)!;
  return { ...previous, x, y, hp: Math.max(1, previous.hp - observedDamage) };
}
