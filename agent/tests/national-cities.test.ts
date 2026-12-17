import { describe, expect, it } from "vitest";
import { Mesh, OrthographicCamera, Raycaster, Vector3, type BufferGeometry } from "three";
import { cityLayoutSeed, MODEL_SETS } from "../../src/nations/models";
import { NATIONS } from "../../src/nations/registry";
import { glazes, Lot } from "../../src/nations/_shared/danubian/cityMasonry";
import { cityPlan } from "../../src/nations/_shared/danubian/cityPlan";
import { civicLandmark } from "../../src/nations/determia/landmark";
import { nation as determia } from "../../src/nations/determia";
import { cityRoofHeight } from "../../src/scene/buildingVisualTier";
import { Miniature, miniatureMaterial } from "../../src/scene/miniature";

function fingerprint(geometry: BufferGeometry, attribute: string) {
  const data = geometry.getAttribute(attribute).array;
  const words = new Uint32Array(data.buffer, data.byteOffset, data.byteLength / 4);
  let hash = 2166136261;
  for (const word of words) hash = Math.imul(hash ^ word, 16777619);
  return hash;
}

describe("national skylines", () => {
  it("separates contrasting surfaces at the street and roof joints seen from the board", () => {
    // Interior points of formerly coplanar patches, in tile coordinates for layout zero.
    const probes = [
      ["imperia", 3, -.35377, .06516, -.10906], // top step and landing
      ["imperia", 4, -.37839, .31082, -.09409], // curved corner and side wing
      ["imperia", 6, -.18991, 1.33102, -.05436], // stone pier and gold trim
      ["determia", 1, -.23569, .16324, .09748], // canopy and columns
      ["determia", 6, .00264, .87921, .02950], // reading room and lift glazing
      ["rina", 1, -.20106, .06360, -.17178], // octagonal foundation and rim
      ["ida", 6, -.21455, .74721, -.09277], // arcade and sill
      ["nosta", 4, .24924, .28037, .40211], // mansard and ridge cap
    ] as const;
    const view = new Vector3(13, -17, -13).normalize();
    for (const [nation, level, x, y, z] of probes) {
      const city = new Mesh(MODEL_SETS[nation].city("#b3988a", level, true, false, 0), miniatureMaterial);
      const ray = new Raycaster(new Vector3(x, y, z).addScaledVector(view, -2), view);
      const [front, next] = ray.intersectObject(city);
      const id = nation + "/" + level;
      expect(front?.distance, id).toBeCloseTo(2, 1);
      if (next) expect(next.distance - front.distance, id).toBeGreaterThan(.00003);
      city.geometry.dispose();
    }
  });

  it("keeps Determia's roof aligned with development tokens at both zoom levels", () => {
    for (const simple of [false, true]) for (let level = 0; level <= 6; level++) {
      const geometry = MODEL_SETS.determia.city(determia.color, level, false, false, 0, simple);
      geometry.computeBoundingBox();
      expect(geometry.boundingBox!.max.y).toBeCloseTo(cityRoofHeight(level), 4);
      geometry.dispose();
    }
  });

  it.each([5, 6])("preserves the opening between the piers of Determia's level %i clock tower", level => {
    // Isolate the central lot from the surrounding streets. Look horizontally
    // along the board diagonal at the clock, through the void and at the gallery.
    for (const simple of [false, true]) {
      const model = new Miniature();
      civicLandmark(new Lot(model, glazes("determia", determia.color), 0, 0, 1, 1, 1, simple), level);
      const landmark = new Mesh(model.finish(), miniatureMaterial);
      const solid = (height: number) => new Raycaster(new Vector3(-1, height, 1),
        new Vector3(1, 0, -1).normalize()).intersectObject(landmark).length > 0;
      expect(solid(.82)).toBe(true);
      expect(solid(.53)).toBe(false);
      expect(solid(.44)).toBe(level === 6);
      landmark.geometry.dispose();
    }
  });

  it.each([0, 1, 2, 3, 4, 5, 6])("combines parcels, elevations and styles around a clear landmark at stage %i", stage => {
    const sites = new Set<string>(), roofs = new Set<string>();
    for (let x = 0; x < 64; x++) {
      const seed = cityLayoutSeed("national-skylines", { x, y: 1 });
      const plots = cityPlan(seed, stage);
      expect(cityPlan(seed, stage)).toEqual(plots);
      sites.add(JSON.stringify(plots.map(p => [p.x, p.z, p.width, p.depth])));
      roofs.add(plots.map(p => p.style).join(","));
      const occupied = [stage < 5
        ? { x: -.116, z: -.119, width: .598, depth: .54 }
        : { x: -.091, z: -.092, width: .268, depth: .277 }];
      for (const p of plots) {
        expect(Math.abs(p.x) + p.width / 2).toBeLessThan(.5);
        expect(Math.abs(p.z) + p.depth / 2).toBeLessThan(.5);
        expect(occupied.every(q => Math.abs(p.x - q.x) > (p.width + q.width) / 2 ||
          Math.abs(p.z - q.z) > (p.depth + q.depth) / 2)).toBe(true);
        occupied.push(p);
      }
      if (stage >= 5) {
        const offices = plots.filter(p => p.kind === "office");
        expect(offices).toHaveLength(12);
        const front = offices.filter(p => p.x < 0 && p.z > 0);
        expect(Math.max(...front.map(p => p.height))).toBeLessThan(stage === 5 ? .43 : .69);
      }
    }
    expect(sites.size).toBe(64);
    expect(roofs.size).toBeGreaterThan(16);
  });

  it.each([0, 1, 2, 3, 4, 5, 6])("sculpts distinct city layouts per country at stage %i in one tile", level => {
    const layouts = new Set<number>();
    for (const nation of NATIONS) {
      const models = MODEL_SETS[nation.id];
      for (const variant of [0, 1, 2, 3]) {
        const city = models.city(nation.color, level, level > 0, level > 0, variant);
        city.computeBoundingBox();
        const { min, max } = city.boundingBox!;
        const id = [nation.id, level, variant].join("/");
        expect(Math.max(-min.x, -min.z, max.x, max.z), id).toBeLessThan(.50);
        expect(min.y, id).toBeCloseTo(0);
        expect(max.y, id).toBeLessThan(level === 6 ? 1.66 : level === 5 ? 1.33 : 1.24);
        expect(Number.isFinite(city.boundingSphere?.radius), id).toBe(true);
        expect(city.getAttribute("normal").count).toBe(city.getAttribute("position").count);
        expect(city.getAttribute("color").count).toBe(city.getAttribute("position").count);
        expect(city.index!.count / 3, id).toBeLessThan(14000);
        expect(city.index!.array.BYTES_PER_ELEMENT, id).toBe(2);
        const distant = models.city(nation.color, level, level > 0, level > 0, variant, true);
        distant.computeBoundingBox();
        const far = distant.boundingBox!;
        expect(Math.max(-far.min.x, -far.min.z, far.max.x, far.max.z), id).toBeLessThan(.5);
        expect(far.min.y, id).toBeCloseTo(0);
        expect(Math.abs(far.max.y - max.y), id).toBeLessThan(.021);
        expect(distant.index!.count / 3, id).toBeLessThan(4000);
        expect(distant.index!.count, id).toBeLessThan(city.index!.count / 2);
        distant.dispose();
        layouts.add(fingerprint(city, "position"));
        city.dispose();
      }
    }
    // Recolouring a shared geometry is insufficient to pass this check.
    expect(layouts.size).toBe(4 * NATIONS.length);
  });

  it.each(NATIONS)("raises the $name skyline from levels four to six at both board scales", nation => {
    const camera = new OrthographicCamera();
    camera.position.set(-13, 17, 13);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const vertex = new Vector3();
    for (const simple of [false, true]) for (const variant of [0, 1, 2, 3]) {
      const [fourth, fifth, sixth] = [4, 5, 6].map(level => {
        const city = MODEL_SETS[nation.id].city(nation.color, level, false, false, variant, simple);
        const position = city.getAttribute("position");
        let top = 0;
        for (let i = 0; i < position.count; i++) {
          vertex.fromBufferAttribute(position, i).applyMatrix4(camera.matrixWorldInverse);
          top = Math.max(top, vertex.y);
        }
        city.dispose();
        return top;
      });
      expect(fifth - fourth).toBeGreaterThan(.09);
      expect(sixth - fifth).toBeGreaterThan(.19);
    }
  });

  it.each(NATIONS)("grows the $name skyline, retaining owner paint at every stage", nation => {
    const { city } = MODEL_SETS[nation.id];
    let previous = 0;
    for (let level = 1; level <= 6; level++) {
      const base = city(nation.color, level, false, false);
      const repainted = city("#a954ad", level, false, false);
      expect(fingerprint(base, "position")).toBe(fingerprint(repainted, "position"));
      expect(fingerprint(base, "color")).not.toBe(fingerprint(repainted, "color"));
      base.computeBoundingBox();
      expect(base.boundingBox!.max.y).toBeGreaterThan(previous + (level >= 5 ? .28 : .05));
      previous = base.boundingBox!.max.y;
      base.dispose();
      repainted.dispose();
    }
  });
});
