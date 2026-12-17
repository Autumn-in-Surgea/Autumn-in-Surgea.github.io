import { describe, expect, it } from "vitest";
import {
  applyAction, getAvailableActions, getMovementPath, getReachableTiles, movementCost, validateAction,
  type GameState,
} from "../../src/game";
import { observe } from "../../src/game/ai/knowledge";
import { navigationField } from "../../src/game/ai/navigation";
import { roadOccupier } from "../../src/game/rules/roadAccess";
import { createCampaign } from "../../src/game/story/campaign";
import { addCity, addUnit, battlefield } from "./helpers";

const road = (s: GameState, x: number) => s.tiles[4 * s.options.size + x];

function corridor() {
  const s = battlefield();
  s.options.scenario = "story";
  s.players.push({ ...structuredClone(s.players[1]), id: 2 });
  addCity(s, 1, 10, 2);
  s.story = createCampaign(s);
  for (let x = 2; x <= 8; x++) Object.assign(road(s, x), { owner: 1, road: true });
  return s;
}

function peace(s: GameState, a: number, b: number) {
  s.players[a].peaceWith.push(b);
  s.players[b].peaceWith.push(a);
}

describe("story road occupation", () => {
  it("halves the step off a held tile but never projects a moving unit onto the next empty road", () => {
    const s = corridor();
    const rider = addUnit(s, 0, "rider", 3, 4);
    const [before, start, next, beyond, far] = [2, 3, 4, 5, 6].map(x => road(s, x));
    expect(roadOccupier(s, start)).toBe(0);
    expect(movementCost(s, rider, before, start)).toBe(.5);
    expect(movementCost(s, rider, start, next)).toBe(.5);
    expect(movementCost(s, rider, next, beyond)).toBe(1);
    expect(getReachableTiles(s, rider.id)).toContain(beyond.id);
    expect(getReachableTiles(s, rider.id)).not.toContain(far.id);
    const result = applyAction(s, { type: "MOVE", unitId: rider.id, to: next.id });
    expect(result.ok, result.error).toBe(true);
    const after = result.state;
    expect(roadOccupier(after, road(after, 3))).toBeNull();
    expect(roadOccupier(after, road(after, 4))).toBe(0);
    expect(movementCost(after, after.units[0], road(after, 2), road(after, 3))).toBe(1);
    expect(after.tiles[start.id]).toMatchObject({ owner: 1, road: true });
    expect(roadOccupier(s, start)).toBe(0);
  });

  it.each(["road", "bridge"] as const)("routes through a teammate on an occupied %s for preview, AI and execution", kind => {
    const s = corridor(), [start, held, end] = [3, 4, 5].map(x => road(s, x));
    start.owner = 0;
    if (kind === "bridge") Object.assign(held, { road: false, terrain: "shallow", building: "bridge" });
    const mover = addUnit(s, 0, "warrior", 3, 4), guard = addUnit(s, 0, "warrior", 4, 4);
    expect(getMovementPath(s, mover.id, held.id)).toEqual([start.id, held.id]);
    const swap = applyAction(s, { type: "MOVE", unitId: mover.id, to: held.id });
    expect(swap.ok, swap.error).toBe(true);
    expect(swap.state.units.map(u => u.x)).toEqual([4, 3]);
    guard.moved = true;
    const move = { type: "MOVE", unitId: mover.id, to: end.id } as const;
    expect(getReachableTiles(s, mover.id)).not.toContain(held.id);
    expect(getMovementPath(s, mover.id, end.id)).toEqual([start.id, held.id, end.id]);
    expect(getMovementPath(s, mover.id, end.id, true)).toEqual([start.id, held.id, end.id]);
    expect(getAvailableActions(s)).toContainEqual(move);
    const goal = { ...s.cities[0], x: end.x, y: end.y };
    expect(navigationField(s, observe(s), mover, goal).get(start.id)).toBe(1);
    const result = applyAction(s, move);
    expect(result.ok, result.error).toBe(true);
    expect(result.state.units[0]).toMatchObject({ type: "warrior", x: 5, y: 4 });
    addUnit(s, 1, "warrior", 4, 3);
    expect(getMovementPath(s, mover.id, end.id)).toEqual([]);
  });

  it("lets a treaty partner pass the occupier without swapping and restores the road when the owner signs peace", () => {
    const s = corridor(), [start, held, end] = [3, 4, 5].map(x => road(s, x));
    start.owner = 0;
    const mover = addUnit(s, 0, "warrior", 3, 4);
    const guest = addUnit(s, 2, "warrior", 4, 4);
    expect(movementCost(s, mover, start, held)).toBe(1);
    expect(getMovementPath(s, mover.id, end.id)).toEqual([]);
    peace(s, 0, 2);
    expect(roadOccupier(s, held)).toBe(2);
    expect(getMovementPath(s, mover.id, held.id)).toEqual([]);
    expect(getMovementPath(s, mover.id, end.id)).toEqual([start.id, held.id, end.id]);
    const move = applyAction(s, { type: "MOVE", unitId: mover.id, to: end.id });
    expect(move.ok, move.error).toBe(true);
    expect(move.state.units.find(u => u.id === guest.id)).toMatchObject({ x: 4, moved: false });
    peace(s, 1, 2);
    expect(roadOccupier(s, held)).toBeNull();
    expect(movementCost(s, mover, start, held)).toBe(1);
    expect(movementCost(s, guest, held, end)).toBe(.5);
  });

  it("boards a ship when departing the bridge deck for a port", () => {
    const s = corridor(), [deck, port] = [3, 4].map(x => road(s, x));
    Object.assign(deck, { road: false, terrain: "shallow", building: "bridge" });
    Object.assign(port, { road: false, owner: 0, terrain: "shallow", building: "port" });
    const mover = addUnit(s, 0, "warrior", 3, 4);
    expect(roadOccupier(s, deck)).toBe(0);
    const move = applyAction(s, { type: "MOVE", unitId: mover.id, to: port.id });
    expect(move.ok, move.error).toBe(true);
    expect(move.state.units[0]).toMatchObject({ x: 4, type: "raft", carried: { type: "warrior" } });
    expect(roadOccupier(move.state, deck)).toBeNull();
  });

  it("allows ships under an allied bridge guard with no road discount or stacking", () => {
    const s = corridor(), [start, held, end] = [3, 4, 5].map(x => road(s, x));
    for (const tile of [start, held, end]) Object.assign(tile, { road: false, terrain: "shallow", building: "bridge" });
    const mover = addUnit(s, 0, "scout", 3, 4);
    expect(movementCost(s, mover, start, held)).toBe(1);
    expect(getMovementPath(s, mover.id, end.id)).toEqual([start.id, held.id, end.id]);
    addUnit(s, 2, "warrior", 4, 4);
    peace(s, 0, 2);
    expect(getMovementPath(s, mover.id, end.id)).toEqual([start.id, held.id, end.id]);
    expect(getMovementPath(s, mover.id, held.id)).toEqual([]);
  });

  it("does not expose hidden or unseen troops and excludes unpaid units from road claims", () => {
    const s = corridor(), [start, held, end] = [3, 4, 5].map(x => road(s, x));
    start.owner = held.owner = end.owner = 0;
    const mover = addUnit(s, 0, "warrior", 3, 4);
    const before = getReachableTiles(s, mover.id);
    const guard = addUnit(s, 1, "cloak", 4, 4);
    guard.hidden = true;
    expect(roadOccupier(s, held)).toBeNull();
    expect(roadOccupier(s, held, 1)).toBeNull();
    expect(getReachableTiles(s, mover.id)).toEqual(before);
    expect(getMovementPath(observe(s).view, mover.id, end.id)).toEqual([start.id, held.id, end.id]);
    expect(validateAction(s, { type: "MOVE", unitId: mover.id, to: held.id })).not.toBeNull();
    const revealed = applyAction(s, { type: "MOVE", unitId: mover.id, to: held.id }).state;
    expect(roadOccupier(revealed, held)).toBe(1);
    expect(movementCost(revealed, mover, start, held)).toBe(1);
    guard.hidden = false;
    s.players[0].visible = s.players[0].visible.filter(id => id !== held.id);
    expect(roadOccupier(s, held)).toBeNull();
    expect(getReachableTiles(s, mover.id)).toEqual(before);
    expect(roadOccupier(s, held, 1)).toBe(1);
    for (const status of ["suspended", "reactivation"] as const) {
      guard.upkeep = status;
      expect(roadOccupier(s, held, 1)).toBeNull();
    }
  });

  it("keeps ordinary road prices, neutral roads, off-road movement and siege rules separate", () => {
    const s = corridor(), [start, next] = [3, 4].map(x => road(s, x));
    const mover = addUnit(s, 0, "warrior", 3, 4);
    start.owner = 0;
    expect(movementCost(s, mover, start, next)).toBe(1);
    start.owner = null;
    expect(roadOccupier(s, start)).toBeNull();
    expect(movementCost(s, mover, start, next)).toBe(1);
    start.owner = 1;
    next.owner = null;
    expect(movementCost(s, mover, start, next)).toBe(.5);
    next.owner = 1;
    next.road = false;
    expect(movementCost(s, mover, start, next)).toBe(1);
    next.road = true;
    addCity(s, 4, 4, 1);
    expect(movementCost(s, mover, start, next)).toBe(1);
    addUnit(s, 0, "warrior", 4, 4);
    expect(roadOccupier(s, next)).toBeNull();
    peace(s, 0, 1);
    expect(movementCost(s, mover, start, next)).toBe(Infinity);
  });

  it.each(["free", "fair"] as const)("grants the occupier the same movement bonus in %s games", scenario => {
    const s = battlefield();
    s.options.scenario = scenario;
    const mover = addUnit(s, 0, "warrior", 3, 4);
    const [start, end] = [3, 4].map(x => Object.assign(road(s, x), { owner: 1, road: true }));
    expect(roadOccupier(s, start)).toBe(0);
    expect(movementCost(s, mover, start, end)).toBe(.5);
    peace(s, 0, 1);
    expect(roadOccupier(s, start)).toBeNull();
    expect(movementCost(s, mover, start, end)).toBe(.5);
  });
});
