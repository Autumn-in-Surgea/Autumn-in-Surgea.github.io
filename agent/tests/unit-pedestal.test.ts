import { NATIONS } from "../../src/nations/registry";
import { MODEL_SETS } from "../../src/nations/models";
import { BOARD_UNIT_SCALE } from "../../src/scene/unitMetrics";
import { expect, it } from "vitest";
import { danubianModels } from "../../src/nations/_shared/danubian";

const landPieces = [
  "warrior", "defender", "archer", "swordsman", "mindBender", "cloak", "dagger",
  "rider", "knight", "catapult", "giant",
] as const;

it.each(NATIONS)("grounds $name boots, hooves and wheels without a connecting base", nation => {
  const models = MODEL_SETS[nation.modelSet];
  for (const facing of ["left","right"] as const) for (const type of landPieces) {
    const {body, enamel} = models.unit(type,facing);
    const tag = type + "/" + facing;
    expect(body.boundingBox!.min.y,tag).toBeCloseTo(0,6);
    expect(enamel.boundingBox!.min.y,tag).toBeGreaterThan(0);
    // A disk or a horizontal bridge would touch the ground between the feet.
    const points = body.getAttribute("position");
    const sides = new Set<number>(), wheels = new Set<string>();
    for (let i=0;i<points.count;i++) {
      if (points.getY(i) > .001) continue;
      const x = points.getX(i), z = points.getZ(i);
      expect(Math.abs(x),tag).toBeGreaterThan(.01);
      sides.add(Math.sign(x));
      if (type === "giant") {
        expect(Math.abs(z),tag).toBeGreaterThan(.2);
        wheels.add(Math.sign(x) + "/" + Math.sign(z));
      }
    }
    expect(sides.size,tag).toBe(2);
    if (type === "giant") {
      expect(wheels.size,tag).toBe(4);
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
