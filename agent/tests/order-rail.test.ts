import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { applyAction, UNITS, type City, type GameState, type Unit } from "../../src/game";
import { NATIONS } from "../../src/nations/registry";
import { SelectionControls } from "../../src/ui/SelectionControls";
import { rosterColumns, rosterRows, rosterSlots } from "../../src/ui/roster";
import { addUnit, battlefield } from "./helpers";

function orders(game: GameState, tileId: number, city?: City, unit?: Unit, target?: Unit) {
  return renderToStaticMarkup(createElement(SelectionControls, {
    game, city, unit, target, tileId, hasDestinations: false,
    onCommand() {}, onSelectCity() {}, onLocate() {}, onHero() {},
  }));
}

it("quotes the same industry level before building and in the selected tile, including a lost supply", () => {
  const game = battlefield();
  for (const id of [1, 2, 12]) Object.assign(game.tiles[id], { terrain: "mountain", building: "mine" });
  const plot = 14;
  Object.assign(game.tiles[26], { terrain: "mountain", building: "mine" });
  expect(orders(game, plot)).toContain("工厂，5 星，3 级 · 发展度 +6");
  game.tiles[plot].building = "factory";
  expect(orders(game, plot)).toContain("工厂 3 级");
  expect(orders(game, plot)).toContain("发展度</dt><dd>+6");
  expect(orders(game, 25)).toContain("新城，5 星，3 级 · +3 星/回合");
  game.tiles[25].building = "town";
  expect(orders(game, 25)).toContain("新城 3 级");
  for (const id of [1, 2, 26]) game.tiles[id].building = null;
  expect(orders(game, plot)).toContain("工厂 0 级");
  expect(orders(game, 25)).toContain("新城 0 级");
  expect(orders(game, 25)).toContain("税收</dt><dd>+0 星/回合");
});

it("只列出地块可以放置的建筑，隐藏缺少前置、地形不符或本城已有的唯一建筑", () => {
  const game = battlefield();
  const plot = 14;
  expect(orders(game, plot)).not.toMatch(/工厂|谷仓|新城/);
  for (const [source, building, label] of [
    ["mine", "factory", "工厂"], ["farm", "granary", "谷仓"], ["factory", "town", "新城"],
  ] as const) {
    game.tiles[1].building = source;
    expect(orders(game, plot)).toContain(label + "，5 星");
    game.tiles[12].building = building;
    expect(orders(game, plot)).not.toContain(label + "，5 星");
    game.tiles[12].building = null;
  }
  game.tiles[plot].terrain = "shallow";
  expect(orders(game, plot)).toMatch(/发展度 \+1[^>]*桥梁，5 星/);
  for (const id of [3, 15, 26, 27]) game.tiles[id].terrain = "deep";
  expect(orders(game, plot)).not.toContain("桥梁，");
  game.players[0].resources = 0;
  expect(orders(game, plot)).toContain("港口，7 星");
});

it("gives each available recruit a unique portrait in the player's national colours", () => {
  expect(new Set(Object.keys(rosterSlots))).toEqual(new Set(Object.keys(UNITS)));
  expect(Object.values(rosterSlots).sort((a,b) => a-b)).toEqual(
    Array.from({ length: rosterColumns * rosterRows }, (_, index) => index),
  );
  const game = battlefield(), city = game.cities[0];
  const custom = orders(game, 13, city);
  expect(custom).toContain("unit-enamel");
  expect(custom).toContain("enamel.webp");
  for (const nation of NATIONS) {
    game.players[0].civilization = nation.id;
    const html = orders(game, 13, city);
    expect(html).toContain(nation.id + ".webp");
    expect(html).not.toContain("unit-enamel");
    for (const def of Object.values(UNITS).filter(d => d.trainable)) {
      expect(html).toContain(`data-piece="${def.id}"`);
      expect(html).toContain(def.description);
    }
  }
});

it("shows the upgrade queue first and keeps training available on the neighbouring tab", () => {
  const game = battlefield(), city = game.cities[0];
  city.level = 5;
  city.pendingRewardLevels = [5];
  const html = orders(game, 13, city);
  expect(html).toContain("5 级奖励");
  expect(html).toContain('data-piece="giant"');
  expect(html).toContain("招募");
  expect(html).not.toContain('data-piece="warrior"');
  city.pendingRewardLevels = [];
  expect(orders(game, 13, city)).toContain('data-piece="warrior"');
});

it("does not disclose enemy portraits through target previews after losing sight", () => {
  const game = battlefield();
  const ally = addUnit(game, 0, "warrior", 2, 1);
  const rival = addUnit(game, 1, "rider", 3, 1);
  const combat = orders(game, 14, undefined, ally, rival);
  expect(combat).toContain('data-piece="rider"');
  expect(combat.match(/hud-combat-meter/g)).toHaveLength(2);
  expect(combat).not.toContain("解散");
  game.players[0].visible = [14];
  const hidden = orders(game, 14, undefined, ally, rival);
  expect(hidden).toContain('data-piece="warrior"');
  expect(hidden).not.toContain('data-piece="rider"');
});

it("keeps wounded passengers' health in naval refit previews ahead of the disband action", () => {
  const game = battlefield();
  const raft = addUnit(game, 0, "raft", 2, 1);
  raft.maxHp = 15;
  raft.hp = 8;
  game.tiles[14].terrain = "shallow";
  const html = orders(game, 14, undefined, raft);
  expect(html.match(/生命 8\/15/g)).toHaveLength(3);
  expect(html).toMatch(/data-piece="scout".*data-piece="bomber".*解散/s);
});

it("shows the original passenger after the current ship name before and after a refit", () => {
  const start = battlefield();
  const artillery = addUnit(start, 0, "catapult", 1, 1);
  Object.assign(start.tiles[14], { terrain: "shallow", building: "port" });
  const game = applyAction(start, { type: "MOVE", unitId: artillery.id, to: 14 }).state;
  const raft = game.units[0];
  expect(orders(game, 14, undefined, raft)).toContain('class="hud-selection-title">木筏（炮兵）<');
  raft.navalTraining = { unitType: "bomber", orderedRound: 1, readyRound: 4, paidStars: UNITS.bomber.cost };
  expect(orders(game, 14, undefined, raft)).toContain('class="hud-selection-title">木筏（炮兵）<');
  delete raft.navalTraining;
  raft.type = "bomber";
  expect(orders(game, 14, undefined, raft)).toContain('class="hud-selection-title">炮舰（炮兵）<');
});

it("keeps the passenger visible in combat and hero selections only while the raft is visible", () => {
  const game = battlefield();
  const ally = addUnit(game, 0, "archer", 2, 1);
  const raft = addUnit(game, 1, "raft", 3, 1);
  game.tiles[15].terrain = "shallow";
  raft.carried = { type: "warrior", maxHp: 10, veteran: false, kills: 0 };
  expect(orders(game, 14, undefined, ally, raft)).toContain("木筏（国民步兵）");
  raft.heroId = "mio";
  expect(orders(game, 15, undefined, raft)).toContain("木筏（朝雾澪）");
  game.players[0].visible = [14];
  expect(orders(game, 15, undefined, raft)).not.toContain("朝雾澪");
  expect(orders(game, 14, undefined, ally, raft)).not.toContain("朝雾澪");
});
