import { describe, expect, it } from "vitest";
import { HEROES, HERO_IDS } from "../../src/game/story/heroes";
import { MODEL_SETS } from "../../src/nations/models";
import { getNation } from "../../src/nations/registry";

describe("story character sculptures", () => {
  it("keeps unique faces and sculpts on foot, on horseback and on open boats", () => {
    const faceColumns = new Set<number>();
    for (const id of HERO_IDS) {
      const { nation, type } = HEROES[id];
      const models = MODEL_SETS[getNation(nation)!.modelSet];
      const columns = new Set<number>();
      for (const pose of [type, "raft", "dinghy"] as const) {
        for (const side of ["left", "right"] as const) {
          const label = [id, pose, side].join("/");
          const pair = models.unit(pose, side, id);
          expect(models.unit(pose, side, id)).toBe(pair);
          expect(pair).not.toBe(models.unit(pose, side));
          const { min, max } = pair.body.boundingBox!.clone().union(pair.enamel.boundingBox!);
          expect(Math.max(-min.x, max.x, -min.z, max.z), label).toBeLessThanOrEqual(.5);
          expect(min.y, label).toBeGreaterThanOrEqual(0);
          expect(models.labelHeight(pose, id), label).toBeGreaterThan(max.y + .08);
          const uv = pair.body.getAttribute("uv");
          expect(uv.count).toEqual(pair.body.getAttribute("position").count);
          for (let i = 0; i < uv.count; i++) {
            const column = Math.floor(uv.getX(i) * (HERO_IDS.length + 1));
            if (column !== HERO_IDS.length) columns.add(column);
          }
          expect(pair.enamel.getAttribute("color").array.every(value => value === 1), label).toBe(true);
        }
      }
      expect(columns.size, id).toBe(1);
      faceColumns.add([...columns][0]);
    }
    expect(faceColumns.size).toBe(HERO_IDS.length);
  });

  it("reuses uncrewed vessels without repainting ordinary units", () => {
    for (const id of HERO_IDS) {
      const { nation, type } = HEROES[id];
      const models = MODEL_SETS[getNation(nation)!.modelSet];
      expect(models.unit(type, "left", id)).not.toBe(models.unit(type, "right", id));
      for (const ship of ["scout", "rammer", "bomber"] as const) {
        expect(models.unit(ship, "left", id)).toBe(models.unit(ship));
      }
    }
  });
});
