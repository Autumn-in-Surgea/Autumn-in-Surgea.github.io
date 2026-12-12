import { isUnitVisible, tileAt } from "../game/rules/engine";
import type { Action, GameEvent, GameState } from "../game/types";

import type { StructureChange } from "./structurePlayback";

interface PlaybackStepBase {
  id: number;
  structures: ReadonlyMap<number, StructureChange>;
  structureDuration: number;
}
export type PlaybackStep = PlaybackStepBase & (
  | { focusTile: null }
  | { focusTile: number; previousGame: GameState }
);

/** Only observed positions can influence the camera or presentation time. */
export function observedActionTile(
  before: GameState,
  after: GameState,
  action: Action,
  events: readonly GameEvent[],
): number | null {
  const seen = new Set(before.players[0].visible);
  const visible = new Set(after.players[0].visible);
  for (const event of events) {
    if (event.combat?.targetVisible && event.at) return tileAt(after, event.at).id;
  }
  const lastEventId = before.events.at(-1)?.id ?? 0;
  for (const event of after.events) {
    if (event.id <= lastEventId || !event.at) continue;
    if (event.type !== "capture" && event.type !== "upgrade") continue;
    const id = tileAt(after, event.at).id;
    if (seen.has(id) || visible.has(id)) return id;
  }
  if (action.type === "END_TURN" && before.options.quickMode === false) {
    const existing = new Map(before.units.map((unit) => [unit.id, unit]));
    const arrival = after.units.find((unit) => {
      const previous = existing.get(unit.id);
      return (!previous || previous.navalTraining?.unitType === unit.type) && isUnitVisible(after, unit, 0);
    });
    if (arrival) return tileAt(after, arrival).id;
  }
  if (action.type === "CONVERT") {
    const target = before.units.find((unit) => unit.id === action.targetId);
    if (target && isUnitVisible(before, target, 0)) return tileAt(before, target).id;
  }
  if ("unitId" in action) {
    const original = before.units.find((unit) => unit.id === action.unitId);
    const current = after.units.find((unit) => unit.id === action.unitId);
    if (original && isUnitVisible(before, original, 0)) return tileAt(before, original).id;
    if (current && isUnitVisible(after, current, 0)) return tileAt(after, current).id;
    return null;
  }
  if ("tileId" in action)
    return seen.has(action.tileId) || visible.has(action.tileId) ? action.tileId : null;
  if ("cityId" in action) {
    const city = after.cities.find((item) => item.id === action.cityId);
    if (city) {
      const id = tileAt(after, city).id;
      if (seen.has(id) || visible.has(id)) return id;
    }
  }
  return null;
}

/** Story maps are fully surveyed. The short replay follows attacks on our
 * units (including collateral damage), incursions and changes to our cities.
 * The full replay is still available in settings. */
export function affectsHomeFront(before: GameState, after: GameState, action: Action): boolean {
  if (before.currentPlayer === 0 || after.status === "finished") return true;
  if (action.type === "END_TURN") return after.currentPlayer === 0;
  if ("targetPlayer" in action && action.targetPlayer === 0) return true;
  if ("cityId" in action && before.cities.some(c => c.id === action.cityId && c.owner === 0)) return true;
  if (action.type === "MOVE" && before.tiles[action.to].owner === 0) return true;
  if ("unitId" in action) {
    const unit = before.units.find(u => u.id === action.unitId);
    if (unit && tileAt(before, unit).owner === 0) return true;
  }
  if ("targetId" in action && before.units.some(u => u.id === action.targetId && u.owner === 0)) return true;
  const lastId = before.events.at(-1)?.id ?? 0;
  return after.events.some(e => e.id > lastId && e.combat &&
    before.units.some(u => u.id === e.combat!.targetId && u.owner === 0));
}
