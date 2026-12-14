import { describe, expect, it } from "vitest";
import { applyAction, getCityStats } from "../../src/game";
import { cityMeter } from "../../src/ui/cityMeter";
import { cityNameplateAnchor, cityNameplateDetails, measureCityDetails } from "../../src/scene/cityNameplate";
import { labelBounce, sampleCityNameplate } from "../../src/scene/labelMotion";
import { addUnit, battlefield } from "./helpers";

const ctx = { measureText: (text: string) => ({ width: text.length * 18 }) } as CanvasRenderingContext2D;
const before = { development: 1, needed: 3, units: 2, capacity: 2, income: 3 };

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
  it("keeps army occupancy out of the development bar, even in an over-capacity save", () => {
    const measured = measureCityDetails(ctx, before, "sans-serif");
    expect(measured.meter.cells).toEqual([1, 0, 0]);
    expect(measured.populationText).toBe("2/2");
    expect(measured.incomeText).toBe("3");
    expect(measured.overLimit).toBe(false);
    for (const units of [0, 1, 3]) {
      const changed = measureCityDetails(ctx, { ...before, units }, "sans-serif");
      expect(changed.meter).toEqual(measured.meter);
      expect(changed.populationText).toBe(`${units}/2`);
      expect(changed.overLimit).toBe(units > 2);
    }
  });

  it("fits growth, deficits and imported high levels on one short track", () => {
    expect(cityMeter(1.25, 3).cells).toEqual([1, 0.25, 0]);
    expect(cityMeter(-1, 4)).toEqual({ deficit: true, cells: [1, 0, 0, 0] });
    const high = cityMeter(500, 1000);
    expect(high.cells).toHaveLength(12);
    expect(high.cells.reduce((sum, fill) => sum + fill, 0)).toBe(6);
    const long = measureCityDetails(ctx, { ...before, units: 99, capacity: 99, income: 108 }, "sans-serif");
    expect(long.width).toBeGreaterThan(long.incomeX + ctx.measureText("108").width);
  });

  it("harvest upgrades the city, resets development and increases population capacity by one", () => {
    const game = battlefield();
    const city = game.cities.find(c => c.capitalOf === 0)!;
    city.population = 1;
    addUnit(game, 0, "warrior", city.x, city.y);
    const fruit = game.tiles[city.territory.find(id => !game.tiles[id].cityId)!];
    fruit.resource = "fruit";
    const current = cityNameplateDetails(getCityStats(game, city));
    expect(current).toMatchObject({ development: 1, needed: 2, units: 1, capacity: 1 });
    const result = applyAction(game, { type: "HARVEST", tileId: fruit.id });
    expect(result.ok, result.error).toBe(true);
    const upgraded = result.state.cities.find(c => c.id === city.id)!;
    expect(upgraded.level).toBe(2);
    const next = cityNameplateDetails(getCityStats(result.state, upgraded));
    expect(next).toMatchObject({ development: 0, needed: 3, units: 1, capacity: 2 });
    const row = measureCityDetails(ctx, next, "sans-serif");
    expect(row.meter.cells).toEqual([0, 0, 0]);
    expect(row.populationText).toBe("1/2");
  });
});

describe("city nameplate motion", () => {
  it("animates development continuously while keeping population and income integral", () => {
    const after = { ...before, development: -1, units: 1, income: 1 };
    const intermediate = sampleCityNameplate(before, after, 0.4);
    expect(intermediate.development).toBeLessThan(before.development);
    expect(intermediate.development).toBeGreaterThan(after.development);
    expect(Number.isInteger(intermediate.units)).toBe(true);
    expect(Number.isInteger(intermediate.income)).toBe(true);
    expect(sampleCityNameplate(before, after, 1)).toBe(after);
  });

  it("fills to level + 1 before rolling over and changes both thresholds together", () => {
    const after = { ...before, development: 1, needed: 4, capacity: 3, income: 4 };
    const full = sampleCityNameplate(before, after, 0.35);
    expect(full).toMatchObject({ needed: 3, capacity: 2 });
    expect(full.development).toBeGreaterThan(2.9);
    const rolled = sampleCityNameplate(before, after, 0.4);
    expect(rolled).toMatchObject({ needed: 4, capacity: 3 });
    expect(rolled.development).toBeLessThan(0.2);
    expect(labelBounce(0.2)).toBeGreaterThan(0.8);
    expect(labelBounce(1)).toBeCloseTo(0);
  });
});
