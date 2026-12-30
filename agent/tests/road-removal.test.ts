import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { applyAction, canApplyAction, getAvailableActions, type GameState } from "../../src/game";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { SelectionControls } from "../../src/ui/SelectionControls";
import { addCity, addUnit, battlefield } from "./helpers";

function orders(game: GameState, tileId: number) {
  return renderToStaticMarkup(createElement(SelectionControls, {
    game, tileId, hasDestinations: false,
    onCommand() {}, onSelectCity() {}, onLocate() {}, onHero() {},
  }));
}

const remove = { type: "REMOVE_ROAD", tileId: 14 } as const;

it("removes only the road for free, including under a friendly unit and a building", () => {
  const game = battlefield();
  game.players[0].resources = 0;
  Object.assign(game.tiles[14], { building: "farm", road: true });
  addUnit(game, 0, "warrior", 2, 1);
  expect(getAvailableActions(game)).toContainEqual(remove);
  expect(orders(game, 14)).toContain("移除道路");
  expect(orders(game, 14)).toContain("拆除建筑");
  const { ok, state } = applyAction(game, remove);
  expect(ok).toBe(true);
  expect(state.players[0].resources).toBe(0);
  expect(state.tiles[14]).toEqual({ ...game.tiles[14], road: false });
  expect(state.units).toEqual(game.units);
  expect(canApplyAction(state, remove)).toBe(false);
  expect(orders(state, 14)).not.toContain("移除道路");
  expect(orders(state, 14)).toContain("道路，3 星");
});

it("tracks public roads across saves and defers to the territorial owner once claimed", () => {
  const game = battlefield();
  addUnit(game, 0, "warrior", 3, 2);
  const built = applyAction(game, { type: "ROAD", tileId: 15 }).state;
  const saved = deserializeGame(serializeGame(built));
  const action = { type: "REMOVE_ROAD", tileId: 15 } as const;
  expect(saved.tiles[15]).toMatchObject({ road: true, roadBuilder: 0, owner: null });
  expect(orders(saved, 15)).toContain("移除道路");
  const result = applyAction(saved, action);
  expect(result.ok).toBe(true);
  expect(result.state.tiles[15].roadBuilder).toBeUndefined();
  expect(result.state.players[0].resources).toBe(game.players[0].resources - 3);
  saved.tiles[15].owner = 1;
  expect(canApplyAction(saved, action)).toBe(false);
  saved.tiles[15].owner = null;
  saved.tiles[15].roadBuilder = 1;
  expect(canApplyAction(saved, action)).toBe(false);
  delete saved.tiles[15].roadBuilder;
  const legacy = deserializeGame(serializeGame(saved));
  expect(canApplyAction(legacy, action)).toBe(false);
  expect(orders(legacy, 15)).not.toContain("移除道路");
});

it("protects cities, ports, bridges, fogged and enemy-held tiles while allowing allies", () => {
  const game = battlefield();
  const tile = game.tiles[14];
  tile.road = true;
  for (const building of ["port", "bridge"] as const) {
    tile.building = building;
    expect(canApplyAction(game, remove)).toBe(false);
  }
  tile.building = null;
  game.tiles[13].road = true;
  expect(canApplyAction(game, { ...remove, tileId: 13 })).toBe(false);
  game.players[0].visible = [];
  expect(canApplyAction(game, remove)).toBe(false);
  game.players[0].visible.push(14);
  addUnit(game, 1, "warrior", 2, 1);
  expect(canApplyAction(game, remove)).toBe(false);
  expect(orders(game, 14)).not.toContain("移除道路");
  game.players[0].peaceWith.push(1);
  game.players[1].peaceWith.push(0);
  expect(canApplyAction(game, remove)).toBe(true);
  expect(orders(game, 14)).toContain("移除道路");
});

it("recalculates the connection bonus at both cities when removing the link", () => {
  const game = battlefield();
  const city = addCity(game, 3, 1, 0);
  const linked = applyAction(game, { type: "ROAD", tileId: 14 }).state;
  expect(linked.cities.find(c => c.id === city.id)?.connected).toBe(true);
  const { ok, state } = applyAction(linked, remove);
  expect(ok).toBe(true);
  expect(state.cities.find(c => c.id === city.id)?.connected).toBe(false);
  expect(state.cities.map(c => c.population)).toEqual(game.cities.map(c => c.population));
});
