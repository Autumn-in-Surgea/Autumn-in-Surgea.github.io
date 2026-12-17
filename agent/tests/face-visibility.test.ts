import { Mesh, MeshBasicMaterial, Raycaster, Triangle, Vector3 } from "three";
import { assert, expect, it } from "vitest";
import { UNITS } from "../../src/game/data/config";
import { HEROES, HERO_IDS } from "../../src/game/story/heroes";
import type { HeroId, UnitType } from "../../src/game/types";
import { nationalUnits } from "../../src/nations/_shared/pawns";
import { portraitLayout } from "../../src/nations/_shared/pawns/face";
import { hasCrew } from "../../src/nations/_shared/pawns/fleet";
import { NATIONS, type NationId } from "../../src/nations/registry";
import { mapCameraDirection } from "../../src/scene/boardView";
import { unitFacingYaw, type UnitFacing } from "../../src/scene/unitFacing";

const material = new MeshBasicMaterial();
const up = new Vector3(0,1,0);
const headings = ["left","right"] as const;

function checkEyes(nation: NationId, type: UnitType, facing: UnitFacing, hero?: HeroId, companion?: HeroId) {
  const { body, enamel } = nationalUnits(nation).unit(type,facing,hero,companion);
  const meshes = [new Mesh(body,material),new Mesh(enamel,material)];
  const view = mapCameraDirection.clone().applyAxisAngle(up,-unitFacingYaw[facing]);
  const uv = body.getAttribute("uv"), positions = body.getAttribute("position"), indices = body.getIndex()!.array;
  const blank = Math.fround(portraitLayout(nation,hero).blankUV[0]);
  const label = [nation,type,facing,hero,companion].filter(Boolean).join("/");
  const point = (i: number, v: Vector3) => v.set(uv.getX(i),uv.getY(i),0);
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), weights = new Vector3();

  // Each character, including each half of a pair, has its own run of painted triangles.
  let heads = 0;
  for (let end = 0; end < indices.length;) {
    const start = end;
    end += 3;
    if (uv.getX(indices[start]) === blank) continue;
    while (end < indices.length && uv.getX(indices[end]) !== blank) end += 3;
    heads++;
    const { portraitUV } = portraitLayout(nation,heads === 1 ? hero : companion);
    for (const x of [-.085,.085]) {
      const eye = new Vector3(...portraitUV(x,-.029),0);
      const tag = `${label} head ${heads} eye ${x}`;
      // Resolve the painted centre back onto the curved cheek. The back
      // of the head repeats its UVs, so keep the point nearest the camera.
      let front: Vector3 | undefined;
      for (let i = start; i < end; i += 3) {
        const u = indices[i], v = indices[i+1], w = indices[i+2];
        if (!Triangle.getBarycoord(eye,point(u,a),point(v,b),point(w,c),weights)) continue;
        if (Math.min(weights.x,weights.y,weights.z) < -1e-6) continue;
        const hit = Triangle.getInterpolatedAttribute(positions,u,v,w,weights,new Vector3());
        if (!front || hit.dot(view) > front.dot(view)) front = hit;
      }
      assert(front,tag);
      const ray = new Raycaster(front.addScaledVector(view,2),view.clone().negate());
      expect(ray.intersectObjects(meshes,false)[0]?.distance,tag).toBeCloseTo(2,4);
    }
  }
  expect(heads,label).toBe(companion ? 2 : 1);
}

it.each(NATIONS)("keeps both eyes visible for every $name crew member", ({ id }) => {
  for (const unit of Object.values(UNITS)) {
    if (!hasCrew(unit.id)) continue;
    for (const side of headings) checkEyes(id,unit.id,side);
  }
});

it("keeps every story face clear on land and on both open boats", () => {
  for (const id of HERO_IDS) {
    const { type, nation } = HEROES[id];
    for (const role of [type,"raft","dinghy"] as const) for (const side of headings) {
      checkEyes(nation,role,side,id);
      if (id === "myoukin") checkEyes(nation,role,side,id,"oriha");
    }
  }
});
