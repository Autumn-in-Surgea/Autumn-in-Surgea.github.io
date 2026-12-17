import { describe, expect, it } from "vitest";
import { HEROES, HERO_IDS } from "../../src/game/story/heroes";
import { MODEL_SETS } from "../../src/nations/models";
import { getNation } from "../../src/nations/registry";
import { heroLabelShift } from "../../src/scene/unitModels";
import { unitFacingYaw } from "../../src/scene/unitFacing";
import { portraitLayout } from "../../src/nations/_shared/pawns/face";

describe("story character sculptures", () => {
  it("keeps both faces clear in formation or on deck, with Oriha on screen right", () => {
    const { type } = HEROES.myoukin;
    const models = MODEL_SETS.imperia;
    const columns = HERO_IDS.length + 1;
    const faces = (["myoukin","oriha"] as const).map(id =>
      Math.floor(portraitLayout("imperia",id).portraitUV(0,0)[0] * columns));
    for (const pose of [type, "raft", "dinghy"] as const) {
      for (const side of ["left", "right"] as const) {
        const label = pose + "/" + side;
        const pair = models.unit(pose, side, "myoukin", "oriha");
        expect(models.unit(pose, side, "myoukin", "oriha")).toBe(pair);
        expect(models.unit(pose, side, "myoukin")).not.toBe(pair);
        expect(models.unit(pose, side, "oriha")).not.toBe(pair);
        const { min, max } = pair.body.boundingBox!.clone().union(pair.enamel.boundingBox!);
        expect(Math.max(-min.x, max.x, -min.z, max.z), label).toBeLessThanOrEqual(.5);
        expect(min.y, label).toBeGreaterThanOrEqual(0);
        if (pose === type) expect(min.y, label).toBeCloseTo(0,6);
        expect(models.labelHeight(pose,"myoukin","oriha"), label).toBeGreaterThan(max.y + .08);
        const uv = pair.body.getAttribute("uv"), p = pair.body.getAttribute("position");
        const horizontal: number[][] = [[],[]];
        const yaw = unitFacingYaw[side];
        for (let i=0;i<uv.count;i++) {
          const slot = faces.indexOf(Math.floor(uv.getX(i)*columns));
          if (slot < 0) continue;
          // Both faces belong to the open-eye row of the portrait atlas.
          if (uv.getY(i) <= .5) throw new Error("invalid face projection");
          const x = p.getX(i), z = p.getZ(i);
          horizontal[slot].push(((x + z)*Math.cos(yaw) + (z - x)*Math.sin(yaw))*Math.SQRT1_2);
        }
        const [lead, attendant] = horizontal;
        expect(lead.length, label).toBeGreaterThan(300);
        expect(attendant.length, label).toEqual(lead.length);
        expect(Math.max(...lead), label).toBeLessThan(Math.min(...attendant) - .04);
      }
    }
  });

  it("nudges only adjacent nameplates behind the pair away from their faces", () => {
    const pair = { x: 13, y: 23 };
    expect(heroLabelShift({ x:14, y:23 }, pair)).toBeGreaterThan(0);
    expect(heroLabelShift({ x:13, y:22 }, pair)).toBeLessThan(0);
    expect(heroLabelShift(pair, pair)).toBe(0);
    expect(heroLabelShift({ x:12, y:23 }, pair)).toBe(0);
    expect(heroLabelShift({ x:14, y:23 })).toBe(0);
  });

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
          if (pose === type) expect(min.y, label).toBeCloseTo(0,6);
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
