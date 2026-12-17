import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { GameState, HeroId, Unit } from "../../src/game";
import { getUnitSightTiles } from "../../src/game";
import { findHeroUnit, HERO_IDS, HEROES } from "../../src/game/story/heroes";
import { SelectionControls } from "../../src/ui/SelectionControls";
import { StoryHeroes } from "../../src/ui/StoryHeroes";
import { StoryOpening } from "../../src/ui/StoryOpening";
import { newGame } from "./helpers";

function profile(game: GameState, id: HeroId) {
  return renderToStaticMarkup(createElement(StoryHeroes, {
    game, id, onChange() {}, onLocate() {}, busy: false,
  }));
}

function selection(game: GameState, unit: Unit) {
  return renderToStaticMarkup(createElement(SelectionControls, {
    game, tileId: unit.y * game.options.size + unit.x, unit, hasDestinations: true,
    onCommand() {}, onSelectCity() {}, onLocate() {}, onHero() {},
  }));
}

describe("story hero album", () => {
  it("keeps all eleven portraits while presenting one paired pawn and two skill buttons", () => {
    const game = newGame({ scenario: "story", civilization: "imperia" });
    const pair = findHeroUnit(game, "myoukin")!;
    expect(findHeroUnit(game, "oriha")).toBe(pair);
    const opening = renderToStaticMarkup(createElement(StoryOpening, { game }));
    expect(opening).toContain("华明瑾 × 折葉");
    const hud = selection(game, pair);
    expect(hud).toContain("华明瑾 × 折葉");
    expect(hud).toContain("金丝雀 · 听潮");
    expect(hud).toContain("寸步不离");
    expect(hud.match(/class="hud-action story-skill"/g)).toHaveLength(2);
    expect(HERO_IDS).toHaveLength(11);
    for (const id of HERO_IDS) {
      const page = profile(game, id);
      expect(page).toContain(`src="./portraits/${id}.webp"`);
      expect(page).toContain(`aria-label="查看${HEROES[id].name}立绘"`);
      expect(page).not.toContain("设定图");
    }
  });

  it("shares the same current health, movement and visibility, but shows each member's skill", () => {
    const game = newGame({ scenario: "story", civilization: "imperia" });
    const pair = findHeroUnit(game, "oriha")!;
    pair.hp = 7;
    pair.moved = true;
    const a = profile(game, "myoukin"), b = profile(game, "oriha");
    for (const page of [a, b]) {
      expect(page).toContain("共享生命与行动");
      expect(page).toContain("定位兵人");
      expect(page).toContain("已移动");
      expect(page).toContain("<dd>7<small>");
      expect(page).toContain(`<dd>${getUnitSightTiles(game, pair).length}<small> 格`);
    }
    expect(a).toContain("听潮");
    expect(b).toContain("自身生命 +5");
  });

  it("never exposes a hidden rival's survival through either portrait", () => {
    const game = newGame({ scenario: "story", civilization: "determia" });
    const pair = findHeroUnit(game, "myoukin")!;
    const before = [profile(game, "myoukin"), profile(game, "oriha")];
    for (const page of before) {
      expect(page).toContain("情报未知");
      expect(page).not.toContain("定位兵人");
    }
    game.units = game.units.filter(unit => unit !== pair);
    expect([profile(game, "myoukin"), profile(game, "oriha")]).toEqual(before);
  });

  it("retains single-survivor saves without inventing a second skill or position", () => {
    const game = newGame({ scenario: "story", civilization: "imperia" });
    const survivor = findHeroUnit(game, "myoukin")!;
    delete survivor.companionId;
    for (const id of ["myoukin", "oriha"] as const) {
      survivor.heroId = id;
      const other = id === "myoukin" ? "oriha" : "myoukin";
      const own = profile(game, id);
      expect(own).toContain("定位兵人");
      expect(own).not.toContain("共享生命与行动");
      expect(own).not.toContain("自身生命 +5");
      expect(own).not.toContain("听潮");
      expect(selection(game, survivor)).not.toContain("华明瑾 × 折葉");
      expect(profile(game, other)).toContain("已离场");
      expect(profile(game, other)).not.toContain("定位兵人");
    }
  });
});
