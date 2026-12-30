import { describe, expect, it } from "vitest";
import { citySculpture } from "../../src/nations/_shared/danubian/cities";
import { Lot, glazes } from "../../src/nations/_shared/danubian/cityMasonry";
import { cityPlan, districts } from "../../src/nations/_shared/danubian/cityPlan";
import { skylineLandmark, skylineVariant } from "../../src/nations/_shared/danubian/skylineLandmark";
import { cityLayoutSeed, MODEL_SETS } from "../../src/nations/models";
import { NATIONS } from "../../src/nations/registry";
import { cityRoofHeight } from "../../src/scene/buildingVisualTier";
import { Miniature } from "../../src/scene/miniature";

const styles = [0, 1, 2] as const;
const sites = Array.from({ length: 256 }, (_, i) =>
  cityLayoutSeed("Manhattan", { x: i % 16, y: Math.floor(i / 16) }));

describe("Manhattan skyline", () => {
  it("allows each street plan to host every tower and all nine upgrade paths across the map", () => {
    const upgrades = new Set<string>();
    for (const level of [7, 8]) {
      const combinations = new Set<string>();
      for (const seed of sites) {
        const style = skylineVariant(seed, level);
        combinations.add(`${cityPlan(seed, level).district}/${style}`);
        expect(skylineVariant(seed, level)).toBe(style);
        if (level === 8) {
          upgrades.add(`${skylineVariant(seed, 7)}/${style}`);
          expect(skylineVariant(seed, 9)).toBe(style);
        }
      }
      for (const district of districts) for (const style of styles)
        expect(combinations.has(`${district}/${style}`)).toBe(true);
    }
    expect(upgrades.size).toBe(styles.length ** 2);
  });

  it.each([7, 8])("uses the selected level %i design in play, including after the visual cap", level => {
    // Compare all three previews on the very same site. Comparing different
    // sites would let street and garden variations hide an ignored selector.
    for (const style of styles) {
      const seed = sites.find(s => skylineVariant(s, level) === style)!;
      for (const simple of [false, true]) {
        const nation = simple ? "imperia" : "determia";
        const actualLevel = level === 8 && simple ? 12 : level;
        const actual = MODEL_SETS[nation].city("#778899", actualLevel, !simple, simple, seed, simple);
        const points = actual.getAttribute("position").array;
        const matches = styles.filter(skyline => {
          const preview = citySculpture(nation, "#778899", level, !simple, simple, seed, simple, { skyline });
          const expected = preview.getAttribute("position").array;
          const same = points.length === expected.length && points.every((v, i) => v === expected[i]);
          preview.dispose();
          return same;
        });
        actual.dispose();
        expect(matches).toEqual([style]);
      }
    }
  });

  it.each([false, true])("retains five national crowns without relying on owner paint (simple %s)", simple => {
    const shapes = new Set<string>();
    for (const stage of [7, 8]) for (const style of styles) for (const nation of NATIONS) {
      const label = `${stage}/${style}/${nation.id}`;
      const model = new Miniature();
      const height = cityRoofHeight(stage);
      const lot = new Lot(model, glazes(nation.id, "#778899"), 0, 0, .368, .398, height, simple);
      skylineLandmark(lot, stage, style);
      const tower = model.finish();
      const vertices = tower.getAttribute("position");
      const crown = [];
      for (let i = 0; i < vertices.count; i++) {
        const y = vertices.getY(i);
        if (y < .7 * height) continue;
        crown.push([vertices.getX(i), y / height, vertices.getZ(i)]);
      }
      // Reordering triangles or duplicating a vertex is not a new silhouette.
      const shape = [...new Set(crown.map(v => v.map(n => Math.round(n * 1e5)).join(",")))].sort().join(" ");
      expect(shapes.has(shape), label).toBe(false);
      shapes.add(shape);
      tower.computeBoundingBox();
      expect(tower.boundingBox!.max.y, label).toBeCloseTo(height, 5);
      expect(tower.boundingBox!.min.y, label).toBeCloseTo(0, 5);
      // The roof stays on its own plot even in the narrow twin-tower district.
      expect(crown.every(([x, , z]) => Math.abs(x) <= lot.width / 2 && Math.abs(z) <= lot.depth / 2), label).toBe(true);
      tower.dispose();
    }
    expect(shapes.size).toBe(2 * styles.length * NATIONS.length);
  });
});
