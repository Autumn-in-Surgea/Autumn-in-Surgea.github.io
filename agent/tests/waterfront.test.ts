import { describe, expect, it } from "vitest";
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { MODEL_SETS } from "../../src/nations/models";
import { BUILDINGS } from "../../src/game/data/config";
import type { MonumentId } from "../../src/game/types";
import { mooringDeck, scaleOf } from "../../src/scene/buildingVisualTier";
import { pawnOffset } from "../../src/scene/boardStyle";
import { terrainHeight } from "../../src/scene/terrainElevation";
import { portGangway, portShore, waterMonument } from "../../src/scene/Waterfront";
import { battlefield } from "./helpers";

function waterGrid() {
  const state = battlefield();
  const tile = state.tiles[65];
  for (const t of state.tiles) t.terrain = "deep";
  tile.terrain = "shallow";
  tile.building = "port";
  return { tile, tiles: state.tiles, size: state.options.size, explored: new Set([tile.id]) };
}

const topMaterial = new MeshBasicMaterial({ side: DoubleSide });
function topAt(geometry: BufferGeometry, x: number, z: number) {
  const ray = new Raycaster(new Vector3(x,1,z), new Vector3(0,-1,0));
  return ray.intersectObject(new Mesh(geometry,topMaterial))[0]?.point.y;
}

describe("waterfront fittings", () => {
  it("leaves an offshore wharf freestanding and never follows an unexplored bank", () => {
    const props = waterGrid(), bank = props.tiles[props.tile.id+1];
    expect(portShore(props)).toBeUndefined();
    bank.terrain = "plain";
    expect(portShore(props)).toBeUndefined();
    props.explored.add(bank.id);
    expect(portShore(props)?.rotation).toBeCloseTo(-Math.PI/2);
    const hidden = props.tiles[props.tile.id-props.size];
    hidden.terrain = "mountain";
    expect(portShore(props)?.rotation).toBeCloseTo(-Math.PI/2);
  });

  it.each(["plain","mountain"] as const)("joins the existing wharf to the surface of a %s bank", (terrain) => {
    const props = waterGrid(), bank = props.tiles[props.tile.id+props.size];
    bank.terrain = terrain;
    props.explored.add(bank.id);
    const shore = portShore(props)!;
    const v = new Vector3(0,0,-1).applyAxisAngle(new Vector3(0,1,0),shore.rotation);
    expect(v.z).toBeCloseTo(1);
    expect(shore.rise).toBeCloseTo(terrainHeight(bank)-terrainHeight(props.tile));
    for (const tier of [1,2,3] as const) {
      const gangway = portGangway(shore.rise,tier);
      const join = .38 * scaleOf(tier);
      expect(topAt(gangway,0,-join-.001)).toBeCloseTo(mooringDeck,3);
      expect(topAt(gangway,0,-.499)).toBeCloseTo(shore.rise+.003,3);
      expect(topAt(gangway,0,-.19)).toBeUndefined();
      const pier = MODEL_SETS.imperia.building("port","#794300",tier);
      expect(topAt(pier,0,-join)).toBeCloseTo(mooringDeck,3);
      expect(topAt(pier,-join,0)).toBeCloseTo(mooringDeck,3);
      expect(topAt(pier,0,0)).toBeUndefined();
      pier.dispose();
      gangway.dispose();
    }
  });

  it("四面接岸时船向开阔水面错开，未知海岸不改变停船方向", () => {
    const game = battlefield(), tile = game.tiles[65], size = game.options.size;
    tile.building = "port";
    game.players[0].explored = [tile.id];
    const fallback = pawnOffset(game, tile);
    for (const delta of [-1, 1, -size, size]) {
      game.players[0].explored = [tile.id];
      expect(pawnOffset(game, tile)).toBe(fallback);
      game.players[0].explored.push(tile.id+delta);
      expect(Math.sign(pawnOffset(game, tile))).toBe(-Math.sign(delta));
      expect(Math.abs(pawnOffset(game, tile))).toBeLessThan(.13);
    }
  });

  it("has different grounded shorelines for every water-buildable monument", () => {
    const types = Object.values(BUILDINGS).filter(def => def.monument).map(def => def.id as MonumentId);
    expect(types).toHaveLength(7);
    const outlines = new Set<string>();
    for (const type of types) for (const tier of [1,2,3] as const) {
      const mesh = waterMonument(type,tier);
      mesh.computeBoundingBox();
      const {min,max} = mesh.boundingBox!;
      expect(min.y).toBeLessThan(0);
      expect(max.y).toBeGreaterThan(0);
      expect(Math.max(-min.x,-min.z,max.x,max.z)).toBeLessThan(0.5);
      if (tier===3) outlines.add(Array.from(mesh.getAttribute("position").array).join(","));
      mesh.dispose();
    }
    expect(outlines.size).toBe(types.length);
  });

  it("supports the entire plinth without covering the surrounding water", () => {
    for (const { id, monument } of Object.values(BUILDINGS)) if (monument) {
      for (const tier of [1,2,3] as const) {
        const bed = waterMonument(id as MonumentId,tier);
        const model = MODEL_SETS.imperia.building(id, "#794300", tier);
        const p = model.getAttribute("position");
        const contacts = new Set<number>();
        for (let i=0; i<p.count; i++) if (p.getY(i) < .0001) {
          const x = p.getX(i), z = p.getZ(i);
          contacts.add(Math.atan2(z,x));
          expect(topAt(bed,x,z), id).toBeGreaterThan(.02);
        }
        expect(contacts.size).toBeGreaterThanOrEqual(8);
        for (const side of [-1,1]) expect(topAt(bed,side*.34,0)).toBeUndefined();
        model.dispose();
        bed.dispose();
      }
    }
  });
});
