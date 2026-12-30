import { UNITS } from "../data/config";
import { isWater, neighbors } from "../map/generate";
import { heroMoveBonus } from "../story/heroes";
import type { GameState, Player, Tile, Unit, UnitSkill } from "../types";
import { holdsRoad, roadOccupier } from "./roadAccess";
import { grantsPassage, hostilitiesBlocked } from "./relations";
import { isUnitVisible } from "./unitVisibility";

const tileAt = (s: GameState, u: Unit) => s.tiles[u.y * s.options.size + u.x];
const skill = (u: Unit, id: UnitSkill) => UNITS[u.type].skills.includes(id);

export function getMovement(s: GameState, u: Unit): number {
  return UNITS[u.type].movement + heroMoveBonus(s, u, skill(u, "water"));
}

export const roadTile = (t: Tile) => t.road || !!t.cityId || t.building === "bridge";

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
  return controller === owner || grantsPassage(s, controller, owner);
}

function closedBorder(s: GameState, visitor: number, host: number | null): boolean {
  return host !== null && host !== visitor && s.players[visitor].peaceWith.includes(host) &&
    !grantsPassage(s, host, visitor);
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
  // No entry, even on water or for infiltrators. A unit already inside may
  // follow the withdrawal paths computed below, without a road discount.
  const closed = closedBorder(s, u.owner, to.owner);
  if (closed && (from.owner !== to.owner || to.building === "port")) return Infinity;
  if (to.terrain === "mountain" && !p.technologies.includes("climbing")) return Infinity;
  const targetCity = to.cityId
    ? s.cities.find((c) => c.id === to.cityId)
    : undefined;
  if (
    targetCity?.owner !== null &&
    targetCity?.owner !== undefined &&
    targetCity.owner !== u.owner &&
    (hostilitiesBlocked(s, u.owner, targetCity.owner) || skill(u, "infiltrate"))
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
      (to.owner !== u.owner && (to.owner === null || !grantsPassage(s, to.owner, u.owner))) ||
      !p.technologies.includes("fishing")
    )
      return Infinity;
    return getMovement(s, u);
  }
  if (skill(u, "creep")) return 1;
  if (!closed && hasRoadAccess(s, u.owner, from, to, occupancy, sightRemaining)) return 0.5;
  return to.terrain === "forest" || to.terrain === "mountain"
    ? getMovement(s, u)
    : 1;
}

/** A push or automatic advance cannot be used to move deeper into a country
 * that has closed its border. The retreat exception is for walking out. */
export function canMoveByEffect(s: GameState, unit: Unit, to: Tile) {
  return !closedBorder(s, unit.owner, to.owner) &&
    Number.isFinite(movementCost(s, unit, tileAt(s, unit), to));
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
  for (const unit of s.units) {
    if (unit.owner !== owner && !grantsPassage(s, unit.owner, owner)) continue;
    const tile = tileAt(s, unit);
    // Neutral roads cannot be captured to claim the next foreign stretch.
    if (tile.owner !== null && holdsRoad(s, tile, unit)) claims.set(tile.id, unit);
  }
  return claims;
}

/** After a partner closes its border a visitor can take multiple turns to
 * leave. Work backwards from reachable exits, keeping equally short options.
 * Use a chart edge only when no exit has yet been surveyed. */
function withdrawalDistances(
  s: GameState, unit: Unit, origin: Tile, known: ReadonlySet<number> | undefined,
  occupancy: ReadonlyMap<number, Unit>,
) {
  // A landing is one-way. After disembarking there is no access to another
  // closed port, so a coastal exit must also be reachable by the passenger.
  const passenger = unit.carried && { ...unit, type: unit.carried.type };
  const travelerAt = (at: Tile) => passenger && !isWater(at) ? passenger : unit;
  const inside = [origin], seen = new Set([origin.id]);
  const exits: Tile[] = [], frontier: Tile[] = [];
  for (const tile of inside) {
    let exit = false, edge = false;
    const traveler = travelerAt(tile);
    for (const next of neighbors(s.tiles, s.options.size, tile)) {
      if (seen.has(next.id)) continue;
      if (known && !known.has(next.id)) { edge = true; continue; }
      const step = movementCost(s, traveler, tile, next, occupancy);
      if (!Number.isFinite(step)) continue;
      const guard = occupancy.get(next.id);
      const occupied = guard && isUnitVisible(s, guard, unit.owner);
      if (next.owner !== origin.owner) {
        if (!occupied) exit = true;
        continue;
      }
      if (occupied && (step >= getMovement(s, traveler) ||
          (guard.owner !== unit.owner && !s.players[unit.owner].peaceWith.includes(guard.owner) &&
            !skill(traveler, "creep")))) continue;
      seen.add(next.id);
      inside.push(next);
    }
    if (exit) exits.push(tile);
    else if (edge) frontier.push(tile);
  }
  const queue = exits.length ? exits : frontier;
  const distance = new Map(queue.map(tile => [tile.id, 0]));
  for (const tile of queue) {
    for (const next of neighbors(s.tiles, s.options.size, tile)) {
      if (!seen.has(next.id) || distance.has(next.id) ||
          !Number.isFinite(movementCost(s, travelerAt(next), next, tile, occupancy))) continue;
      distance.set(next.id, distance.get(tile.id)! + 1);
      queue.push(next);
    }
  }
  return distance;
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
  // A guard can force a different exit. Ideal sight must include alternate
  // retreat routes through charted terrain without inspecting hidden units.
  const withdrawal = !sight && closedBorder(s, u.owner, origin.owner)
    ? withdrawalDistances(s, u, origin, known, occupancy) : undefined;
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
      // Even the fastest road step costs half a point. Skip dominated
      // routes before resolving control, visibility and terrain.
      const prior = costs.get(to.id) ?? Infinity;
      if (prior <= spent + 0.5) continue;
      if (withdrawal && to.owner === origin.owner &&
          (withdrawal.get(to.id) ?? Infinity) >= (withdrawal.get(id) ?? 0)) continue;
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
      if (cost > budget || cost >= prior) continue;
      costs.set(to.id, cost);
      if (!sight) previous.set(to.id, id);
      if (cost < budget) queue.push(to.id);
      // Occupancy does not stop a route through a friendly unit. Ending there
      // is a swap only if both participants can make the direct step.
      const canSwap = friendly && !withdrawal && id === start && hasMovementAllowance(occupant) &&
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
