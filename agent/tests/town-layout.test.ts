import { it, expect } from "vitest";
import { cityLayoutSeed, MODEL_SETS } from "../../src/nations/models";
import { NATIONS } from "../../src/nations/registry";
import { townPlan } from "../../src/nations/_shared/danubian/satellite";
import { planStructurePlayback } from "../../src/store/structurePlayback";
import { battlefield } from "./helpers";

it("reserves distinct non-overlapping shops as each satellite district grows", () => {
  const plans = new Set<string>(), peaks = new Set<number>();
  for (let x = 0; x < 64; x++) {
    const seed = cityLayoutSeed("county", { x, y: 6 });
    const plan = townPlan(seed);
    const { shops } = plan;
    expect(plan).toEqual(townPlan(seed));
    plans.add(JSON.stringify(plan));
    peaks.add(shops.findIndex(lot => lot.rise === 1));
    for (const [i, a] of shops.entries()) {
      expect(Math.min(a.width, a.depth)).toBeGreaterThan(.075);
      for (const b of shops.slice(i+1)) {
        expect(Math.abs(b.x-a.x) > (a.width+b.width)/2 || Math.abs(b.z-a.z) > (a.depth+b.depth)/2).toBe(true);
      }
    }
  }
  expect(plans.size).toBe(64);
  expect(peaks.size).toBe(3);
});

it.each(NATIONS)("uses the site to vary $name satellite meshes at both detail levels", nation => {
  for (const simple of [true, false]) for (const tier of [1, 2, 3] as const) {
    const build = (seed: number) => MODEL_SETS[nation.id].building("town", nation.color, tier, false, false, simple, seed);
    const a = build(1), b = build(2), c = build(1);
    const vertices = (m: typeof a) => m.getAttribute("position").array;
    expect(vertices(a)).not.toEqual(vertices(b));
    expect(vertices(a)).toEqual(vertices(c));
    a.dispose(); b.dispose(); c.dispose();
  }
});

it("replaces a growing city through eight and leaves the skyline still beyond it", () => {
  for (const level of [6, 7, 8, 9]) {
    const game = battlefield();
    game.cities[0].level = level;
    const after = structuredClone(game);
    after.cities[0].level++;
    const { x, y } = game.cities[0];
    const change = planStructurePlayback(game, after).structures.get(y * game.options.size + x);
    expect(change?.scenery).toBe(level < 8 ? "replace" : undefined);
  }
});
