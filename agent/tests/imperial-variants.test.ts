import { Mesh, MeshBasicMaterial, Raycaster, Vector3, type BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { BUILDINGS } from "../../src/game/data/config";
import { cityLayoutSeed, MODEL_SETS } from "../../src/nations/models";
import { cityPlan, districts } from "../../src/nations/_shared/danubian/cityPlan";
import { danubianCity } from "../../src/nations/_shared/danubian/cities";
import { cityAppearance } from "../../src/scene/factionModels";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { newGame } from "./helpers";

function verifyVariations(base: BufferGeometry, makeGeometry: (variant: number) => BufferGeometry) {
  base.computeBoundingBox();
  const foundation = base.boundingBox!.min.y;
  base.dispose();
  const shapes = new Set<number>();
  for (const variant of [0, 1, 2, 3]) {
    const geometry = makeGeometry(variant);
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    expect(Math.max(-min.x, -min.z, max.x, max.z)).toBeLessThanOrEqual(0.5);
    expect(min.y).toBeGreaterThanOrEqual(foundation - 0.002);
    expect(geometry.getAttribute("color").count).toBe(geometry.getAttribute("position").count);
    const vertices = geometry.getAttribute("position").array;
    let hash = 2166136261;
    for (const bits of new Uint32Array(vertices.buffer)) hash = Math.imul(hash ^ bits, 16777619);
    shapes.add(hash);
    geometry.dispose();
  }
  expect(shapes.size).toBe(4);
}

function roofPlan(geometry: BufferGeometry, material: MeshBasicMaterial) {
  const mesh = new Mesh(geometry, material);
  const side = 24;
  const ray = new Raycaster(), origin = new Vector3(), down = new Vector3(0, -1, 0);
  return Array.from({ length: side * side }, (_, cell) => {
    ray.set(origin.set((cell % side + 0.5) / side - 0.5, 2, (Math.floor(cell / side) + 0.5) / side - 0.5), down);
    return ray.intersectObject(mesh, false)[0]?.point.y ?? 0;
  });
}

describe("Imperial architecture variations", () => {
  it.each([0, 1, 2, 3, 4, 5, 6, 7, 8])("keeps sampled city silhouettes within the square at stage %i", level => {
    const base = MODEL_SETS.danubian.city("#937051", level, level > 0, level > 0);
    verifyVariations(base, variant => MODEL_SETS.imperia.city("#937051", level, level > 0, level > 0, variant));
  });

  it.each([0, 1, 2, 3, 4, 5, 6, 7, 8])("preserves the site's chosen main building when adding the quarter at stage %i", level => {
    const color = "#937051";
    const shared = MODEL_SETS.danubian.city(color, level, false, false);
    const material = new MeshBasicMaterial();
    const seeds = level < 5 ? [0, 1, 2, 3] : districts.map(d =>
      Array.from({ length: 64 }, (_, i) => i).find(seed => cityPlan(seed, level).district === d)!);
    const variants = seeds.map(seed => MODEL_SETS.imperia.city(color, level, false, false, seed));
    try {
      shared.computeBoundingBox();
      const highest = shared.boundingBox!.max.y;

      const plans = variants.map((city, index) => {
        const landmark = danubianCity(color, level, false, false, { seed: seeds[index], companions: () => {} });
        landmark.computeBoundingBox();
        // The original hall's turned ridge ends extend .0045 above the new roofs.
        expect(Math.abs(landmark.boundingBox!.max.y - highest)).toBeLessThan(level === 1 ? .005 : .000005);
        city.computeBoundingBox();
        expect(city.boundingBox!.max.y).toBeCloseTo(landmark.boundingBox!.max.y, 5);
        // The landmark is baked first, with the same shape, orientation and paint.
        for (const attribute of ["position", "normal", "color"]) {
          const original = landmark.getAttribute(attribute).array;
          expect(city.getAttribute(attribute).array.slice(0, original.length)).toEqual(original);
        }
        landmark.dispose();
        return roofPlan(city, material);
      });

      for (let i = 0; i < plans.length; i++) for (const other of plans.slice(i + 1)) {
        const height = plans[i];
        const built = height.filter((y, cell) => Math.max(y, other[cell]) > 0.05).length;
        const changed = height.filter((y, cell) => Math.abs(y - other[cell]) > 0.055).length;
        expect(changed / built).toBeGreaterThan(0.16);
      }
    } finally {
      shared.dispose();
      material.dispose();
      for (const city of variants) city.dispose();
    }
  });

  it.each(Object.values(BUILDINGS).map(b => b.id))("gives %s one sculpture at each of its three tiers", type => {
    for (const tier of [1, 2, 3] as const) {
      const base = MODEL_SETS.danubian.building(type, "#937051", tier);
      const sculpture = MODEL_SETS.imperia.building(type, "#937051", tier);
      base.computeBoundingBox();
      sculpture.computeBoundingBox();
      const { min, max } = sculpture.boundingBox!;
      expect(Math.max(-min.x, -min.z, max.x, max.z)).toBeLessThanOrEqual(0.5);
      expect(min.y).toBeGreaterThanOrEqual(base.boundingBox!.min.y - 0.002);
      expect(sculpture.getAttribute("color").count).toBe(sculpture.getAttribute("position").count);
      base.dispose();
      sculpture.dispose();
    }
  });

  it("regenerates the same city layouts from old saves without storing a layout index", () => {
    const game = newGame({ scenario: "story", civilization: "imperia", seed: "imperial-workshops" });
    const oldSave = JSON.parse(serializeGame(game));
    for (const tile of oldSave.game.tiles) delete tile.terrainVariant;
    const restored = deserializeGame(JSON.stringify(oldSave));
    const choices = game.cities.map(city => cityLayoutSeed(game.options.seed, city));
    expect(new Set(choices).size).toBe(game.cities.length);
    expect(restored.cities.map(city => cityLayoutSeed(restored.options.seed, city))).toEqual(choices);
    expect(restored.cities.map(city => cityLayoutSeed("different-seed", city))).not.toEqual(choices);
  });

  it("uses the terrain nation's village model then switches to the current owner's models", () => {
    const game = newGame({ scenario: "fair", civilization: "imperia", size: 32, aiCount: 4 });
    const neutral = game.cities.find(city => city.owner === null)!;
    expect(cityAppearance(game.players, neutral, "imperia")).toMatchObject({ modelSet: "imperia", level: 0 });
    expect(cityAppearance(game.players, { ...neutral, owner: 0 }, "nosta").modelSet).toBe("imperia");
    const nosta = game.players.find(player => player.civilization === "nosta")!;
    expect(cityAppearance(game.players, { ...neutral, owner: nosta.id }, "imperia").modelSet).toBe("nosta");
    const captured = { ...neutral, owner: nosta.id, level: 1 };
    expect(cityLayoutSeed(game.options.seed, captured)).toBe(cityLayoutSeed(game.options.seed, neutral));
  });
});
