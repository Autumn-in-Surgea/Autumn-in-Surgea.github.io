import type { City, GameState } from "../types";
import { cityRevenue, getCityStats, getControlEffects } from "../rules/cityStats";
import { roadCuts, type RoadCuts } from "./roadCuts";

export { getControlEffects };

export function isWeakFrontier(s: GameState, city: City, cuts?: RoadCuts) {
  return getControlEffects(s, city, cuts)?.weak ?? false;
}

export function getCityControl(s: GameState, city: City, cuts?: RoadCuts) {
  return s.story && city.owner !== null && city.control ? getCityStats(s, city, cuts) : null;
}

export function getDivertedIncome(s: GameState, id: number, cuts: RoadCuts = roadCuts(s)) {
  let sum = 0;
  for (const [cityId, cut] of cuts) {
    if (cut.recipient !== id) continue;
    const city = s.cities.find(c => c.id === cityId)!;
    sum += cityRevenue(s, city, cuts).tax;
  }
  return sum;
}

export function advanceControl(s: GameState) {
  const cuts = roadCuts(s);
  for (const city of s.cities) {
    const current = getControlEffects(s, city, cuts);
    if (current?.delta) city.control!.value += current.delta;
  }
}

/** Log changes in effective control only after the action has settled. The
 * recipient snapshot is for notifications and never authorizes a payment. */
export function syncRoadClaims(s: GameState, before: GameState = s) {
  const cuts = roadCuts(s);
  const previousCuts = before === s ? cuts : roadCuts(before);
  for (const [i, city] of s.cities.entries()) {
    const current = getControlEffects(s, city, cuts);
    if (!current) continue;
    // Cities keep their indices when captured. A new owner starts a new record.
    const old = before.cities[i];
    const previous = old.owner === city.owner ? getControlEffects(before, old, previousCuts) : null;
    if ((previous && previous.band !== current.band) || city.control!.recipient !== current.recipient) {
      const log = s.story!.controlLog ??= [];
      log.push({ round: s.round, cityId: city.id, owner: city.owner!, value: current.value, recipient: current.recipient });
      if (log.length > 60) log.shift();
    }
    city.control!.recipient = current.recipient;
  }
}
