import { describe, expect, it } from "vitest";
import { battlefield } from "./helpers";
import { terrainInlay } from "../../src/scene/TerrainInlays";
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { tileCap, tilePlinth } from "../../src/scene/BoardFrame";
import { developedLandscape, grove, mineSeams, mountain, resourceModel, siteLandscape } from "../../src/scene/landscape";
import { wildWheat } from "../../src/scene/wildWheat";
import { getTerrainAssets, MODEL_SETS, representativeTerrain } from "../../src/nations/models";
import { DEFAULT_TERRAIN_VARIANT, NATIONS } from "../../src/nations/registry";

it("resolves each configured tile variant to a complete terrain asset pack", () => {
  const imperial = getTerrainAssets(DEFAULT_TERRAIN_VARIANT);
  expect(representativeTerrain).toBe(imperial);
  expect(imperial.details.forest).toBe(grove);
  expect(imperial.details.mountain).toBe(mountain);
  expect(imperial.developed).toBe(developedLandscape);
  expect(imperial.resource).toBe(resourceModel);
  for (const nation of NATIONS) {
    const assets = getTerrainAssets(nation.terrainVariant);
    for (const terrain of ["plain", "forest", "mountain", "shallow", "deep"] as const) {
      const shell = assets.shells[terrain];
      expect(shell.cap.getAttribute("position").count).toBeGreaterThan(0);
      expect(shell.plinth.getAttribute("position").count).toBeGreaterThan(0);
      expect(shell.color).toBeTruthy();
      expect(shell.plinthColor).toBeTruthy();
    }
    expect(assets.ruin).toBeTypeOf("function");
    expect(assets.lighthouse).toBeTypeOf("function");
  }
});

describe("carved terrain tiles", () => {
  it("keeps the cap pickable across its full playing face and bevel", () => {
    const mesh = new Mesh(tileCap, new MeshBasicMaterial());
    const ray = new Raycaster();
    for (const [x,z] of [[0,0], [0.47,0], [-0.47,0.46], [0.46,-0.47]]) {
      ray.set(new Vector3(x,1,z), new Vector3(0,-1,0));
      const hit = ray.intersectObject(mesh)[0];
      expect(hit?.point.y).toBeCloseTo(0.015);
    }
    ray.set(new Vector3(0.49,1,0), new Vector3(0,-1,0));
    expect(ray.intersectObject(mesh)[0]?.point.y).toBeLessThan(0.015);
    ray.set(new Vector3(0.51,1,0), new Vector3(0,-1,0));
    expect(ray.intersectObject(mesh)).toHaveLength(0);
    mesh.material.dispose();
  });

  it("keeps rising terrain sides pickable from each cardinal direction", () => {
    const mesh = new Mesh(tilePlinth, new MeshBasicMaterial());
    for (const [dx,dz] of [[1,0], [0,1], [-1,0], [0,-1]]) {
      const hit = new Raycaster(new Vector3(dx,0,dz), new Vector3(-dx,0,-dz)).intersectObject(mesh)[0];
      expect(hit?.distance).toBeLessThan(0.55);
    }
    mesh.material.dispose();
  });

  it.each([["grove", grove, .583, .74], ["mountain", mountain, .52, .82]] as const)(
    "preserves the %s skyline and footprint at both levels of detail", (_, sculpt, height, width) => {
      const detailed = sculpt(false), distant = sculpt(true);
      for (const model of [detailed, distant]) {
        model.computeBoundingBox();
        const { min, max } = model.boundingBox!;
        expect(Math.max(-min.x, -min.z, max.x, max.z)).toBeLessThan(0.475);
        expect(max.x - min.x).toBeGreaterThan(width);
        expect(max.z - min.z).toBeGreaterThan(.65);
        expect(max.y).toBeCloseTo(height, 3);
      }
      expect(distant.index!.count).toBeLessThan(detailed.index!.count / 2);
      expect(distant.boundingBox!.max.y).toBeCloseTo(detailed.boundingBox!.max.y, 5);
      detailed.dispose();
      distant.dispose();
    },
  );

  it("keeps trees and bedrock on developed tiles while leaving the working front of the site clear", () => {
    const tile = battlefield().tiles.find(t => !t.cityId)!;
    expect(siteLandscape({ ...tile, terrain: "forest", building: "lumberHut" })).toBe("forestEdge");
    expect(siteLandscape({ ...tile, terrain: "forest", building: "forge" })).toBe("forestEdge");
    expect(siteLandscape({ ...tile, terrain: "plain", building: "forge" })).toBeNull();
    expect(siteLandscape({ ...tile, terrain: "mountain", building: "mine" })).toBe("quarry");
    expect(siteLandscape({ ...tile, terrain: "mountain", building: "mountainTemple" })).toBe("ridge");
    const ray = new Raycaster(new Vector3(0.07, 1, 0.18), new Vector3(0, -1, 0));
    for (const kind of ["forestEdge", "quarry", "ridge"] as const) {
      for (const simple of [false, true]) {
        const mesh = new Mesh(developedLandscape(kind, simple), new MeshBasicMaterial());
        expect(ray.intersectObject(mesh, false)).toHaveLength(0);
        mesh.geometry.computeBoundingBox();
        expect(mesh.geometry.boundingBox!.min.z).toBeGreaterThan(-0.5);
        expect(mesh.geometry.boundingBox!.max.y).toBeGreaterThan(0.30);
        mesh.material.dispose();
        mesh.geometry.dispose();
      }
    }
  });
  it("retains the standing trees, peaks, front wheat row and outer seams after development", () => {
    // Matching both position and paint rejects replacement terrain with a vaguely similar outline.
    const painted = (geometry: ReturnType<typeof grove>) => {
      const points = geometry.getAttribute("position"), colors = geometry.getAttribute("color");
      const vertices = new Set<string>();
      for (let i = 0; i < points.count; i++) {
        vertices.add([points.getX(i), points.getY(i), points.getZ(i), colors.getX(i), colors.getY(i), colors.getZ(i)].join("/"));
      }
      geometry.dispose();
      return vertices;
    };
    const retained = (original: Set<string>, after: Set<string>) =>
      Array.from(original).filter(vertex => after.has(vertex)).length / original.size;

    for (const simple of [true, false]) {
      const woods = painted(grove(simple)), rock = painted(mountain(simple));
      for (const site of ["forestEdge", "forestShrine", "quarry", "ridge"] as const) {
        const native = site.startsWith("forest") ? woods : rock;
        const worked = painted(developedLandscape(site, simple));
        const stable = painted(developedLandscape(site, simple, "standing"));
        expect(retained(native, worked), site).toBeGreaterThan(.54);
        expect(retained(stable, worked), site).toBe(1);
      }
      const wheat = painted(resourceModel("crop", simple)), rows = painted(wildWheat(simple, 0, true));
      const ore = painted(resourceModel("ore", simple));
      const seams = painted(mineSeams("remaining", simple)), extracted = painted(mineSeams("extracted", simple));
      expect(new Set([...seams, ...extracted])).toEqual(ore);
      expect(retained(extracted, seams)).toBe(0);
      // The front row stays put while three rows move forward for the barn.
      expect(retained(wheat, rows)).toBe(.25);
      for (const tier of [1, 2, 3] as const) {
        const model = (type: "farm" | "mine", stock: boolean) =>
          painted(MODEL_SETS.imperia.building(type, "#94735b", tier, stock, false, simple));
        expect(retained(rows, model("farm", true))).toBe(1);
        const mine = model("mine", true);
        expect(retained(seams, mine)).toBe(1);
        expect(retained(extracted, mine)).toBe(0);
        // During construction the renderer supplies these layers separately.
        expect(retained(rows, model("farm", false))).toBe(0);
        expect(retained(seams, model("mine", false))).toBe(0);
      }
    }
  });

  it.each([false, true])("keeps sixteen ears in four rows and leaves space behind the farm (distant %s)", simple => {
    const columns = [-.3, -.1, .1, .3];
    for (const layout of [0, 1, 2, 3]) for (const farm of [false, true]) {
      const rows = farm ? [-.135, .01, .155, .3] : columns;
      const mesh = wildWheat(simple, layout, farm);
      const points = mesh.getAttribute("position");
      const ears = new Set<number>();
      // Read the ears themselves, excluding blades and the furrows below them.
      for (let i = 0; i < points.count; i++) {
        if (points.getY(i) < .106) continue;
        const col = columns.findIndex(x => Math.abs(x - points.getX(i)) < .045);
        const row = rows.findIndex(z => Math.abs(z - points.getZ(i)) < .045);
        expect(col >= 0 && row >= 0).toBe(true);
        ears.add(row * 4 + col);
      }
      expect(ears.size).toBe(16);
      mesh.computeBoundingBox();
      expect(mesh.boundingBox!.min.z).toBeGreaterThan(farm ? -.201 : -.35);
      expect(mesh.boundingBox!.min.y).toBeGreaterThanOrEqual(-.002);
      expect(mesh.boundingBox!.min.y).toBeLessThanOrEqual(0);
      expect(mesh.boundingBox!.max.y).toBeLessThan(.14);
      mesh.dispose();
    }
  });

  it.each([true, false])("keeps two unequal fruit silhouettes together across the tile center (distant %s)", simple => {
    const material = new MeshBasicMaterial();
    const orchard = new Mesh(resourceModel("fruit", simple), material);
    const ray = new Raycaster(), down = new Vector3(0, -1, 0);
    function height(x: number, z = 0) {
      ray.set(new Vector3(x, 1, z), down);
      return ray.intersectObject(orchard)[0]?.point.y ?? 0;
    }
    expect(height(-.14)).toBeGreaterThan(height(.16) + .04);
    expect(height(.16)).toBeGreaterThan(.2);
    expect(height(0)).toBeGreaterThan(.2);
    for (const edge of [-.35, .35]) {
      expect(height(edge)).toBe(0);
      expect(height(0, edge)).toBe(0);
    }
    material.dispose();
    orchard.geometry.dispose();
  });

  it.each([
    // Width, depth, height in tile units and the distant triangle budget
    // relative to the detailed mesh. The stag and vein sit in front of terrain.
    ["fruit", .635, .535, .347, .55], ["crop", .675, .67, .135, .25],
    ["ore", .615, .293, .335, .55], ["animal", .482, .314, .476, .5],
    ["fish", .61, .56, .196, .4], ["starfish", .612, .59, .145, .2],
  ] as const)(
    "keeps %s prominent and inside its tile at both zoom levels", (kind, width, depth, height, ratio) => {
      const near = resourceModel(kind, false), far = resourceModel(kind, true);
      try {
        for (const geometry of [near, far]) {
          geometry.computeBoundingBox();
          const { min, max } = geometry.boundingBox!;
          expect(Math.abs(max.x - min.x - width)).toBeLessThan(.015);
          expect(Math.abs(max.z - min.z - depth)).toBeLessThan(.025);
          expect(Math.abs(max.y - height)).toBeLessThan(.008);
          expect(Math.abs(min.y)).toBeLessThan(.014);
          expect(Math.max(-min.x, -min.z, max.x, max.z)).toBeLessThan(.42);
          if (kind === "ore" || kind === "animal") expect(min.z).toBeGreaterThan(.05);
        }
        expect(Math.abs(far.boundingBox!.max.y - near.boundingBox!.max.y)).toBeLessThan(.008);
        expect(far.index!.count).toBeLessThan(near.index!.count * ratio);
      } finally {
        near.dispose();
        far.dispose();
      }
    },
  );
});


describe("plain and sea ornament", () => {
  it.each(["plain", "shallow", "deep"] as const)("keeps the same %s inlay across coordinates and terrain packs", terrain => {
    const game = battlefield();
    const tile = game.tiles.find(t => terrainInlay(game, t))!;
    const clear = { ...tile, terrain };
    expect(terrainInlay(game, clear)).toBeTruthy();
    expect(terrainInlay(game, { ...clear, x: 6, y: 5, terrainVariant: "nosta" })).toEqual(terrainInlay(game, clear));
  });

  it.each([["plain","crop","organization"], ["deep","starfish","fishing"]] as const)(
    "preserves the same %s marks over a resource until it can be seen", (terrain, resource, reveal) => {
      const game = battlefield();
      game.players[0].technologies = [];
      for (const tile of game.tiles) tile.terrain = terrain;
      const tile = game.tiles.find(t => terrainInlay(game, t))!;
      const bare = terrainInlay(game, tile);
      tile.resource = resource;
      expect(terrainInlay(game, tile)).toEqual(bare);
      game.players[0].technologies.push(reveal);
      expect(terrainInlay(game, tile)).toBeNull();
    },
  );
  it("keeps city lots, roads and ruins clear and moves the original inlay to the edge of developed lots", () => {
    const game = battlefield();
    const tile = game.tiles.find(t => terrainInlay(game,t))!;
    for (const patch of [{ road:true }, { cityId:"capital" }, { ruin:true }, { lighthouse:true }]) {
      expect(terrainInlay(game,{ ...tile, ...patch })).toBeNull();
    }
    for (const [terrain, building] of [["plain","farm"], ["shallow","port"]] as const) {
      const worked = terrainInlay(game, { ...tile, terrain, building });
      expect(worked?.terrain).toBe(terrain);
      expect(worked!.z).toBeGreaterThan(.29);
    }
  });
});
