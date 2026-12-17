import { UNITS } from "../data/config";
import { isWater, neighbors } from "../map/generate";
import { heroMoveBonus } from "../story/heroes";
import type { GameState, Player, Tile, Unit, UnitSkill } from "../types";
import { holdsRoad, roadOccupier } from "./roadAccess";
import { isUnitVisible } from "./unitVisibility";

const tileAt = (s: GameState, u: Unit) => s.tiles[u.y * s.options.size + u.x];
const skill = (u: Unit, id: UnitSkill) => UNITS[u.type].skills.includes(id);

export function getMovement(s: GameState, u: Unit): number {
  return UNITS[u.type].movement + heroMoveBonus(s, u, skill(u, "water"));
}

const roadTile = (t: Tile) => t.road || !!t.cityId || t.building === "bridge";

// Ground troops travel on the bridge deck. Ships stay in the channel.
export function travelsByWater(unit: Unit, tile: Tile) {
  return isWater(tile) &&
    !(tile.owner !== null && tile.building === "bridge" && !skill(unit, "water"));
}

function hasRoadAccess(
  s: GameState,
  owner: number,
  from: Tile,
  to: Tile,
  occupancy?: ReadonlyMap<number, Unit>,
  sightRemaining?: number,
): boolean {
  if (!roadTile(from) || !roadTile(to)) return false;
  if (to.owner === null) return true;
  let controller = to.owner;
  if (!to.cityId && sightRemaining !== undefined) {
    // Sight uses only active friendly claims. A partner's guard must be in
    // reach before its discount can help: the last half step cannot reveal it.
    if (occupancy?.has(from.id) || (sightRemaining >= 1 && occupancy?.has(to.id))) return true;
  } else if (!to.cityId) {
    // A held road grants both entry and the step off it. The destination's
    // actual garrison wins when both endpoints are held by different forces.
    controller = roadOccupier(s, to, owner, occupancy) ?? roadOccupier(s, from, owner, occupancy) ?? to.owner;
  }
  return controller === owner || s.players[owner].peaceWith.includes(controller);
}

export function movementCost(
  s: GameState,
  u: Unit,
  from: Tile,
  to: Tile,
  occupancy?: ReadonlyMap<number, Unit>,
  sightRemaining?: number,
): number {
  const p = s.players[u.owner];
  if (to.terrain === "mountain" && !p.technologies.includes("climbing")) return Infinity;
  const targetCity = to.cityId
    ? s.cities.find((c) => c.id === to.cityId)
    : undefined;
  if (
    targetCity?.owner !== null &&
    targetCity?.owner !== undefined &&
    targetCity.owner !== u.owner &&
    (p.peaceWith.includes(targetCity.owner) || skill(u, "infiltrate"))
  )
    return Infinity;
  if (skill(u, "water")) {
    if (!isWater(to))
      return u.carried && !skill(u, "navalOnly") ? getMovement(s, u) : Infinity;
    if (to.terrain === "deep" && !p.technologies.includes("sailing")) return Infinity;
    return 1;
  }
  if (isWater(to) && to.building !== "bridge") {
    if (
      to.building !== "port" ||
      (to.owner !== u.owner && !p.peaceWith.includes(to.owner ?? -1)) ||
      !p.technologies.includes("fishing")
    )
      return Infinity;
    return getMovement(s, u);
  }
  if (skill(u, "creep")) return 1;
  if (hasRoadAccess(s, u.owner, from, to, occupancy, sightRemaining)) return 0.5;
  return to.terrain === "forest" || to.terrain === "mountain"
    ? getMovement(s, u)
    : 1;
}
interface MovementSearch {
  start: number | null;
  reachable: number[];
  previous: Map<number, number>;
}

export function movementIndex(s: GameState, player: Player) {
  return {
    known: player.explored.length === s.tiles.length ? undefined : new Set(player.explored),
    occupancy: new Map(s.units.map((unit) => [tileAt(s, unit).id, unit])),
  };
}

export function hasMovementAllowance(unit: Unit): boolean {
  return !unit.upkeep && !unit.navalTraining && (
    (!unit.moved && !unit.attacked) ||
    (unit.attacked && skill(unit, "escape") && !unit.escapeUsed)
  );
}

/** Independent of cached sight. Treaty partners enable transit even without
 * sharing their view. Neither concealed nor hostile troops affect projection. */
export function friendlyRoadClaims(s: GameState, owner: number): Map<number, Unit> {
  const claims = new Map<number, Unit>();
  const allies = s.players[owner].peaceWith;
  for (const unit of s.units) {
    if (unit.owner !== owner && !allies.includes(unit.owner)) continue;
    const tile = tileAt(s, unit);
    // Neutral roads cannot be captured to claim the next foreign stretch.
    if (tile.owner !== null && holdsRoad(s, tile, unit)) claims.set(tile.id, unit);
  }
  return claims;
}

/** A sight projection spends a fresh movement allowance on the same terrain
 * as a move. It ignores fog, action flags, blockers and zones of control. */
export function getUnitSightTiles(s: GameState, unit: Unit, occupancy: ReadonlyMap<number, Unit> = friendlyRoadClaims(s, unit.owner)): number[] {
  return searchMovement(s, unit, false, false, { occupancy, known: undefined, sight: true }).reachable;
}

/** Shared weighted search for movement highlighting, sight and animation routes. */
export function searchMovement(
  s: GameState,
  u: Unit | undefined,
  enforceHidden: boolean,
  firstOnly = false,
  index?: { known?: ReadonlySet<number>; occupancy: ReadonlyMap<number, Unit>; sight?: boolean },
): MovementSearch {
  const previous = new Map<number, number>();
  const empty: MovementSearch = { start: null, reachable: [], previous };
  const sight = !!index?.sight;
  if (!u || (!sight && (u.owner !== s.currentPlayer || s.status !== "playing" || !hasMovementAllowance(u)))) return empty;
  const { known, occupancy } = index ?? movementIndex(s, s.players[u.owner]);
  const origin = tileAt(s, u);
  const afloat = travelsByWater(u, origin);
  const budget = getMovement(s, u),
    start = origin.id,
    costs = new Map([[start, 0]]),
    queue = [start],
    result = new Set<number>();
  if (sight) result.add(start);
  while (queue.length) {
    if (!sight) queue.sort((a, b) => costs.get(a)! - costs.get(b)!);
    const id = queue.shift()!,
      from = s.tiles[id],
      spent = costs.get(id)!;
    if (
      id !== start &&
      (travelsByWater(u, from) !== afloat ||
        (!sight && !skill(u, "creep") &&
          neighbors(s.tiles, s.options.size, from).some((t) => {
            const e = occupancy.get(t.id);
            return (
              e &&
              e.owner !== u.owner &&
              !s.players[u.owner].peaceWith.includes(e.owner) &&
              isUnitVisible(s, e, u.owner)
            );
          })))
    )
      continue;
    for (const to of neighbors(s.tiles, s.options.size, from)) {
      if (known && !known.has(to.id)) continue;
      const occupant = sight ? undefined : occupancy.get(to.id);
      const friendly = occupant?.owner === u.owner;
      const occupied = occupant && isUnitVisible(s, occupant, u.owner);
      // Allies allow transit. Only a unit we command may swap places.
      if (occupied && !friendly && !skill(u, "creep") &&
          !s.players[u.owner].peaceWith.includes(occupant.owner)) continue;
      const step = movementCost(s, u, from, to, occupancy, sight ? budget - spent : undefined);
      let cost = spent + step;
      if (
        Number.isFinite(step) &&
        spent < budget &&
        (to.terrain === "forest" ||
          to.terrain === "mountain" ||
          afloat !== travelsByWater(u, to)) &&
        step >= budget
      )
        cost = budget;
      if (cost > budget || cost >= (costs.get(to.id) ?? Infinity)) continue;
      costs.set(to.id, cost);
      if (!sight) previous.set(to.id, id);
      if (cost < budget) queue.push(to.id);
      // Occupancy does not stop a route through a friendly unit. Ending there
      // is a swap only if both participants can make the direct step.
      const canSwap = friendly && id === start && hasMovementAllowance(occupant) &&
        movementCost(s, occupant, to, origin, occupancy) <= getMovement(s, occupant);
      // Invisible soldiers cannot disclose themselves by changing a route
      // or projecting control. An actual move may never finish on one.
      if ((!occupied && !(enforceHidden && occupant)) || canSwap) {
        if (firstOnly) return { start, reachable: [to.id], previous };
        result.add(to.id);
      }
    }
  }
  return { start, reachable: [...result], previous };
}
export function getReachableTiles(
  s: GameState,
  unitId: string,
  enforceHidden = false,
): number[] {
  return searchMovement(s, s.units.find((u) => u.id === unitId), enforceHidden).reachable;
}
/** Lowest-cost legal route, including both endpoints. A same-tile move,
 * unreachable destination or unavailable unit has no route. Hidden obstacles
 * follow the same visibility convention as getReachableTiles. */
export function getMovementPath(
  s: GameState,
  unitId: string,
  to: number,
  enforceHidden = false,
): number[] {
  if (!Number.isInteger(to) || !s.tiles[to]) return [];
  const unit = s.units.find((u) => u.id === unitId);
  const { start, reachable, previous } = searchMovement(s, unit, enforceHidden);
  if (start === null || !reachable.includes(to)) return [];
  // A cheaper detour may reach this tile on the way elsewhere; a swap still
  // uses the direct step from the actual starting position.
  if (s.units.some(other => other.owner === unit?.owner && tileAt(s, other).id === to)) return [start, to];
  const path = [to];
  let current = to;
  while (current !== start) {
    const parent = previous.get(current);
    if (parent === undefined) return [];
    path.push(parent);
    current = parent;
  }
  return path.reverse();
}
