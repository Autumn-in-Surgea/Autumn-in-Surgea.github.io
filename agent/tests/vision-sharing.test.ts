import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  applyAction, canApplyAction, chooseAiAction, getAvailableActions, getUnitSightTiles, isUnitVisible,
  runAiTurnDetailed, updateVisibility, type Action, type GameState,
} from "../../src/game";
import { observe } from "../../src/game/ai/knowledge";
import { visionSharingOrders } from "../../src/game/ai/diplomacy";
import { initializeContacts, remember, sharesVisionWith } from "../../src/game/rules/relations";
import { actionNotices } from "../../src/store/actionNotices";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { DiplomacyRow } from "../../src/ui/DiplomacyPanel";
import { addUnit, battlefield, newGame } from "./helpers";

const share = (targetPlayer: number, enabled = true) =>
  ({ type: "SET_VISION_SHARING", targetPlayer, enabled } as const);
const apply = (s: GameState, a: Action) => {
  const result = applyAction(s, a);
  expect(result.ok, result.error).toBe(true);
  return result.state;
};
const row = (game: GameState, busy = false) => renderToStaticMarkup(createElement(DiplomacyRow, {
  game, other: game.players[1], busy, onCommand() {},
}));
function treaty(s: GameState, a: number, b: number) {
  s.players[a].peaceWith.push(b);
  s.players[b].peaceWith.push(a);
  initializeContacts(s);
}

describe("bilateral control of unit sight", () => {
  it("requires a current partner and starts with sharing off, even on earlier saves", () => {
    const s = battlefield();
    expect(canApplyAction(s, share(1))).toBe(false);
    expect(row(s)).toMatch(/<button[^>]*disabled[^>]*>开放视野<\/button>/);
    treaty(s, 0, 1);
    const restored = deserializeGame(serializeGame(s));
    expect(sharesVisionWith(restored, 0, 1)).toBe(false);
    expect(getAvailableActions(restored)).toContainEqual(share(1));
    expect(canApplyAction(restored, share(0))).toBe(false);
    expect(canApplyAction(restored, share(2))).toBe(false);
    expect(canApplyAction(restored, share(1, false))).toBe(false);
    restored.players[1].eliminated = true;
    expect(canApplyAction(restored, share(1))).toBe(false);
  });

  it("shares each unit's current sight in one direction, leaving explored terrain on withdrawal", () => {
    const s = battlefield();
    treaty(s, 0, 1);
    const unit = addUnit(s, 0, "warrior", 4, 4);
    addUnit(s, 0, "warrior", 2, 8);
    addUnit(s, 1, "warrior", 8, 4);
    s.players[1].explored = [];
    updateVisibility(s);
    const old = 3 * 12 + 3, next = 4 * 12 + 6;
    const opened = apply(s, share(1));
    expect(s.players[1].visible).not.toContain(old);
    expect(sharesVisionWith(s, 0, 1)).toBe(false);
    expect(canApplyAction(opened, share(1))).toBe(false);
    expect(opened.players[1].visible).toEqual(expect.arrayContaining([old, 8 * 12 + 2]));
    expect(opened.players[1].visible).not.toContain(1 * 12 + 1);
    expect(opened.players[0].visible).not.toContain(4 * 12 + 8);
    expect(opened.events.some(e => e.player === 1 && e.message.includes("视野"))).toBe(true);
    const moved = apply(opened, { type: "MOVE", unitId: unit.id, to: 4 * 12 + 5 });
    const loaded = deserializeGame(serializeGame(moved));
    expect(loaded.players[1].visible).not.toContain(old);
    expect(loaded.players[1].visible).toContain(next);
    expect(getAvailableActions(loaded)).toContainEqual(share(1, false));
    const closed = apply(loaded, share(1, false));
    expect(closed.players[1].visible).not.toContain(next);
    expect(closed.players[1].explored).toEqual(expect.arrayContaining([old, next]));
  });

  it("shares the exploration square and road projection without extending sight around road endpoints", () => {
    const s = battlefield();
    treaty(s, 0, 1);
    const at = (x: number, y: number) => y * s.options.size + x;
    const rider = addUnit(s, 0, "rider", 3, 5);
    const coast = at(2, 6), end = at(7, 5), beyond = at(7, 6);
    s.tiles[coast].terrain = "shallow";
    for (let x = 3; x <= 7; x++) s.tiles[at(x, 5)].road = true;
    s.players[1].explored = [];
    updateVisibility(s);
    const before = s.players[1].visible;
    const sight = getUnitSightTiles(s, rider);
    expect(sight).toEqual(expect.arrayContaining([coast, end]));
    expect(sight).not.toContain(beyond);
    const opened = apply(s, share(1));
    expect(opened.players[1].explored).not.toContain(end);
    expect(opened.players[1].visible).not.toContain(end);
    opened.players[1].explored.push(...sight.filter(id => !opened.players[1].explored.includes(id)));
    opened.players[1].stats.explored = opened.players[1].explored.length;
    updateVisibility(opened);
    const expected = new Set([...before, ...sight]);
    expect(new Set(opened.players[1].visible)).toEqual(expected);
    opened.players[1].visible = [...before]; // A stale snapshot must recompute both sources.
    const restored = deserializeGame(serializeGame(opened));
    expect(new Set(restored.players[1].visible)).toEqual(expected);
    const closed = apply(restored, share(1, false));
    expect(closed.players[1].visible).toEqual(before);
    expect(closed.players[1].explored).toEqual(expect.arrayContaining([coast, end]));
    expect(closed.players[1].explored).not.toContain(beyond);
  });

  it("does not forward inherited or embassy sight, or expose a hidden enemy", () => {
    let s = newGame({ aiCount: 3, size: 24, mapType: "dryland" });
    for (const p of s.players) p.metPlayers = s.players.filter(q => q.id !== p.id).map(q => q.id);
    treaty(s, 0, 1);
    treaty(s, 1, 2);
    s.units = [];
    const spot = s.tiles.find(t => t.terrain === "plain" && t.x >= 1 && !t.cityId &&
      s.cities.every(c => Math.max(Math.abs(t.x - c.x), Math.abs(t.y - c.y)) > 3))!;
    const adjacent = s.tiles[spot.id - 1];
    adjacent.terrain = "plain";
    addUnit(s, 0, "warrior", spot.x, spot.y);
    const spy = addUnit(s, 3, "cloak", adjacent.x, adjacent.y);
    spy.hidden = true;
    s.players[0].embassies = [3];
    const embassy = s.cities.find(c => c.capitalOf === 3)!;
    const id = embassy.y * 24 + embassy.x;
    s = apply(s, share(1));
    s = apply({ ...s, currentPlayer: 1 }, share(2));
    expect(s.players[0].visible).toContain(id);
    expect(s.players[1].visible).not.toContain(id);
    expect(s.players[1].visible).toContain(adjacent.id);
    expect(isUnitVisible(s, spy, 1)).toBe(false);
    expect(s.players[2].visible).not.toContain(spot.id);
  });

  it("shows both directions, disables busy commands, and starts a new treaty with a clean slate", () => {
    let s = battlefield();
    treaty(s, 0, 1);
    expect(row(s)).toContain("共享视野");
    expect(row(s, true)).toMatch(/<button[^>]*disabled[^>]*>开放视野<\/button>/);
    s = apply(s, share(1));
    expect(actionNotices(s, apply(s, share(1, false)), share(1, false))).toEqual([]);
    expect(row(s)).toContain("我方已开放部队视野");
    expect(row(s)).toContain("停止共享");
    s = apply({ ...s, currentPlayer: 1 }, share(0));
    expect(row(s)).toContain("双方互享部队视野");
    s = apply({ ...s, currentPlayer: 0 }, share(1, false));
    expect(row(s)).toContain("对方已开放部队视野");
    s = apply(s, share(1));
    s = apply(s, { type: "BREAK_PEACE", targetPlayer: 1 });
    s = apply(s, { type: "PEACE", targetPlayer: 1 });
    s = apply({ ...s, currentPlayer: 1 }, { type: "PEACE", targetPlayer: 0 });
    expect(sharesVisionWith(s, 0, 1)).toBe(false);
    expect(sharesVisionWith(s, 1, 0)).toBe(false);
  });
});

describe("AI sight grants", () => {
  it.each(["easy", "normal", "hard"] as const)("uses one replayable grant and withdraws after trust falls (%s)", difficulty => {
    const s = battlefield();
    treaty(s, 0, 1);
    s.options.mode = "score";
    s.options.difficulty = difficulty;
    s.currentPlayer = 1;
    addUnit(s, 1, "warrior", 6, 6);
    remember(s, 1, 0).value = 83;
    expect(chooseAiAction(s)).toEqual(share(0));
    const result = runAiTurnDetailed(s, 5);
    expect(result.actions.filter(a => a.type === "SET_VISION_SHARING")).toEqual([share(0)]);
    expect(result.actions.reduce(apply, s)).toEqual(result.state);
    expect(sharesVisionWith(result.state, 0, 1)).toBe(false);
    const opened = apply(s, share(0));
    expect(visionSharingOrders(observe(opened))).toEqual([]);
    remember(opened, 1, 0).value = 40;
    const stop = runAiTurnDetailed(opened, 5);
    expect(stop.actions.filter(a => a.type === "SET_VISION_SHARING")).toEqual([share(0, false)]);
  });

  it("reciprocates a friendly partner but withdraws in a conquest standoff", () => {
    const s = battlefield();
    treaty(s, 0, 1);
    s.options.mode = "score";
    remember(s, 1, 0).value = 61;
    expect(visionSharingOrders(observe({ ...s, currentPlayer: 1 }))).toEqual([]);
    const ally = { ...apply(s, share(1)), currentPlayer: 1 };
    expect(visionSharingOrders(observe(ally))).toEqual([share(0)]);
    const both = apply(ally, share(0));
    both.options.mode = "conquest";
    expect(visionSharingOrders(observe(both))).toEqual([share(0, false)]);
  });
});
