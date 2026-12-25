import { describe, expect, it } from "vitest";
import { BUILDINGS } from "../../src/game/data/config";
import { MODEL_SETS } from "../../src/nations/models";
import { NATIONS } from "../../src/nations/registry";
import { setMiniatureColor } from "../../src/scene/miniature";
import { Color, Vector3 } from "three";
import { windmillHub, windmillRotor } from "../../src/nations/_shared/workshops";

describe("national facilities", () => {
  const works = Object.values(BUILDINGS).map(b => b.id);
  it.each([1, 2, 3] as const)("keeps Determia's tier %i facilities below the city and checks their materials", tier => {
    const nation = NATIONS.find(n => n.id === "determia")!;
    const models = MODEL_SETS.determia;
    const city = models.city(nation.boardColor, 2*tier-1, false, false, 0);
    city.computeBoundingBox();
    const skyline = city.boundingBox!.max.y;
    city.dispose();
    for (const { id } of Object.values(BUILDINGS)) for (const far of [false, true]) {
      const mesh = models.building(id, nation.boardColor, tier, true, false, far);
      const label = [id,tier,far].join("/");
      mesh.computeBoundingBox();
      expect(mesh.boundingBox!.max.y, label).toBeLessThan(skyline);
      const colors = mesh.getAttribute("color");
      const paintwork = [nation.boardColor, "#ffb532"];
      for (const paint of paintwork) {
        const swatch = setMiniatureColor(new Color(), paint);
        let found = false;
        for (let i = 0; i < colors.count && !found; i++)
          found = Math.abs(swatch.r-colors.getX(i)) + Math.abs(swatch.g-colors.getY(i)) +
            Math.abs(swatch.b-colors.getZ(i)) < .00001;
        expect(found, label + " " + paint).toBe(true);
      }
      mesh.dispose();
    }
  });
  it.each(works.filter(id => id !== "town"))("keeps the %s palette and silhouette independent of the city, except for the enamel pin", id => {
    for (const tier of [1,2,3] as const) for (const far of [false,true]) {
      const shapes = NATIONS.map(nation => {
        const mesh = MODEL_SETS[nation.id].building(id,nation.boardColor,tier,true,false,far);
        const p = mesh.getAttribute("position"), c = mesh.getAttribute("color");
        const enamel = setMiniatureColor(new Color(),nation.boardColor);
        const body = [];
        for (let i=0; i<p.count; i++) {
          if (Math.abs(c.getX(i)-enamel.r)+Math.abs(c.getY(i)-enamel.g)+Math.abs(c.getZ(i)-enamel.b)<.00001) continue;
          body.push(p.getX(i),p.getY(i),p.getZ(i),c.getX(i),c.getY(i),c.getZ(i));
        }
        expect(body.length/6).toBeGreaterThan(p.count*.9);
        expect(mesh.index!.count/3).toBeLessThan(1000);
        mesh.dispose();
        return body;
      });
      for (const shape of shapes.slice(1)) expect(shape).toEqual(shapes[0]);
    }
  });
  it.each(works.filter(id => id !== "town"))("keeps the working parts of %s in the same place across borders", id => {
    // Compare physical locations without paint, vertex order or duplicate
    // corners. This is a guard against layout drift, not a colour quota.
    for (const tier of [1,2,3] as const) for (const far of [false,true]) {
      const plans = NATIONS.map(nation => {
        const mesh = MODEL_SETS[nation.id].building(id,nation.boardColor,tier,true,false,far);
        const p = mesh.getAttribute("position");
        const anchors = new Set<number>();
        const key = (n: number) => Math.round(n*1000);
        for (let i=0; i<p.count; i++)
          anchors.add((key(p.getX(i))*2048+key(p.getY(i)))*2048+key(p.getZ(i)));
        mesh.dispose();
        return anchors;
      });
      const shared = [...plans[0]].filter(k => plans.every(plan => plan.has(k))).length;
      const largest = Math.max(...plans.map(plan => plan.size));
      expect(shared / largest, [id,tier,far].join("/")).toBeGreaterThan(.65);
    }
  });

  it.each(Object.values(BUILDINGS))("keeps a distinct national detail on $id at each of three stages", async ({ id }) => {
    const outlines = new Set<string>();
    for (const nation of NATIONS) {
      const models = MODEL_SETS[nation.id];
      const enamel = setMiniatureColor(new Color(), nation.boardColor);
      let height = 0;
      for (const tier of [1, 2, 3] as const) {
        const geometry = models.building(id, nation.boardColor, tier);
        const label = [nation.id, id, tier].join("/");
        const color = geometry.getAttribute("color");
        const vertices = geometry.getAttribute("position");
        let painted = 0;
        for (let i = 0; i < color.count; i++) {
          if (Math.abs(enamel.r - color.getX(i)) + Math.abs(enamel.g - color.getY(i)) +
              Math.abs(enamel.b - color.getZ(i)) < .00001) painted++;
        }
        expect(painted, label).toBeGreaterThan(3);
        expect(color.count, label).toBe(vertices.count);
        expect(geometry.index!.count / 3, label).toBeLessThan(6000);
        const distant = models.building(id, nation.boardColor, tier, true, false, true);
        expect(distant.index!.count / 3, label).toBeLessThan(2200);
        expect(distant.index!.count, label).toBeLessThan(geometry.index!.count);
        distant.computeBoundingBox();
        const { min: low, max: high } = distant.boundingBox!;
        expect(Math.max(-low.x, -low.z, high.x, high.z), label).toBeLessThanOrEqual(.5);
        distant.dispose();
        // Hash only coordinates. Painting a common shape five times would collide.
        const data = new Uint8Array(vertices.array.buffer, vertices.array.byteOffset, vertices.array.byteLength);
        const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", data.slice())).join(",");
        expect(outlines.has(hash), label).toBe(false);
        outlines.add(hash);
        geometry.computeBoundingBox();
        const { min, max } = geometry.boundingBox!;
        expect(Math.max(-min.x, -min.z, max.x, max.z), label).toBeLessThanOrEqual(.50);
        expect(max.y, label).toBeGreaterThan(height + .009);
        height = max.y;
        geometry.dispose();
      }
    }
  });
});

it.each([1, 2, 3] as const)("keeps the animated tier %i windmill within the tile throughout a revolution", tier => {
  const color = NATIONS[0].boardColor;
  const full = MODEL_SETS.imperia.building("windmill", color, tier);
  const tower = MODEL_SETS.imperia.building("windmill", color, tier, true, true);
  const rotor = windmillRotor(tier);
  expect(tower.index!.count + rotor.index!.count).toBe(full.index!.count);
  const points = rotor.getAttribute("position");
  const axis = new Vector3(-1, 0, 1).normalize();
  const hub = new Vector3(...windmillHub(tier));
  const p = new Vector3();
  // When the near model starts moving, its blades must still meet the static hub.
  const key = (point: Vector3) => point.toArray().map(n => n.toFixed(5)).join(",");
  const baked = full.getAttribute("position");
  const vertices = new Set(Array.from({ length: baked.count }, (_, i) => key(p.fromBufferAttribute(baked, i))));
  for (let i = 0; i < points.count; i++)
    expect(vertices.has(key(p.fromBufferAttribute(points, i).add(hub)))).toBe(true);
  let extent = 0, lowest = Infinity;
  for (let angle = 0; angle < 2 * Math.PI; angle += Math.PI / 72) {
    for (let i = 0; i < points.count; i++) {
      p.fromBufferAttribute(points, i).applyAxisAngle(axis, angle).add(hub);
      extent = Math.max(extent, Math.abs(p.x), Math.abs(p.z));
      lowest = Math.min(lowest, p.y);
    }
  }
  expect(lowest).toBeGreaterThan(0);
  expect(extent).toBeLessThan(.5);
  tower.dispose();
  rotor.dispose();
  full.dispose();
});
