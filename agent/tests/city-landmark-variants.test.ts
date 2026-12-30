import { describe, expect, it } from "vitest";
import { citySculpture } from "../../src/nations/_shared/danubian/cities";
import { skylineVariant } from "../../src/nations/_shared/danubian/skylineLandmark";
import { cityLayoutSeed, MODEL_SETS } from "../../src/nations/models";
import { NATIONS } from "../../src/nations/registry";
import { cityRoofHeight } from "../../src/scene/buildingVisualTier";

const styles = [0, 1, 2] as const;
const sites = Array.from({ length: 64 }, (_, x) => cityLayoutSeed("西陆", { x, y: 7 }));

it.each(NATIONS)("preserves the distinctive $name rooflines at both scales", ({ id, color }) => {
  for (const simple of [false, true]) {
    const crown = (level: number, skyline: 1 | 2, fraction = .8) => {
      const city = citySculpture(id, color, level, false, false, sites[0], simple,
        { district: "square", skyline, companions: () => {} });
      const points = city.getAttribute("position");
      const span: number[] = [];
      const threshold = fraction * cityRoofHeight(level);
      for (let i = 0; i < points.count; i++) {
        if (points.getY(i) < threshold) continue;
        // Horizontal axis of the fixed board camera, in tile units.
        span.push((points.getX(i) + points.getZ(i)) * Math.SQRT1_2);
      }
      city.dispose();
      const left = Math.min(...span), right = Math.max(...span), center = (left + right) / 2;
      return { center, width: right - left, gap: Math.min(...span.map(x => Math.abs(x - center))) * 2 };
    };
    // The projecting porches of Mani Hall and the broad Bagong apartments.
    expect(crown(1, 2, .5).width).toBeGreaterThan(.4);
    expect(crown(3, 1).width).toBeGreaterThan(.6);
    const belfries = crown(2, 2);
    expect(belfries.width).toBeGreaterThan(.3);
    expect(belfries.gap).toBeGreaterThan(.1);
    const quanye = crown(6, 1), bohai = crown(6, 2);
    expect(quanye.center - bohai.center).toBeGreaterThan(.06);
    expect(bohai.width - quanye.width).toBeGreaterThan(.06);
  }
});

describe.each([1, 2, 3, 4, 5, 6])("level %i landmarks", level => {
  it("selects all three designs in play and matches the atlas across owners and zoom levels", () => {
    const samples = sites.map(seed => skylineVariant(seed, level));
    expect(new Set(samples)).toEqual(new Set(styles));
    for (const skyline of styles) {
      const seed = sites[samples.indexOf(skyline)];
      expect(skylineVariant(seed, level)).toBe(skyline);
      for (const { id, color } of NATIONS) for (const simple of [false, true]) {
        const city = MODEL_SETS[id].city(color, level, simple, !simple, seed, simple);
        const preview = citySculpture(id, color, level, simple, !simple, seed, simple, { skyline });
        const actual = city.getAttribute("position").array;
        const expected = preview.getAttribute("position").array;
        expect(actual.length === expected.length && actual.every((v, i) => v === expected[i]),
          `${id}/${skyline}/simple=${simple}`).toBe(true);
        city.dispose();
        preview.dispose();
      }
    }
  });

  it("distinguishes all fifteen main buildings on the same plot without paint or neighbours", () => {
    const shapes = { near: new Set<string>(), far: new Set<string>() };
    for (const { id } of NATIONS) for (const skyline of styles) {
      const heights = [false, true].map(simple => {
        const label = `${id}/${skyline}/simple=${simple}`;
        const tower = citySculpture(id, "#778899", level, false, false, sites[0], simple,
          { district: "square", skyline, companions: () => {} });
        tower.computeBoundingBox();
        const { min, max } = tower.boundingBox!;
        expect(Math.max(-min.x, -min.z, max.x, max.z), label).toBeLessThan(.5);
        expect(min.y, label).toBeCloseTo(0, 5);
        // Small finials and the raised bell on Ida's original fifth stage can project above the roof.
        expect(Math.abs(max.y - cityRoofHeight(level)), label).toBeLessThan(skyline === 0 ? .05 : .01);

        // Ignore triangle order, duplicate vertices and the shared podium.
        const points = tower.getAttribute("position");
        const upper = new Set<string>();
        for (let i = 0; i < points.count; i++) {
          if (points.getY(i) < max.y * .4) continue;
          upper.add([points.getX(i), points.getY(i), points.getZ(i)].map(v => v.toFixed(4)).join(","));
        }
        const signature = [...upper].sort().join(" ");
        const seen = simple ? shapes.far : shapes.near;
        expect(seen.has(signature), label).toBe(false);
        seen.add(signature);
        tower.dispose();
        return max.y;
      });
      expect(Math.abs(heights[0] - heights[1]), `${id}/${skyline}`).toBeLessThan(.021);
    }
  });
});
