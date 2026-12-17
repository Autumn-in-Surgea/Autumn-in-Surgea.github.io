import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { getTerrainAssets } from "../../src/nations/models";
import { NATIONS } from "../../src/nations/registry";
import { groundMarks } from "../../src/scene/BoardWeather";
import { terrainLayout } from "../../src/scene/landscape";
import { landingPulse, pickUpPulse, springProgress } from "../../src/scene/motion";
import { battlefield } from "./helpers";

function paintedPoints(mesh: BufferGeometry) {
  const p = mesh.getAttribute("position"), c = mesh.getAttribute("color");
  const points = new Set<string>();
  for (let i = 0; i < p.count; i++) {
    points.add([p.getX(i), p.getY(i), p.getZ(i), c.getX(i), c.getY(i), c.getZ(i)].join(","));
  }
  return points;
}

describe("regional terrain", () => {
  it("binds each nation to its own land and forest pigments", () => {
    for (const nation of NATIONS) expect(nation.terrainVariant).toBe(nation.id);
    const packs = NATIONS.map(nation => getTerrainAssets(nation.terrainVariant));
    for (const kind of ["plain", "forest", "mountain"] as const) {
      expect(new Set(packs.map(pack => pack.shells[kind].color)).size).toBe(NATIONS.length);
    }
    for (const kind of ["forest", "mountain"] as const) {
      const paints = packs.map(pack => {
        const mesh = pack.details[kind]!(false);
        const paint = mesh.getAttribute("color").array.join(",");
        mesh.dispose();
        return paint;
      });
      expect(new Set(paints).size).toBe(NATIONS.length);
    }
  });

  it("keeps each coordinate's layout through occupation, construction and reload", () => {
    const game = battlefield();
    const before = game.tiles.map(terrainLayout);
    expect(new Set(before)).toEqual(new Set([0, 1, 2, 3]));
    const worked = structuredClone(game.tiles);
    for (const tile of worked) {
      tile.owner = 1;
      tile.terrain = "forest";
      tile.building = "lumberHut";
    }
    expect(worked.map(terrainLayout)).toEqual(before);
  });

  it.each(NATIONS)("keeps four distinct layouts per landscape and zoom in $name", nation => {
    const pack = getTerrainAssets(nation.terrainVariant);
    const near = new Map<string, { height: number; indices: number }>();
    for (const simple of [false, true]) for (const kind of ["forest", "mountain"] as const) {
      const layouts = new Set<string>();
      for (let layout = 0; layout < 4; layout++) {
        const label = [nation.id, kind, simple ? "far" : "near", layout].join("/");
        const mesh = pack.details[kind]!(simple, layout);
        const site = kind === "forest" ? "forestEdge" : "quarry";
        const kept = pack.developed(site, simple, "standing", layout);
        const removed = pack.developed(site, simple, "removed", layout);
        try {
          for (const shape of [mesh, kept, removed]) {
            const count = shape.getAttribute("position").count;
            expect(count, label).toBeGreaterThan(0);
            for (const name of ["position", "normal", "color"]) {
              const attribute = shape.getAttribute(name);
              expect(attribute.count, label).toBe(count);
              expect(attribute.array.every(Number.isFinite), label).toBe(true);
            }
            expect(shape.index!.array.every(index => index < count), label).toBe(true);
          }
          mesh.computeBoundingBox();
          const { min, max } = mesh.boundingBox!;
          const forest = kind === "forest";
          expect(Math.max(-min.x, max.x, -min.z, max.z), label).toBeLessThan(forest ? .45 : .47);
          expect(Math.abs(min.y), label).toBeLessThan(.01);
          expect(max.y, label).toBeGreaterThan(forest ? .53 : .48);
          expect(max.y, label).toBeLessThan(forest ? .63 : .54);
          // The three crowns or two peaks keep their skyline as bevels and
          // foreground outcrops disappear at the distant zoom.
          const key = [kind, layout].join("/");
          if (simple) {
            const detailed = near.get(key)!;
            expect(max.y, label).toBeCloseTo(detailed.height, 5);
            expect(mesh.index!.count, label).toBeLessThan(detailed.indices * (forest ? .5 : .2));
          } else near.set(key, { height: max.y, indices: mesh.index!.count });
          layouts.add(mesh.getAttribute("position").array.join(","));
          // Stock left in place and stock cleared during construction must
          // exactly reassemble the native detail for this coordinate.
          expect(new Set([...paintedPoints(kept), ...paintedPoints(removed)]), label).toEqual(paintedPoints(mesh));
        } finally {
          mesh.dispose();
          kept.dispose();
          removed.dispose();
        }
      }
      expect(layouts.size).toBe(4);
    }
  });
});

function marks(game: ReturnType<typeof battlefield>, tiles: number[], visible: number[]) {
  const { surf, shadows } = groundMarks(game, tiles, new Set(visible));
  const counts = { surf: surf.index!.count, shadows: shadows.index!.count };
  surf.dispose();
  shadows.dispose();
  return counts;
}

describe("shoreline and contact shadows", () => {
  it.each(["shallow", "deep"] as const)("requires visibility on both sides of a %s shoreline", terrain => {
    const game = battlefield();
    const sea = game.options.size * 4 + 4, bank = sea + 1;
    game.tiles[sea].terrain = terrain;
    game.tiles[bank].terrain = "forest";
    // Both sides must be in the explored set passed to the renderer.
    expect(marks(game, [sea, bank], [sea])).toEqual({ surf: 0, shadows: 0 });
    expect(marks(game, [sea, bank], [bank])).toEqual({ surf: 0, shadows: 6 });
    expect(marks(game, [sea, bank], [sea, bank])).toEqual({ surf: 6, shadows: 6 });
    game.tiles[bank].terrain = "deep";
    expect(marks(game, [sea, bank], [sea, bank])).toEqual({ surf: 0, shadows: 0 });
  });

  it("does not connect the last column to the first column of the next row", () => {
    const game = battlefield(), end = game.options.size * 4 - 1;
    game.tiles[end].terrain = "shallow";
    expect(marks(game, [end], [end, end + 1]).surf).toBe(0);
  });

  it("keeps an unknown resource from casting a shadow until its technology is known", () => {
    const game = battlefield(), id = game.options.size * 4 + 4;
    game.tiles[id].terrain = "deep";
    game.tiles[id].resource = "starfish";
    game.players[0].technologies = [];
    expect(marks(game, [id], [id]).shadows).toBe(0);
    game.players[0].technologies.push("fishing");
    expect(marks(game, [id], [id]).shadows).toBeGreaterThan(0);
  });
});

describe("piece bounce", () => {
  it("pops past the resting scale, rebounds once and stops on the exact endpoint", () => {
    expect(springProgress(-1)).toBe(0);
    expect(springProgress(0)).toBe(0);
    expect(springProgress(.31)).toBeGreaterThan(1.25);
    expect(springProgress(.61)).toBeLessThan(1);
    expect(springProgress(1)).toBe(1);
    expect(springProgress(2)).toBe(1);
  });

  it("releases the selection press and damps the following rebounds to zero", () => {
    for (const seconds of [-1, 0, .4, 1]) expect(pickUpPulse(seconds)).toBeCloseTo(0, 8);
    const press = pickUpPulse(.06), release = pickUpPulse(.2), rebound = pickUpPulse(.33);
    expect(press).toBeGreaterThan(0);
    expect(release).toBeLessThan(0);
    expect(rebound).toBeGreaterThan(0);
    expect(press).toBeGreaterThan(-release);
    expect(-release).toBeGreaterThan(rebound);
  });

  it("keeps the glide neutral and finishes the landing rebound at the action endpoint", () => {
    for (const progress of [-1, 0, .5, .76, 1, 2]) expect(landingPulse(progress)).toBeCloseTo(0, 8);
    expect(landingPulse(.82)).toBeGreaterThan(0);
    expect(landingPulse(.94)).toBeLessThan(0);
    expect(landingPulse(.82)).toBeGreaterThan(-landingPulse(.94));
  });
});
