import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { UNITS } from "../../src/game/data/config";
import type { UnitType } from "../../src/game/types";
import { head } from "../../src/nations/_shared/pawns/head";
import { Figure } from "../../src/nations/_shared/pawns/sculpt";
import { MODEL_SETS } from "../../src/nations/models";
import { NATIONS } from "../../src/nations/registry";
import { unitFacingYaw } from "../../src/scene/unitFacing";

const types = Object.keys(UNITS) as UnitType[];

describe("national board sculptures", () => {
  it("distinguishes Determia's service, work, steel, medical, felt, and sailor caps in both poses", () => {
    // Isolate the head: different equipment or coat colours must not mask
    // a regression that gives every crew the same hat.
    const roles = ["warrior","defender","swordsman","mindBender","cloak","raft"] as const;
    for (const facing of ["left","right"] as const) {
      const crowns = new Set<string>();
      for (const role of roles) {
        const figure = new Figure("determia",facing);
        head(figure,role);
        const { body, enamel } = figure.finish();
        const cap: number[] = [];
        for (const mesh of [body,enamel]) {
          const points = mesh.getAttribute("position");
          for (let i = 0; i < points.count; i++)
            if (points.getY(i) > .75) cap.push(points.getX(i),points.getY(i),points.getZ(i));
        }
        expect(cap.length,role).toBeGreaterThan(0);
        crowns.add(cap.join(","));
      }
      expect(crowns.size,facing).toBe(roles.length);
    }
  });

  it.each(NATIONS)("paints the $name infantry coat and headwear in the current owner's colour", nation => {
    const { enamel } = MODEL_SETS[nation.modelSet].unit("warrior");
    const points = enamel.getAttribute("position");
    // Verify paint on the actual body. A coloured pedestal alone is easy to
    // mistake for a complete uniform in an overhead view.
    const coat: number[] = [];
    const hat: number[] = [];
    for (let i = 0; i < points.count; i++) {
      const y = points.getY(i);
      if (y > .18 && y < .38) coat.push(points.getX(i));
      if (y > .6) hat.push(points.getX(i));
    }
    for (const section of [coat, hat]) {
      expect(Math.min(...section)).toBeLessThan(-.1);
      expect(Math.max(...section)).toBeGreaterThan(.1);
    }
  });

  it.each(NATIONS)("keeps one physical head and face-paint scale for all $name uniforms, riders and crews", nation => {
    const crew = ["warrior", "archer", "defender", "swordsman", "cloak", "dagger", "mindBender",
      "rider", "knight", "catapult", "giant", "raft", "dinghy"] as const;
    const models = MODEL_SETS[nation.modelSet];
    const horizontal = new Vector3(1,0,1).normalize();
    const vertical = new Vector3(-13,17,13).cross(horizontal).normalize();
    const up = new Vector3(0,1,0);
    for (const facing of ["left","right"] as const) for (const type of crew) {
      const { body, enamel } = models.unit(type,facing);
      const { min, max } = body.boundingBox!.clone().union(enamel.boundingBox!);
      expect(Math.max(-min.x, max.x, -min.z, max.z),type).toBeLessThanOrEqual(.5);
      expect(models.labelHeight(type),type).toBeGreaterThan(max.y+.1);
      const uv = body.getAttribute("uv"), positions = body.getAttribute("position");
      expect(uv.count).toBe(positions.count);
      // The final white atlas column is used for clothing. Measure opposed
      // points on the curved face itself, invariant under tilt and rotation.
      const skin = Array.from({ length: uv.count }, (_,i) => i).filter(i => uv.getX(i) < 5/6);
      expect(skin.length,type).toBeGreaterThan(0);
      const left = skin.reduce((a,b) => uv.getX(a) < uv.getX(b) ? a : b);
      const right = skin.reduce((a,b) => uv.getX(a) > uv.getX(b) ? a : b);
      const from = new Vector3().fromBufferAttribute(positions,left);
      const to = new Vector3().fromBufferAttribute(positions,right);
      expect(from.distanceTo(to),type).toBeCloseTo(.418,5);
      expect(uv.getX(right)-uv.getX(left),type).toBeCloseTo(.418/(6*.44),5);
      const y = skin.map(i => uv.getY(i));
      expect(Math.max(...y)-Math.min(...y),type).toBeCloseTo(.327/.72,5);
      // At both board headings, the far eye retains most of its projected
      // width. Testing only the unrotated face would miss the opposite pose.
      const faceAxis = to.sub(from).normalize().applyAxisAngle(up,unitFacingYaw[facing]);
      expect(Math.abs(faceAxis.dot(horizontal)),type).toBeGreaterThan(.87);
      // In the overhead projection, a level head in model space can still
      // look strongly tilted. Keep the eye line within 11° on screen.
      const slope = faceAxis.dot(vertical) / faceAxis.dot(horizontal);
      expect(Math.abs(slope),type).toBeLessThan(Math.tan(11*Math.PI/180));
      // The front and back of the widest ring have the same painted UV.
      // Their depth axis measures chin lift independently of the vehicle.
      const midU = (uv.getX(left)+uv.getX(right))/2;
      const axis = skin.filter(i => Math.abs(uv.getX(i)-midU)<1e-6 && Math.abs(uv.getY(i)-uv.getY(left))<1e-6);
      expect(axis.length,type).toBe(2);
      const depth = new Vector3().fromBufferAttribute(positions,axis[0])
        .sub(new Vector3().fromBufferAttribute(positions,axis[1])).normalize();
      expect(Math.abs(depth.y),type).toBeGreaterThan(.3);
      expect(Math.abs(depth.y),type).toBeLessThan(.47);
    }
  });

  it("builds a distinct, cached and paintable sculpture for every nation and unit", async () => {
    const poses = new Set<string>();
    for (const nation of NATIONS) {
      const models = MODEL_SETS[nation.modelSet];
      for (const type of types) {
        const label = nation.id + "/" + type;
        const pair = models.unit(type);
        expect(models.unit(type), label).toBe(pair);
        const fingerprints: string[] = [];
        for (const part of [pair.body, pair.enamel]) {
          const points = part.getAttribute("position");
          expect(points.count, label).toBeGreaterThan(2);
          expect(part.getAttribute("normal").count, label).toBe(points.count);
          expect(part.getAttribute("normal").array.every(Number.isFinite), label).toBe(true);
          expect(part.getAttribute("color").count, label).toBe(points.count);
          expect(Number.isFinite(part.boundingSphere?.radius), label).toBe(true);
          expect(part.getIndex()!.count % 3, label).toBe(0);
          const { min, max } = part.boundingBox!;
          expect(Math.max(-min.x, max.x, -min.z, max.z), label).toBeLessThanOrEqual(.5);
          expect(models.labelHeight(type), label).toBeGreaterThan(max.y + .1);
          const bytes = new Uint8Array(points.array.buffer, points.array.byteOffset, points.array.byteLength);
          const digest = await crypto.subtle.digest("SHA-256", bytes.slice());
          fingerprints.push(new Uint8Array(digest).join(","));
        }
        expect(pair.enamel.getAttribute("color").array.every(value => value === 1), label).toBe(true);
        const digest = fingerprints.join("/");
        expect(poses.has(digest), label).toBe(false);
        poses.add(digest);
      }
    }
    expect(poses.size).toBe(types.length * NATIONS.length);
    expect(MODEL_SETS.danubian.unit("warrior")).toBe(MODEL_SETS.imperia.unit("warrior"));
  });
});
