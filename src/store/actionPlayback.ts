import { isUnitVisible, tileAt } from "../game/rules/engine";
import type { Action, GameEvent, GameState } from "../game/types";
import { freshPlaybackEvents, type WitnessedMove } from "../workers/combatEvents";
import { observeMoves } from "../workers/visibleMove";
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

/** A new lookout, delivery, conversion or loss of sight can change several
 * stationary figures at once. Anchor at a position the viewer actually saw. */
function changedUnitTile(before: GameState, after: GameState): number | null {
  const seen = new Set(before.players[0].visible);
  const now = new Set(after.players[0].visible);
  const oldUnits = new Map(before.units.filter(unit => isUnitVisible(before, unit, 0, seen))
    .map(unit => [unit.id, unit]));
  for (const unit of after.units) {
    if (!isUnitVisible(after, unit, 0, now)) continue;
    const previous = oldUnits.get(unit.id);
    if (!previous || previous.owner !== unit.owner || previous.navalTraining?.unitType === unit.type)
      return tileAt(after, unit).id;
    oldUnits.delete(unit.id);
  }
  const gone = oldUnits.values().next().value;
  return gone ? tileAt(before, gone).id : null;
}

/** Only observed positions can influence the camera or presentation time. */
export function observedActionTile(
  before: GameState,
  after: GameState,
  action: Action,
  events: readonly GameEvent[],
  moves: readonly WitnessedMove[] = observeMoves(before, after, action),
): number | null {
  const lastEventId = before.events.at(-1)?.id ?? 0;
  for (const event of events) {
    if (event.id > lastEventId && event.combat?.targetVisible && event.at) return tileAt(after, event.at).id;
  }
  const firstSeen = moves.find(move => move.path.length)?.path[0];
  if (firstSeen !== undefined) return firstSeen;
  for (const event of freshPlaybackEvents(before, after)) {
    if (event.at && (event.type === "capture" || event.type === "upgrade")) return tileAt(after, event.at).id;
  }
  if (action.type === "CONVERT") {
    const target = before.units.find((unit) => unit.id === action.targetId);
    if (target && isUnitVisible(before, target, 0)) return tileAt(before, target).id;
  }
  const changed = changedUnitTile(before, after);
  if (changed !== null) return changed;
  if (action.type === "MOVE" || action.type === "ATTACK") return null;
  if ("unitId" in action) {
    const original = before.units.find((unit) => unit.id === action.unitId);
    const current = after.units.find((unit) => unit.id === action.unitId);
    if (original && isUnitVisible(before, original, 0)) return tileAt(before, original).id;
    if (current && isUnitVisible(after, current, 0)) return tileAt(after, current).id;
    return null;
  }
  // We can work on surveyed land outside our troops' sight. An opponent's
  // construction or training order requires an actual witness.
  const known = before.currentPlayer === 0 ? after.players[0].explored : after.players[0].visible;
  if ("tileId" in action)
    return known.includes(action.tileId) ? action.tileId : null;
  if ("cityId" in action) {
    const city = after.cities.find((item) => item.id === action.cityId);
    if (city) {
      const id = tileAt(after, city).id;
      if (known.includes(id)) return id;
    }
  }
  return null;
}

/** The short replay keeps sightings, even for scouts abroad, alongside
 * attacks on our forces, incursions and changes to our cities. */
export function affectsHomeFront(
  before: GameState,
  after: GameState,
  action: Action,
  moves: readonly WitnessedMove[] = observeMoves(before, after, action),
): boolean {
  if (before.currentPlayer === 0 || after.status === "finished") return true;
  if (moves.some(move => move.entered || move.exited || move.path.some(id => before.tiles[id].owner === 0))) return true;
  if (changedUnitTile(before, after) !== null) return true;
  if (action.type === "END_TURN") return after.currentPlayer === 0;
  if ("targetPlayer" in action && action.targetPlayer === 0) return true;
  if ("cityId" in action && before.cities.some(c => c.id === action.cityId && c.owner === 0)) return true;
  if ("unitId" in action) {
    const unit = before.units.find(u => u.id === action.unitId);
    if (unit && isUnitVisible(before, unit, 0) && tileAt(before, unit).owner === 0) return true;
  }
  if ("targetId" in action && before.units.some(u => u.id === action.targetId && u.owner === 0)) return true;
  const lastId = before.events.at(-1)?.id ?? 0;
  return after.events.some(e => e.id > lastId && e.combat &&
    before.units.some(u => u.id === e.combat!.targetId && u.owner === 0));
}
