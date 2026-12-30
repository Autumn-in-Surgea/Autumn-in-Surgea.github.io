import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  applyAction, canApplyAction, getAvailableActions, getMovementPath, getReachableTiles, getUnitSightTiles,
  isTerritoryResourceAvailable, type Action, type GameState,
} from "../../src/game";
import { grantsPassage, initializeContacts, sharesVisionWith } from "../../src/game/rules/relations";
import { actionNotices } from "../../src/store/actionNotices";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { DiplomacyRow } from "../../src/ui/DiplomacyPanel";
import { SelectionControls } from "../../src/ui/SelectionControls";
import { addCity, addUnit, battlefield } from "./helpers";

const at = (x: number, y: number) => x + 12 * y;
const passage = (targetPlayer: number, enabled: boolean) =>
  ({ type: "SET_PASSAGE", targetPlayer, enabled } as const);
function apply(s: GameState, action: Action) {
  const result = applyAction(s, action);
  expect(result.ok, result.error).toBe(true);
  return result.state;
}
function partners() {
  const s = battlefield();
  s.players[0].peaceWith = [1];
  s.players[1].peaceWith = [0];
  initializeContacts(s);
  return s;
}
function closedByPartner(s: GameState) {
  return { ...apply({ ...s, currentPlayer: 1 }, passage(0, false)), currentPlayer: 0 };
}
function row(game: GameState, busy = false) {
  return renderToStaticMarkup(createElement(DiplomacyRow, { game, other: game.players[1], busy, onCommand() {} }));
}

describe("directed treaty passage", () => {
  it("requires a current treaty, starts open in old saves, and rejects invalid or duplicate commands", () => {
    const s = battlefield();
    expect(canApplyAction(s, passage(1, false))).toBe(false);
    expect(row(s)).toMatch(/<button[^>]*disabled[^>]*>给予通行权<\/button>/);
    const restored = deserializeGame(serializeGame(partners()));
    expect(grantsPassage(restored, 0, 1)).toBe(true);
    expect(grantsPassage(restored, 1, 0)).toBe(true);
    expect(getAvailableActions(restored)).toContainEqual(passage(1, false));
    expect(canApplyAction(restored, passage(1, true))).toBe(false);
    expect(canApplyAction(restored, passage(0, false))).toBe(false);
    expect(canApplyAction(restored, passage(2, false))).toBe(false);
    restored.players[1].eliminated = true;
    expect(canApplyAction(restored, passage(1, false))).toBe(false);
  });

  it("shows who grants passage, persists each grant separately and resets both on a new treaty", () => {
    const s = apply(partners(), { type: "SET_VISION_SHARING", targetPlayer: 1, enabled: true });
    expect(row(s)).toMatch(/<button[^>]*>收回通行权<\/button>/);
    expect(row(s, true)).toMatch(/<button[^>]*disabled[^>]*>收回通行权<\/button>/);
    const closed = apply(s, passage(1, false));
    expect(actionNotices(s, closed, passage(1, false))).toEqual([]);
    expect(row(closed)).toMatch(/<button[^>]*>给予通行权<\/button>/);
    expect(closed.events.at(-1)).toMatchObject({ player: 1, message: expect.stringContaining("收回了通行权") });
    let saved = deserializeGame(serializeGame(closed));
    expect(grantsPassage(s, 0, 1)).toBe(true);
    expect(grantsPassage(saved, 0, 1)).toBe(false);
    expect(grantsPassage(saved, 1, 0)).toBe(true);
    expect(sharesVisionWith(saved, 0, 1)).toBe(true);
    expect(row(saved)).toContain("对方允许我军通行");
    expect(row(saved)).toMatch(/<button[^>]*>给予通行权<\/button>/);
    expect(getAvailableActions(saved)).toContainEqual(passage(1, true));
    saved = closedByPartner(saved);
    expect(row(saved)).toContain("双方已关闭边境与港口");
    saved = apply(saved, { type: "BREAK_PEACE", targetPlayer: 1 });
    expect(saved.players[0].relations?.[1].passageClosed).toBeUndefined();
    expect(saved.players[1].relations?.[0].passageClosed).toBeUndefined();
    saved = apply(saved, { type: "PEACE", targetPlayer: 1 });
    saved = apply({ ...saved, currentPlayer: 1 }, { type: "PEACE", targetPlayer: 0 });
    expect(grantsPassage(saved, 0, 1)).toBe(true);
    expect(grantsPassage(saved, 1, 0)).toBe(true);
  });

  it("allows development under a partner even after withdrawing its right to enter", () => {
    const s = partners();
    const tileId = at(2, 1);
    s.tiles[tileId].resource = "crop";
    const ally = addUnit(s, 1, "warrior", 2, 1);
    const game = apply(s, passage(1, false));
    expect(isTerritoryResourceAvailable(game, game.tiles[tileId], 0)).toBe(true);
    const controls = renderToStaticMarkup(createElement(SelectionControls, {
      game, unit: ally, tileId, hasDestinations: false,
      onCommand() {}, onSelectCity() {}, onLocate() {}, onHero() {},
    }));
    expect(controls).toContain('aria-label="农场');
    const built = apply(game, { type: "BUILD", tileId, building: "farm" });
    expect(built.units).toContainEqual(ally);
    expect(built.tiles[tileId].building).toBe("farm");
    expect(canApplyAction(built, { type: "ROAD", tileId })).toBe(true);
  });

  it.each(["rider", "cloak", "scout", "bomber"] as const)("blocks %s on the border and beyond, even when the destination is neutral", type => {
    const s = partners();
    const naval = type === "scout" || type === "bomber";
    const unit = addUnit(s, 0, type, 4, 4);
    for (const t of s.tiles) {
      if (t.x === 5) t.owner = 1;
      if (naval && !t.cityId) t.terrain = "shallow";
      if (!naval && t.y === 4) t.road = true;
    }
    const border = at(5, 4), beyond = at(6, 4);
    expect(getReachableTiles(s, unit.id)).toContain(beyond);
    const closed = closedByPartner(s);
    expect(getReachableTiles(closed, unit.id)).not.toContain(border);
    expect(getMovementPath(closed, unit.id, beyond)).toEqual([]);
    expect(canApplyAction(closed, { type: "MOVE", unitId: unit.id, to: beyond })).toBe(false);
    if (type === "rider") {
      expect(getUnitSightTiles(closed, unit)).toContain(border); // direct survey
      expect(getUnitSightTiles(closed, unit)).not.toContain(beyond); // movement projection
    }
    const open = apply({ ...closed, currentPlayer: 1 }, passage(0, true));
    expect(getReachableTiles({ ...open, currentPlayer: 0 }, unit.id)).toContain(beyond);
  });

  it("requires permission for embarking, new refits, landing and bridge crossing, never for a hostile advance", () => {
    const s = partners();
    const unit = addUnit(s, 0, "warrior", 8, 10);
    const port = at(9, 10), bridge = at(9, 9), coast = at(9, 11);
    Object.assign(s.tiles[port], { terrain: "shallow", building: "port" });
    Object.assign(s.tiles[bridge], { terrain: "shallow", building: "bridge" });
    expect(getReachableTiles(s, unit.id)).toContain(bridge);
    const closed = closedByPartner(s);
    expect(getReachableTiles(closed, unit.id)).not.toContain(bridge);
    expect(getReachableTiles(closed, unit.id)).not.toContain(port);
    const boarded = apply(s, { type: "MOVE", unitId: unit.id, to: port });
    expect(boarded.units[0].type).toBe("raft");
    boarded.units[0].moved = boarded.units[0].attacked = false;
    const refit = { type: "UPGRADE_NAVAL", unitId: unit.id, unitType: "scout" } as const;
    expect(canApplyAction(boarded, refit)).toBe(true);
    expect(getReachableTiles(boarded, unit.id)).toContain(coast);
    expect(getReachableTiles(boarded, unit.id)).not.toContain(at(10, 10)); // ally's city
    const revoked = closedByPartner(boarded);
    expect(canApplyAction(revoked, refit)).toBe(false);
    expect(getReachableTiles(revoked, unit.id)).not.toContain(coast);
    expect(getReachableTiles(revoked, unit.id)).toContain(at(8, 10));
    const broken = apply({ ...closed, currentPlayer: 1 }, { type: "BREAK_PEACE", targetPlayer: 0 });
    expect(getReachableTiles({ ...broken, currentPlayer: 0 }, unit.id)).toContain(coast);
  });

  it("allows a detour around a blocked exit and keeps the new route in sight", () => {
    const s = partners();
    for (const tile of s.tiles) if (!tile.cityId) tile.terrain = "deep";
    for (let x = 2; x < 9; x++)
      Object.assign(s.tiles[at(x, 5)], { terrain: "plain", owner: x === 2 || x === 8 ? null : 1 });
    const rider = addUnit(s, 0, "rider", 3, 5);
    addUnit(s, 1, "warrior", 2, 5);
    const closed = closedByPartner(s);
    expect(getMovementPath(closed, rider.id, at(5, 5))).toEqual([at(3, 5), at(4, 5), at(5, 5)]);
    expect(closed.players[0].visible).toContain(at(5, 5));
    expect(getUnitSightTiles(closed, rider)).toContain(at(5, 5));
    closed.units.pop();
    expect(getReachableTiles(closed, rider.id)).toEqual([at(2, 5)]);
  });

  it("honours an already paid refit when the port closes and allows cancellation", () => {
    const s = partners();
    s.options.quickMode = false;
    const port = at(9, 10);
    Object.assign(s.tiles[port], { terrain: "shallow", building: "port" });
    const raft = addUnit(s, 0, "raft", 9, 10);
    raft.carried = { type: "warrior", maxHp: 10, veteran: false, kills: 0 };
    const order = apply(s, { type: "UPGRADE_NAVAL", unitId: raft.id, unitType: "rammer" });
    const closed = closedByPartner(order);
    expect(canApplyAction(closed, { type: "UPGRADE_NAVAL", unitId: raft.id, unitType: "scout" })).toBe(false);
    expect(canApplyAction(closed, { type: "CANCEL_NAVAL_UPGRADE", unitId: raft.id })).toBe(true);
    const delivered = apply(apply(closed, { type: "END_TURN" }), { type: "END_TURN" });
    expect(delivered.units[0].type).toBe("rammer");
    expect(getReachableTiles(delivered, raft.id)).toContain(at(8, 10));
  });

  it("retains hostile zones of control and disallows an automatic advance in a closed country", () => {
    const s = partners();
    s.players.push({ ...structuredClone(s.players[1]), id: 2, peaceWith: [], metPlayers: [0, 1] });
    addCity(s, 1, 10, 2);
    for (const tile of s.tiles) if (!tile.cityId) tile.terrain = "deep";
    for (let x = 3; x <= 7; x++)
      Object.assign(s.tiles[at(x, 5)], { terrain: "plain", owner: x === 7 ? null : 1 });
    Object.assign(s.tiles[at(5, 4)], { terrain: "plain", owner: 1 });
    const rider = addUnit(s, 0, "rider", 3, 5);
    const enemy = addUnit(s, 2, "warrior", 5, 4);
    enemy.hp = 1;
    const closed = closedByPartner(s);
    expect(getReachableTiles(closed, rider.id)).toEqual([at(4, 5)]);
    const next = apply(closed, { type: "MOVE", unitId: rider.id, to: at(4, 5) });
    const fight = apply(next, { type: "ATTACK", unitId: rider.id, targetId: enemy.id });
    expect(fight.units).toHaveLength(1);
    expect(fight.units[0]).toMatchObject({ x: 4, y: 5 });
  });

  it("allows a multi-turn withdrawal around a city, mountain and coast without further penetration or re-entry", () => {
    const s = partners();
    addCity(s, 5, 5, 1);
    const rider = addUnit(s, 0, "rider", 4, 5);
    s.players[0].technologies = s.players[0].technologies.filter(t => t !== "climbing");
    for (const t of s.tiles) if (!t.cityId) t.terrain = "deep";
    const path = [at(4, 5), at(4, 6), at(5, 7), at(6, 7), at(7, 6), at(8, 5)];
    for (const id of [...path, at(4, 4)]) Object.assign(s.tiles[id], { owner: 1, terrain: "plain" });
    s.tiles[at(5, 6)].terrain = "mountain";
    s.tiles[path.at(-1)!].owner = null;
    let closed = closedByPartner(s);
    expect(getMovementPath(closed, rider.id, path[2])).toEqual(path.slice(0, 3));
    expect(getReachableTiles(closed, rider.id)).not.toContain(at(4, 4));
    for (const to of [path[2], path[4], path[5]]) {
      closed = apply(closed, { type: "MOVE", unitId: rider.id, to });
      closed.units[0].moved = false;
    }
    expect(getReachableTiles(closed, rider.id)).not.toContain(path[4]);
  });
});
