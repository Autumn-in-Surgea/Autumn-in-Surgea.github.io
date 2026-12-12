import { describe, expect, it } from "vitest";
import { getCityBaseIncome, getCityIncome } from "../../src/game";
import { observe } from "../../src/game/ai/knowledge";
import { defensiveOrders } from "../../src/game/ai/navigation";
import { getCityControl } from "../../src/game/story/control";
import { cityControlMark, cityMarkWidth } from "../../src/scene/cityControlMark";
import { measureCityDetails } from "../../src/scene/cityNameplate";
import { boardColorForOwner } from "../../src/scene/factionModels";
import { addUnit, newGame } from "./helpers";

function connectedDistrict() {
  const game = newGame({ scenario: "story", civilization: "determia", difficulty: "normal" });
  const city = game.cities.find(c => c.name === "扬浦")!;
  const junction = game.cities.find(c => c.name === "砾都")!;
  const road = junction.territory.map(i => game.tiles[i]).find(t => t.road && t.x > junction.x)!;
  game.units = [];
  city.level = 11;
  city.control = { value: 85, recipient: null };
  return { game, city, road, control: city.control };
}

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

  it("ignores ordinary enemy presence and stale recipients", () => {
    const game = newGame({ scenario: "story", civilization: "determia" });
    const city = game.cities.find(c => c.name === "扬浦")!;
    game.units = [];
    city.control = { value: 35, recipient: 0 };
    const tile = city.territory.map(i => game.tiles[i]).find(t => !t.cityId && !t.road && !t.building)!;
    addUnit(game, 0, "warrior", tile.x, tile.y);
    expect(cityControlMark(game, city)).toEqual({ status: "动摇", tax: 0 });
  });

  it("caps unconnected cities without raising weak local control to the cap", () => {
    const game = newGame({ scenario: "story", civilization: "imperia" });
    const city = game.cities.find(c => c.name === "镜川")!;
    city.control = { value: 85, recipient: null };
    expect(getCityControl(game, city)).toMatchObject({ limit: 70, value: 70, unconnected: true });
    expect(cityControlMark(game, city)).toBeUndefined();
    city.control.value = 35;
    expect(getCityControl(game, city)).toMatchObject({ limit: 70, value: 35 });
    expect(cityControlMark(game, city)).toEqual({ status: "动摇", tax: 0 });
  });

  it("shows a real cut immediately, even for stable cities and player zero, then clears it on withdrawal", () => {
    const { game, city, road, control } = connectedDistrict();
    expect(cityControlMark(game, city)).toBeUndefined();
    addUnit(game, 0, "warrior", road.x, road.y);
    const mark = cityControlMark(game, city)!;
    expect(mark.status).toBe("断路");
    expect(mark.flag).toBe(boardColorForOwner(game.players, 0));
    const base = getCityBaseIncome(game, city.id);
    expect(getCityControl(game, city)).toMatchObject({ limit: 20, value: 20 });
    expect(mark.tax).toBe(Math.floor(base / 2));
    expect(cityMarkWidth(mark, true)).toBeLessThan(cityMarkWidth(mark, false));
    expect(cityMarkWidth({ ...mark, tax: 10 })).toBeGreaterThan(cityMarkWidth(mark));
    const ctx = { measureText: (text: string) => ({ width: text.length * 30 }) } as CanvasRenderingContext2D;
    const income = getCityIncome(game, city.id);
    expect(income).toBe(Math.floor(base / 5));
    const row = measureCityDetails(ctx, { population: 1, units: 0, capacity: 3, income }, "sans-serif", mark);
    expect(row.incomeText).toBe(`+${income}`);
    expect(row.tax).toEqual({ flag: mark.flag, text: `税${mark.tax}` });
    expect(row.width).toBeGreaterThanOrEqual(ctx.measureText(row.incomeText).width + row.taxWidth);
    // A parallel road south of the occupied tile must clear both the badge
    // and the tax arrow without waiting for the next turn or a withdrawal.
    const bypass = game.tiles[(road.y + 1) * game.options.size + road.x];
    bypass.road = true;
    expect(cityControlMark(game, city)).toBeUndefined();
    expect(getCityControl(game, city)).toMatchObject({ limit: 80, value: 80, tax: 0 });
    expect(getCityIncome(game, city.id)).toBe(Math.floor(base * 80 / 100));
    bypass.road = false;
    expect(cityControlMark(game, city)).toEqual(mark);
    control.value = 35;
    expect(cityControlMark(game, city)).toEqual(mark);
    control.value = 12;
    expect(cityControlMark(game, city)).toEqual(mark);
    expect(getCityIncome(game, city.id)).toBe(Math.floor(base * 12 / 100));
    game.units = [];
    expect(cityControlMark(game, city)).toEqual({ status: "失联", tax: 0 });
    expect(getCityIncome(game, city.id)).toBe(Math.floor(base * 12 / 100));
    control.value = 35;
    expect(cityControlMark(game, city)).toEqual({ status: "动摇", tax: 0 });
    expect(getCityIncome(game, city.id)).toBe(Math.floor(base * 35 / 100));
    control.value = 85;
    expect(cityControlMark(game, city)).toBeUndefined();
  });

  it("shows a siege without attributing tax or reporting a lost district", () => {
    const { game, city, road } = connectedDistrict();
    addUnit(game, 0, "warrior", road.x, road.y);
    addUnit(game, 0, "warrior", city.x, city.y);
    expect(getCityControl(game, city)).toMatchObject({ value: 0, besieged: true, tax: 0, retained: 0 });
    expect(cityControlMark(game, city)).toEqual({ status: "被围", tax: 0 });
    game.units.pop();
    expect(cityControlMark(game, city)?.status).toBe("断路");
  });

  it("assigns a nearby AI guard based on visible, effective control and releases it when a bypass opens", () => {
    const { game, city, road, control } = connectedDistrict();
    game.currentPlayer = city.owner!;
    const guard = addUnit(game, game.currentPlayer, "warrior", city.x, city.y);
    const orders = () => defensiveOrders(game, observe(game), { byTile: new Map(), cityPressure: new Map() });
    expect(orders().has(guard.id)).toBe(false);
    const patrol = addUnit(game, 0, "warrior", road.x, road.y);
    patrol.hidden = true;
    expect(orders().has(guard.id)).toBe(false);
    patrol.hidden = false;
    const observer = game.players[game.currentPlayer];
    const visible = observer.visible;
    observer.visible = visible.filter(id => id !== road.id);
    expect(orders().has(guard.id)).toBe(false);
    observer.visible = visible;
    expect(orders().get(guard.id)?.id).toBe(city.id);
    game.tiles[(road.y + 1) * game.options.size + road.x].road = true;
    expect(orders().has(guard.id)).toBe(false);
    control.value = 35;
    expect(orders().get(guard.id)?.id).toBe(city.id);
  });
});
