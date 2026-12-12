import { describe, expect, it } from "vitest";
import { getCityIncome } from "../../src/game";
import { cityControlMark, cityMarkWidth } from "../../src/scene/cityControlMark";
import { measureCityDetails } from "../../src/scene/cityNameplate";
import { boardColorForOwner } from "../../src/scene/factionModels";
import { addUnit, newGame } from "./helpers";

describe("story city nameplates", () => {
  it("only adds a status to unsettled cities on story boards", () => {
    const game = newGame({ scenario: "story", civilization: "imperia" });
    const capital = game.cities.find(c => c.capitalOf === 0)!;
    expect(cityControlMark(game, capital)).toBeUndefined();
    for (const value of [29, 30, 59, 60]) {
      capital.control = { value, recipient: null };
      expect(cityControlMark(game, capital)?.status).toBe(value < 30 ? "失联" : value < 60 ? "动摇" : undefined);
    }
    delete capital.control;
    expect(cityControlMark(game, capital)).toBeUndefined();
    const other = newGame();
    other.cities[0].control = { value: 0, recipient: null };
    expect(cityControlMark(other, other.cities[0])).toBeUndefined();
  });

  it("shows a current recipient, including player zero, then removes the arrow on withdrawal", () => {
    const game = newGame({ scenario: "story", civilization: "imperia" });
    const enemy = game.players.find(p => p.id !== 0 && !p.peaceWith.includes(0))!;
    const city = game.cities.find(c => c.capitalOf === enemy.id)!;
    game.units = [];
    city.control = { value: 35, recipient: 0 };
    const tile = city.territory.map(i => game.tiles[i]).find(t => !t.cityId)!;
    addUnit(game, 0, "warrior", tile.x, tile.y);
    const mark = cityControlMark(game, city)!;
    expect(mark.flag).toBe(boardColorForOwner(game.players, 0));
    expect(mark.tax).toBeGreaterThan(0);
    expect(cityMarkWidth(mark, true)).toBeLessThan(cityMarkWidth(mark, false));
    const ctx = { measureText: (text: string) => ({ width: text.length * 30 }) } as CanvasRenderingContext2D;
    const income = getCityIncome(game, city.id);
    const row = measureCityDetails(ctx, { population: 1, units: 0, capacity: 3, income }, "sans-serif", mark);
    expect(row.incomeText).toBe(`+${income}`);
    expect(row.tax).toEqual({ flag: mark.flag, text: `税${mark.tax}` });
    expect(row.width).toBeGreaterThanOrEqual(ctx.measureText(row.incomeText).width + row.taxWidth);
    game.units = [];
    expect(cityControlMark(game, city)).toEqual({ status: "动摇", tax: 0 });
  });
});
