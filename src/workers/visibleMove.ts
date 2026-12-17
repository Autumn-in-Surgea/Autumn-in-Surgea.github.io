import { getMovementPath, isUnitVisible } from "../game/rules/engine";
import type { Action, GameState, Unit } from "../game/types";
import type { WitnessedMove } from "./combatEvents";

/** Record only contiguous portions of an actual route. A one-tile sighting
 * has no direction: the scene fades it in or out on that same tile. */
export function observeMoves(
  before: GameState,
  after: GameState,
  action: Action,
): WitnessedMove[] {
  let old: Unit | undefined;
  if (action.type === "CITY_REWARD" && action.reward === "giant") {
    const city = before.cities.find((c) => c.id === action.cityId);
    if (city) old = before.units.find((u) => u.x === city.x && u.y === city.y);
  } else if (action.type === "MOVE" || action.type === "ATTACK" || action.type === "EXAMINE") {
    old = before.units.find((u) => u.id === action.unitId);
  } else return [];
  if (!old) return [];
  const unitId = old.id;
  const unit = after.units.find((u) => u.id === unitId);
  if (!unit || (old.x === unit.x && old.y === unit.y)) return [];
  const size = before.options.size;
  const at = unit.y * size + unit.x;
  const from = old.y * size + old.x;
  // Sort moves before their stomp and advances after their triggering strike.
  const id = (action.type === "ATTACK" ? after.nextId : before.nextId) - 0.5;
  const seenThroughout = (tile: number) =>
    before.players[0].visible.includes(tile) && after.players[0].visible.includes(tile);

  function segments(prior: Unit, current: Unit, path: number[]): WitnessedMove[] {
    if (prior.owner === 0) return [{ id, unitId: prior.id, path }];
    const moves: WitnessedMove[] = [];
    let leg: WitnessedMove | undefined;
    for (let i = 0; i < path.length; ++i) {
      const tileId = path[i];
      const { x, y } = before.tiles[tileId];
      const seen = i === 0 ? isUnitVisible(before, prior, 0)
        : i === path.length - 1 ? isUnitVisible(after, current, 0)
        : isUnitVisible(before, { ...prior, x, y }, 0) && isUnitVisible(after, { ...current, x, y }, 0);
      if (!seen) {
        if (leg) leg.exited = true;
        leg = undefined;
        continue;
      }
      if (!leg) {
        leg = { id, unitId: prior.id, path: [] };
        if (i > 0) leg.entered = true;
        moves.push(leg);
      }
      leg.path.push(tileId);
    }
    return moves;
  }

  // Advances and forced moves already have exact adjacent endpoints, even if
  // the unit's normal move allowance is exhausted.
  if (action.type !== "MOVE") return segments(old, unit, [from, at]);

  const owner = old.owner;
  const partner = before.units.find(u => u.owner === owner && u.x === unit.x && u.y === unit.y);
  const displaced = partner && after.units.find(u => u.id === partner.id && u.y * size + u.x === from);
  if (partner && displaced) {
    const a = segments(old, unit, [from, at]);
    const b = segments(partner, displaced, [at, from]);
    // Swap arcs curve into the two flank squares. Use ordinary straight
    // paths when those flanks or the other unit are outside sight.
    const cleared = owner === 0 || old.x === unit.x || old.y === unit.y ||
      (seenThroughout(old.y * size + unit.x) && seenThroughout(unit.y * size + old.x));
    if (cleared && a[0]?.path.length === 2 && b[0]?.path.length === 2) {
      a[0].swapWith = b[0].unitId;
      b[0].swapWith = a[0].unitId;
    }
    return [...a, ...b];
  }

  const path = getMovementPath(before, unitId, at, true);
  if (!path.length) return [];
  const moves = segments(old, unit, path);
  for (const move of moves) {
    const passing = move.path.slice(1, -1).flatMap((tile, index) => {
      const { x, y } = before.tiles[tile];
      return before.units.some(other => other.x === x && other.y === y &&
        (other.owner === owner || before.players[owner].peaceWith.includes(other.owner)) &&
        isUnitVisible(before, other, 0)) ? [index + 1] : [];
    });
    if (passing.length) move.passing = passing;
  }
  return moves;
}
