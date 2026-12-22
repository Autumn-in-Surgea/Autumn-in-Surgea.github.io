import { NATIONS } from "../../src/nations/registry";
import { MODEL_SETS } from "../../src/nations/models";
import { BOARD_UNIT_SCALE } from "../../src/scene/unitMetrics";
import { expect, it } from "vitest";
import { danubianModels } from "../../src/nations/_shared/danubian";

const landPieces = [
  "warrior", "defender", "archer", "swordsman", "mindBender", "cloak", "dagger",
  "rider", "knight", "catapult", "giant",
] as const;

it.each(NATIONS)("grounds $name boots, hooves, wheels and tracks without a connecting base", nation => {
  const models = MODEL_SETS[nation.modelSet];
  for (const facing of ["left","right"] as const) for (const type of landPieces) {
    const {body, enamel} = models.unit(type,facing);
    const tag = type + "/" + facing;
    expect(body.boundingBox!.min.y,tag).toBeCloseTo(0,6);
    expect(enamel.boundingBox!.min.y,tag).toBeGreaterThan(0);
    // A disk or a horizontal bridge would touch the ground between the feet.
    const points = body.getAttribute("position");
    const sides = new Set<number>(), treads = [new Set<number>(),new Set<number>()];
    for (let i=0;i<points.count;i++) {
      if (points.getY(i) > .001) continue;
      const x = points.getX(i), z = points.getZ(i);
      expect(Math.abs(x),tag).toBeGreaterThan(.01);
      sides.add(Math.sign(x));
      if (type === "giant") {
        expect(Math.abs(x),tag).toBeGreaterThan(.17);
        treads[Number(x > 0)].add(z);
      }
    }
    expect(sides.size,tag).toBe(2);
    if (type === "giant") {
      // The two separate track runs should rest on multiple shoes along
      // their length, including the stretch directly below the turret.
      for (const tread of treads) {
        expect(tread.size,tag).toBeGreaterThanOrEqual(12);
        expect(Math.min(...tread),tag).toBeLessThan(-.2);
        expect(Math.max(...tread),tag).toBeGreaterThan(.2);
        expect([...tread].some(z => Math.abs(z) < .04),tag).toBe(true);
      }
      const height = Math.max(body.boundingBox!.max.y,enamel.boundingBox!.max.y);
      expect(height * BOARD_UNIT_SCALE,tag).toBeLessThanOrEqual(1.02);
    }
  }
});

it("keeps action badge heights above the helmets and equipment of the taller pieces", () => {
  for (const type of landPieces) {
    const { body, enamel } = danubianModels.unit(type);
    body.computeBoundingBox();
    enamel.computeBoundingBox();
    const top = Math.max(body.boundingBox!.max.y, enamel.boundingBox!.max.y);
    expect(danubianModels.labelHeight(type) - top, type).toBeGreaterThan(.10);
  }
});
