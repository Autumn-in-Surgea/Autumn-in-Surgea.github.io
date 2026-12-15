import { describe, expect, it } from "vitest";
import { applyAction, getCityStats } from "../../src/game";
import { cityMeter, cityMeterColors } from "../../src/ui/cityMeter";
import { cityNameplateAnchor, cityNameplateDetails, measureCityDetails } from "../../src/scene/cityNameplate";
import { labelBounce, sampleCityNameplate } from "../../src/scene/labelMotion";
import { addUnit, battlefield } from "./helpers";

const ctx = { measureText: (text: string) => ({ width: text.length * 18 }) } as CanvasRenderingContext2D;
const before = { development: 1, needed: 3, units: 2, income: 3 };

describe("city nameplate placement", () => {
  const city = { id: 65, x: 5, y: 5 };
  it("clears a pawn on the near diagonal while keeping a garrison's HP visible", () => {
    const street = cityNameplateAnchor(city, 12, new Set());
    expect(cityNameplateAnchor(city, 12, new Set([65, 64, 77, 54]))).toEqual(street);
    const raised = cityNameplateAnchor(city, 12, new Set([76]));
    expect(raised.y).toBeLessThanOrEqual(0);
    expect(raised.x).toBe(street.x);
    const staffed = cityNameplateAnchor(city, 12, new Set([65, 76]));
    expect(staffed.y).toBeLessThan(raised.y);
    expect(staffed.x).toBeGreaterThan(raised.x);
  });

  it("does not take a pawn at the far end of the row for a neighbour", () => {
    const edge = { id: 60, x: 0, y: 5 };
    expect(cityNameplateAnchor(edge, 12, new Set([71]))).toEqual({ x: .5, y: 1 });
  });
});

describe("city development and population", () => {
  it("places one dot per unit inside the slots independently of their fill", () => {
    for (const units of [0, 1, 2, 3, 4]) {
      const row = measureCityDetails(ctx, { ...before, units }, "sans-serif");
      expect(row.meter.cells.map(cell => cell.fill)).toEqual([1, 0, 0]);
      expect(row.meter.cells.map(cell => cell.occupied)).toEqual([units >= 1, units >= 2, units >= 3]);
      expect(row.incomeText).toBe("3");
      expect(row.meter.overLimit).toBe(units > 3);
      expect(row.populationText).toBe(units > 3 ? "4/3" : "");
    }
  });

  it("keeps the dot in a depleted or partially filled cell", () => {
    const growing = cityMeter(1.25, 3, 2);
    expect(growing.cells.map(cell => cell.fill)).toEqual([1, .25, 0]);
    expect(growing.cells[1].occupied).toBe(true);
    const loss = cityMeter(-1, 4, 2);
    expect(loss.color).toBe(cityMeterColors.deficit);
    expect(loss.cells.map(cell => cell.fill)).toEqual([1, 0, 0, 0]);
    expect(loss.cells.filter(cell => cell.occupied)).toHaveLength(2);
  });

  it("keeps dots inside distinct cells and bounds work for extreme imported levels", () => {
    for (let needed = 2; needed <= 24; needed++) {
      const { cells, width, height, radius } = cityMeter(0, needed, needed);
      expect(cells).toHaveLength(needed);
      expect(new Set(cells.map(cell => [cell.x, cell.y].join(","))).size).toBe(needed);
      expect(cells.every(cell => cell.occupied && cell.x + cell.width <= width &&
        cell.y + cell.height <= height && (radius * 1.2 + 1.25) * 2 <= Math.min(cell.width, cell.height))).toBe(true);
    }
    const high = measureCityDetails(ctx, { development: 500, units: 99, needed: 1000, income: 108 }, "sans-serif");
    expect(high.meter.cells).toHaveLength(12);
    expect(high.meter.cells.reduce((sum, cell) => sum + cell.fill, 0)).toBe(6);
    expect(high.meter.cells.some(cell => cell.occupied)).toBe(false);
    expect(high.populationText).toBe("99/1000");
    expect(high.titleInset).toBeGreaterThan(high.incomeX + ctx.measureText("108").width);
  });

  it("harvest upgrades the city, resets development and increases population capacity by one", () => {
    const game = battlefield();
    const city = game.cities.find(c => c.capitalOf === 0)!;
    city.population = 1;
    addUnit(game, 0, "warrior", city.x, city.y);
    const fruit = game.tiles[city.territory.find(id => !game.tiles[id].cityId)!];
    fruit.resource = "fruit";
    const current = cityNameplateDetails(getCityStats(game, city));
    expect(current).toMatchObject({ development: 1, needed: 2, units: 1, income: 3 });
    const result = applyAction(game, { type: "HARVEST", tileId: fruit.id });
    expect(result.ok, result.error).toBe(true);
    const upgraded = result.state.cities.find(c => c.id === city.id)!;
    expect(upgraded.level).toBe(2);
    const next = cityNameplateDetails(getCityStats(result.state, upgraded));
    expect(next).toMatchObject({ development: 0, needed: 3, units: 1, income: 4 });
    const row = measureCityDetails(ctx, next, "sans-serif");
    expect(row.meter.cells.map(cell => cell.fill)).toEqual([0, 0, 0]);
    expect(row.meter.cells.map(cell => cell.occupied)).toEqual([true, false, false]);
  });
});

describe("city nameplate motion", () => {
  it("moves a transferred unit’s dot immediately while animating development and income", () => {
    const after = { ...before, development: -1, units: 1, income: 1 };
    const intermediate = sampleCityNameplate(before, after, 0.4);
    expect(intermediate.development).toBeLessThan(before.development);
    expect(intermediate.development).toBeGreaterThan(after.development);
    expect(sampleCityNameplate(before, after, 0).units).toBe(1);
    expect(intermediate.units).toBe(1);
    expect(sampleCityNameplate(after, before, 0).units).toBe(2);
    expect(Number.isInteger(intermediate.income)).toBe(true);
    expect(sampleCityNameplate(before, after, 1)).toBe(after);
  });

  it("fills the old meter before adding a slot and keeps existing dots", () => {
    const after = { ...before, development: 1, needed: 4, income: 4 };
    const full = sampleCityNameplate(before, after, 0.35);
    expect(full).toMatchObject({ needed: 3, units: 2 });
    expect(full.development).toBeGreaterThan(2.9);
    const rolled = sampleCityNameplate(before, after, 0.4);
    expect(rolled).toMatchObject({ needed: 4, units: 2 });
    expect(rolled.development).toBeLessThan(0.2);
    expect(labelBounce(0.2)).toBeGreaterThan(0.8);
    expect(labelBounce(1)).toBeCloseTo(0);
  });
});
