import { expect, it } from "vitest";
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import type { UnitType } from "../../src/game/types";
import { danubianModels } from "../../src/nations/_shared/danubian";
import { gunboatMuzzle } from "../../src/nations/_shared/pawns/fleet";
import { MODEL_SETS } from "../../src/nations/models";
import { NATIONS } from "../../src/nations/registry";
import { unitFacingYaw } from "../../src/scene/unitFacing";
import { BOARD_UNIT_SCALE } from "../../src/scene/unitMetrics";

function measure(type: UnitType) {
  const { body, enamel } = danubianModels.unit(type);
  body.computeBoundingBox();
  enamel.computeBoundingBox();
  return body.boundingBox!.clone().union(enamel.boundingBox!);
}

it("keeps the bomber long while narrowing its full silhouette relative to the juggernaut", () => {
  const bomber = measure("bomber").getSize(new Vector3());
  const juggernaut = measure("juggernaut").getSize(new Vector3());
  expect(bomber.x).toBeLessThan(juggernaut.x * .7);
  expect(juggernaut.y).toBeGreaterThan(bomber.y * 1.5);
  expect(bomber.z).toBeCloseTo(.972, 3);
  expect(juggernaut.z).toBeCloseTo(.994, 3);
});

it.each(["raft", "dinghy", "pirate", "scout", "rammer", "bomber", "juggernaut"] as const)(
  "gives %s untoned faction enamel and stays within its board footprint",
  type => {
    const bounds = measure(type);
    // Project the hull itself. An axis-aligned box invents corners beside a tapered bow.
    const { body, enamel } = danubianModels.unit(type);
    for (const sign of [-1, 1]) {
      let min = Infinity, max = -Infinity;
      for (const geometry of [body, enamel]) {
        const p = geometry.getAttribute("position");
        for (let i = 0; i < p.count; i++) {
          const projected = (p.getX(i) + sign * p.getZ(i)) * Math.SQRT1_2;
          min = Math.min(min, projected);
          max = Math.max(max, projected);
        }
      }
      expect(max - min).toBeLessThan(1);
    }
    expect(danubianModels.labelHeight(type) - bounds.max.y).toBeGreaterThan(.1);
    enamel.computeBoundingBox();
    expect(enamel.boundingBox!.max.y - enamel.boundingBox!.min.y).toBeGreaterThan(.13);
    expect([...enamel.getAttribute("color").array].every(channel => channel === 1)).toBe(true);
  },
);

// The broad battleship has a sharply tapered bow. Test the vertices that
// actually reach the berth, including the gun muzzles, in both orientations.
it.each(NATIONS)("fits both $id warships in the port beside the wharf", ({id}) => {
  const vertex = new Vector3(), up = new Vector3(0,1,0);
  for (const type of ["bomber", "juggernaut"] as const) {
    for (const heading of ["left", "right"] as const) {
      const model = MODEL_SETS[id].unit(type,heading);
      let halfWidth = 0, extent = 0;
      for (const geometry of [model.body, model.enamel]) {
        const p = geometry.getAttribute("position");
        for (let i=0; i<p.count; i++) {
          vertex.fromBufferAttribute(p,i).applyAxisAngle(up,unitFacingYaw[heading]);
          halfWidth = Math.max(halfWidth,Math.abs(vertex.x + vertex.z)*Math.SQRT1_2);
          extent = Math.max(extent,Math.abs(vertex.x),Math.abs(vertex.z));
        }
      }
      expect(halfWidth*BOARD_UNIT_SCALE).toBeLessThan(.36);
      expect(extent*BOARD_UNIT_SCALE).toBeLessThan(.38);
    }
  }
});

it.each(NATIONS)("keeps $id gun flashes at the muzzle and the twin batteries clear of each other", ({id}) => {
  const material = new MeshBasicMaterial();
  function hit(type: "juggernaut" | "bomber", x: number, y: number) {
    const gun = new Mesh(MODEL_SETS[id].unit(type).body, material);
    const ray = new Raycaster(new Vector3(x,y,-1),new Vector3(0,0,1));
    return ray.intersectObject(gun)[0]?.point.z;
  }
  const [x,y,z] = gunboatMuzzle;
  expect(hit("bomber",x,y)).toBeCloseTo(z,4);
  for (const side of [-1,1]) {
    expect(hit("juggernaut",side*.096,.428)).toBeLessThan(-.46);
    expect(hit("juggernaut",side*.076,.68)).toBeLessThan(-.4);
  }
  material.dispose();
});
