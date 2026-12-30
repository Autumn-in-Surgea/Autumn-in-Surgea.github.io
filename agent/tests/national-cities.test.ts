import { describe, expect, it } from "vitest";
import { Mesh, OrthographicCamera, Raycaster, Vector3, type BufferGeometry } from "three";
import { cityLayoutSeed, MODEL_SETS } from "../../src/nations/models";
import { NATIONS } from "../../src/nations/registry";
import { glazes, Lot } from "../../src/nations/_shared/danubian/cityMasonry";
import { citySculpture } from "../../src/nations/_shared/danubian/cities";
import { cityPlan, districts } from "../../src/nations/_shared/danubian/cityPlan";
import { civicLandmark } from "../../src/nations/determia/landmark";
import { nation as determia } from "../../src/nations/determia";
import { BOARD_FACILITY_SCALE, cityRoofHeight } from "../../src/scene/buildingVisualTier";
import { mapCameraOffset } from "../../src/scene/boardView";
import { Miniature, miniatureMaterial } from "../../src/scene/miniature";

function fingerprint(geometry: BufferGeometry, attribute: string) {
  const data = geometry.getAttribute(attribute).array;
  const words = new Uint32Array(data.buffer, data.byteOffset, data.byteLength / 4);
  let hash = 2166136261;
  for (const word of words) hash = Math.imul(hash ^ word, 16777619);
  return hash;
}

const seeds = Array.from({ length: 64 }, (_, i) => i);
const allDistricts = districts.map(d => seeds.find(seed => cityPlan(seed, 5).district === d)!);

// Rasterize the front-facing triangles as a solid silhouette. This ignores
// changes to paint, window ornament, vertex order and internal seams.
function silhouette(geometry: BufferGeometry, camera: OrthographicCamera) {
  const p = geometry.getAttribute("position");
  const index = geometry.index!.array;
  const pixels = new Set<number>();
  const points = Array.from({ length: p.count }, (_, i) => new Vector3().fromBufferAttribute(p, i)
    .applyMatrix4(camera.matrixWorldInverse).multiplyScalar(64 * BOARD_FACILITY_SCALE));
  for (let i = 0; i < index.length; i += 3) {
    const a = points[index[i]], b = points[index[i + 1]], c = points[index[i + 2]];
    const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (area <= 0) continue;
    for (let y = Math.ceil(Math.min(a.y, b.y, c.y)); y <= Math.max(a.y, b.y, c.y); y++) {
      for (let x = Math.ceil(Math.min(a.x, b.x, c.x)); x <= Math.max(a.x, b.x, c.x); x++) {
        const u = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
        const v = (x - a.x) * (c.y - a.y) - (y - a.y) * (c.x - a.x);
        if (u >= 0 && v >= 0 && u + v <= area) pixels.add(y * 128 + x);
      }
    }
  }
  return pixels;
}

describe("national skylines", () => {
  it.each(NATIONS)("distinguishes all three $name landmarks at each level by outline alone", ({ id, color }) => {
    const camera = new OrthographicCamera();
    camera.position.copy(mapCameraOffset);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    for (let level = 1; level <= 8; level++) {
      const masks = ([0, 1, 2] as const).map(skyline => {
        const tower = citySculpture(id, color, level, false, false, 0, true,
          { district: "square", skyline, companions: () => {} });
        const mask = silhouette(tower, camera);
        tower.dispose();
        return mask;
      });
      for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) {
        const overlap = [...masks[a]].filter(pixel => masks[b].has(pixel)).length;
        const union = masks[a].size + masks[b].size - overlap;
        expect(overlap / union, `level ${level}, designs ${a} and ${b}`).toBeLessThan(.91);
      }
    }
  });

  it("holds all five street types through upgrades and preserves the old building of a heritage district", () => {
    const choices = new Set<string>();
    for (const seed of seeds) {
      const plan = cityPlan(seed, 5);
      choices.add(plan.district!);
      const parcels = (s: number) => {
        const { landmark, plots } = cityPlan(seed, s);
        return [landmark, ...plots].map(p => [p.kind, p.x, p.z, p.width, p.depth]);
      };
      for (const level of [6, 7, 8]) {
        const next = cityPlan(seed, level);
        expect(next.district).toEqual(plan.district);
        expect(parcels(level)).toEqual(parcels(5));
        if (plan.district === "heritage") {
          const hall = plan.plots.find(p => p.kind === "heritage")!;
          expect(hall.style).toBeGreaterThanOrEqual(1);
          expect(hall.style).toBeLessThanOrEqual(3);
          expect(next.plots.find(p => p.kind === "heritage")).toEqual(hall);
        }
      }
    }
    expect(choices).toEqual(new Set(districts));
  });

  it("separates contrasting surfaces at the street and roof joints seen from the board", () => {
    // Interior points of formerly coplanar patches, in tile coordinates for layout zero.
    const probes = [
      ["imperia", 3, -.35377, .06516, -.10906], // top step and landing
      ["imperia", 4, -.37839, .31082, -.09409], // curved corner and side wing
      ["imperia", 6, .05215, 1.15701, -.18070], // stone pier and gold trim
      ["determia", 1, -.23569, .16324, .09748], // canopy and columns
      ["determia", 6, .36199, .87116, -.02690], // reading room and lift glazing
      ["rina", 1, -.20106, .06360, -.17178], // octagonal foundation and rim
      ["ida", 6, .00703, .73760, -.22156], // arcade and sill
      ["nosta", 4, .24924, .28037, .40211], // mansard and ridge cap
    ] as const;
    const view = new Vector3(13, -17, -13).normalize();
    for (const [nation, level, x, y, z] of probes) {
      const city = new Mesh(citySculpture(nation, "#b3988a", level, true, false, 0, false, { skyline: 0 }), miniatureMaterial);
      const ray = new Raycaster(new Vector3(x, y, z).addScaledVector(view, -2), view);
      const [front, next] = ray.intersectObject(city);
      const id = nation + "/" + level;
      expect(front?.distance, id).toBeCloseTo(2, 1);
      if (next) expect(next.distance - front.distance, id).toBeGreaterThan(.00003);
      city.geometry.dispose();
    }
  });

  it("keeps Determia's roof aligned with development tokens at both zoom levels", () => {
    for (const simple of [false, true]) for (let level = 0; level <= 8; level++) {
      const geometry = MODEL_SETS.determia.city(determia.color, level, false, false, 0, simple);
      geometry.computeBoundingBox();
      expect(geometry.boundingBox!.max.y).toBeCloseTo(cityRoofHeight(level), 4);
      geometry.dispose();
    }
  });

  it.each(NATIONS)("keeps the $name landmark and capital flag fixed when walls are built", ({ id, color }) => {
    for (let level = 1; level <= 8; level++) for (const simple of [false, true]) {
      const seed = allDistricts[level % allDistricts.length];
      const open = citySculpture(id, color, level, true, false, seed, simple, { companions: () => {} });
      const walled = citySculpture(id, color, level, true, true, seed, simple, { companions: () => {} });
      const before = open.getAttribute("position").array;
      const after = walled.getAttribute("position").array;
      expect(after.length).toBeGreaterThan(before.length);
      expect(before.every((value, i) => value === after[i]), `level ${level}, simple=${simple}`).toBe(true);
      open.dispose();
      walled.dispose();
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

  it.each([0, 1, 2, 3, 4, 5, 6, 7, 8])("combines parcels, elevations and styles around a clear landmark at stage %i", stage => {
    const sites = new Set<string>(), roofs = new Set<string>();
    for (let x = 0; x < 64; x++) {
      const seed = cityLayoutSeed("national-skylines", { x, y: 1 });
      const plan = cityPlan(seed, stage);
      const { plots, landmark, district } = plan;
      expect(cityPlan(seed, stage)).toEqual(plan);
      sites.add(JSON.stringify(plots.map(p => [p.x, p.z, p.width, p.depth])));
      roofs.add(plots.map(p => p.style).join(","));
      expect(Math.abs(landmark.x) + landmark.width / 2).toBeLessThan(.5);
      expect(Math.abs(landmark.z) + landmark.depth / 2).toBeLessThan(.5);
      const occupied = [landmark];
      for (const p of plots) {
        expect(Math.abs(p.x) + p.width / 2).toBeLessThan(.5);
        expect(Math.abs(p.z) + p.depth / 2).toBeLessThan(.5);
        expect(occupied.every(q => Math.abs(p.x - q.x) > (p.width + q.width) / 2 ||
          Math.abs(p.z - q.z) > (p.depth + q.depth) / 2)).toBe(true);
        occupied.push(p);
      }
      if (stage >= 5) {
        expect(districts).toContain(district);
        const built = plots.filter(p => !["plaza", "garden", "tree"].includes(p.kind));
        expect(built.length).toBeGreaterThanOrEqual(2);
        expect(built.length).toBeLessThanOrEqual(4);
        expect(Math.max(...built.map(p => p.height))).toBeLessThan(landmark.height * .81);
        const footprint = occupied.reduce((sum, p) => sum + p.width * p.depth, 0);
        expect(footprint).toBeLessThan(.8);
      }
    }
    expect(sites.size).toBe(64);
    expect(roofs.size).toBeGreaterThan(16);
  });

  it.each([0, 1, 2, 3, 4, 5, 6, 7, 8])("sculpts distinct city layouts per country at stage %i in one tile", level => {
    const layouts = new Set<number>();
    const variants = level >= 5 ? allDistricts : [0, 1, 2, 3];
    for (const nation of NATIONS) {
      const models = MODEL_SETS[nation.id];
      for (const variant of variants) {
        const city = models.city(nation.color, level, level > 0, level > 0, variant);
        city.computeBoundingBox();
        const { min, max } = city.boundingBox!;
        const id = [nation.id, level, variant].join("/");
        expect(Math.max(-min.x, -min.z, max.x, max.z), id).toBeLessThan(.50);
        expect(min.y, id).toBeCloseTo(0);
        expect(max.y, id).toBeLessThan(level > 6 ? cityRoofHeight(level) + .1 : level === 6 ? 1.66 : level === 5 ? 1.33 : 1.24);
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
    expect(layouts.size).toBe(variants.length * NATIONS.length);
  });

  it.each(NATIONS)("raises the $name skyline from levels four to eight at both board scales", nation => {
    const camera = new OrthographicCamera();
    camera.position.set(-13, 17, 13);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const vertex = new Vector3();
    for (const simple of [false, true]) for (const variant of allDistricts) {
      const projectedTop = (level: number, skyline?: 0 | 1 | 2) => {
        const city = citySculpture(nation.id, nation.color, level, false, false, variant, simple, { skyline });
        const position = city.getAttribute("position");
        let top = 0;
        for (let i = 0; i < position.count; i++) {
          vertex.fromBufferAttribute(position, i).applyMatrix4(camera.matrixWorldInverse);
          top = Math.max(top, vertex.y);
        }
        city.dispose();
        return top;
      };
      const styles = [0, 1, 2] as const;
      const heights = [4, 5, 6, 7, 8].map(level => styles.map(style => projectedTop(level, style)));
      for (const [i, margin] of [.09, .19, .05, .05].entries())
        expect(Math.min(...heights[i+1]) - Math.max(...heights[i]), `level ${i+5}`).toBeGreaterThan(margin);
    }
  });

  it.each(NATIONS)("grows the $name skyline, retaining owner paint at every stage", nation => {
    const { city } = MODEL_SETS[nation.id];
    let previous = 0;
    for (let level = 1; level <= 8; level++) {
      const base = city(nation.color, level, false, false);
      const repainted = city("#a954ad", level, false, false);
      expect(fingerprint(base, "position")).toBe(fingerprint(repainted, "position"));
      expect(fingerprint(base, "color")).not.toBe(fingerprint(repainted, "color"));
      base.computeBoundingBox();
      expect(base.boundingBox!.max.y).toBeGreaterThan(previous + (level > 6 ? .11 : level >= 5 ? .28 : .05));
      previous = base.boundingBox!.max.y;
      base.dispose();
      repainted.dispose();
    }
  });
});
