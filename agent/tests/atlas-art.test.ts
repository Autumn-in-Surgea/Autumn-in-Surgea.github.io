import { describe, expect, it } from "vitest";
import { BUILDINGS } from "../../src/game/data/config";
import { NATIONS } from "../../src/nations/registry";
import { Pen } from "../../src/scene/atlas/pen";
import { Color, OrthographicCamera, Vector3 } from "three";
import { mapCameraOffset } from "../../src/scene/boardView";
import { project } from "../../src/scene/atlas/iso";
import { hub, millScale } from "../../src/scene/atlas/works";
import { anchor, scaleOf, paint, type Plate } from "../../src/scene/atlas/plates";

// Record vector commands including their local frames, independent of browser antialiasing.
class Trace extends Pen {
  commands: unknown[] = [];
  constructor() { super({} as CanvasRenderingContext2D); }
  override path(...args: Parameters<Pen["path"]>) { this.commands.push(["path", ...args]); }
  override line(...args: Parameters<Pen["line"]>) { this.commands.push(["line", ...args]); }
  override oval(...args: Parameters<Pen["oval"]>) { this.commands.push(["oval", ...args]); }
  override transform(a:number,b:number,c:number,d:number,x:number,y:number,draw:()=>void) {
    this.commands.push(["plane",a,b,c,d,x,y]);
    draw();
    this.commands.push("end");
  }
  override at(x: number, y: number, scale: number, draw: () => void, angle = 0, mirror = false) {
    this.commands.push([x, y, scale, angle, mirror]);
    draw();
    this.commands.push("end");
  }
}

function draw(art: Plate) {
  const trace = new Trace();
  paint(trace, art);
  return trace.commands;
}

describe("地图矢量图层", () => {
  it("阵营标色不与物产和农田的颜料混淆", () => {
    const art: Plate[] = (["crop", "ore", "animal", "fish", "fruit", "starfish"] as const)
      .map(type => ({ kind:"resource", type }));
    art.push({ kind:"facility", nation:"nosta", type:"farm", tier:3, color:"#000000" });
    const swatches = new Set(art.flatMap(draw).flat().filter((v): v is string =>
      typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v)));
    const vector = (hex: string) => new Vector3(...new Color(hex).convertLinearToSRGB().toArray());
    expect(swatches.size).toBeGreaterThan(20);
    for (const nation of NATIONS) {
      const ink = vector(nation.boardColor);
      const nearest = Math.min(...Array.from(swatches, color => vector(color).distanceTo(ink)));
      expect(nearest, nation.name).toBeGreaterThan(.11);
    }
  });

  it("伐木场前两次到账各减少一棵树，完整林地不变", () => {
    for (const { id: nation } of NATIONS) for (const layout of [0,1,2,3]) {
      const forest = { kind:"forest", nation, layout, layer:"developed" } as const;
      const phases = [0,1,2].map(loggingTurns => draw({ ...forest, loggingTurns }));
      expect(phases[0]).toEqual(draw(forest));
      expect(phases[1].length).toBeLessThan(phases[0].length);
      expect(phases[2].length).toBeLessThan(phases[1].length);
    }
  });

  it("只有农场在开启动画时拆出风叶，谷仓始终保留红屋顶", () => {
    for (const tier of [1,2,3]) {
      const art = { kind:"facility", nation:"imperia", tier, color:"#123456" } as const;
      const farm = { ...art, type:"farm" } as const;
      const granary = { ...art, type:"granary" } as const;
      expect(draw({ ...farm, moving:true })).not.toEqual(draw(farm));
      expect(draw({ ...granary, moving:true })).toEqual(draw(granary));
      expect(JSON.stringify(draw(granary))).toContain("#cd4128");
      expect(JSON.stringify(draw(farm))).not.toContain("#cd4128");
    }
  });

  it("城市相机、地块边线及风车转轴使用同一个正投影", () => {
    const camera = new OrthographicCamera(-1,1,1,-1,.1,100);
    camera.position.copy(mapCameraOffset);
    camera.lookAt(0,0,0);
    camera.updateMatrixWorld();
    const points = [[-50,-50,0],[50,-50,0],[-50,50,0],[50,50,0],[12,-9,47],hub];
    for (const [x,z,h] of points) {
      const [u,v] = project(x,z,h);
      const city = new Vector3(x,h,z).multiplyScalar(.01).project(camera);
      expect(u).toBeCloseTo(100*city.x,8);
      expect(v).toBeCloseTo(-100*city.y,8);
    }
    for (const tier of [1,2,3]) {
      const scale=scaleOf(tier);
      const farm = draw({ kind:"facility", nation:"imperia", type:"farm", tier, moving:true, color:"#123456" });
      expect(farm[0]).toEqual([60,60,scale,0,false]);
      const [u,v]=project(...hub);
      const center=anchor(60+v*scale,.35,60+u*scale);
      for(let i=0;i<16;i++) {
        const x=millScale*33*Math.cos(i*Math.PI/8), h=millScale*33*Math.sin(i*Math.PI/8);
        const blade=center.clone().addScaledVector(new Vector3(x,h,0),scale/100).project(camera);
        const [sx,sy]=project(hub[0]+x,hub[1],hub[2]+h);
        expect(100*blade.x).toBeCloseTo(sx*scale,8);
        expect(-100*blade.y).toBeCloseTo(sy*scale,8);
      }
    }
  });

  it("施工前后未移除的林木、岩层保持原位", () => {
    for (const { id: nation } of NATIONS) {
      for (const kind of ["forest", "mountain"] as const) {
        const layouts = new Set<string>();
        for (let layout = 0; layout < 4; layout++) {
          const tile = { kind, nation, layout };
          const fixed = draw({ ...tile, layer: "standing" });
          const native = draw({ ...tile, layer: "native" });
          expect(native).toEqual([...fixed, ...draw({ ...tile, layer: "removed" })]);
          expect(draw({ ...tile, layer: "developed" })).toEqual([...fixed, ...draw({ ...tile, layer: "worked" })]);
          layouts.add(JSON.stringify(native));
        }
        expect(layouts.size).toBe(4);
      }
    }
  });

  it("升档时各类设施仍有独立造型，同阵营只更换所有者配色", () => {
    const buildings = Object.values(BUILDINGS).map(b => b.id).filter(id => id !== "town");
    for (const tier of [1, 2, 3]) {
      const signatures = buildings.map(type => {
        const render = (color: string) => JSON.stringify(draw({ kind: "facility", type, tier, color, nation: "imperia" }));
        const original = render("#123456");
        expect(original).toContain("#123456");
        expect(render("#765432")).toBe(original.replaceAll("#123456", "#765432"));
        return original;
      });
      expect(new Set(signatures).size).toBe(buildings.length);
    }
  });

  it("去掉缩放和颜色后，五国各类设施仍保留三档不同构件", () => {
    for (const { id: nation } of NATIONS) for (const { id: type } of Object.values(BUILDINGS)) {
      if (type === "town") continue; // The street blocks are tested with the city meshes.
      const signatures = [1,2,3].map(tier => {
        const commands = draw({kind:"facility", type, tier, nation, color:"#123456"});
        // The outer frame contains the translation and scale of the entire plate.
        return JSON.stringify(commands.slice(1,-1), (_, v) =>
          typeof v === "string" && v.startsWith("#") ? "#" : v);
      });
      expect(new Set(signatures).size, nation + "/" + type).toBe(3);
    }
  });

  it("同色下七类任务奇观各有五种几何造型，常规图样跨国同构", () => {
    const tasks = new Set<string>();
    for (const building of Object.values(BUILDINGS)) {
      const type = building.id;
      if (type === "town") continue;
      const shapes = NATIONS.map(({ id: nation }) => {
        const commands = draw({ kind: "facility", type, tier: 3, color: "#123456", nation });
        // Discard both enamel and secondary pigments before comparing paths.
        return JSON.stringify(commands, (_, v) => typeof v === "string" && v.startsWith("#") ? "#" : v);
      });
      expect(new Set(shapes).size, type).toBe(building.monument ? NATIONS.length : 1);
      if (building.monument) for (const shape of shapes) tasks.add(shape);
    }
    expect(tasks.size).toBe(7 * NATIONS.length);
  });

  it("矿场施工的保留矿石和飞走的矿石可还原原画", () => {
    const ore = { kind: "resource", type: "ore" } as const;
    expect(draw(ore)).toEqual([...draw({ ...ore, section: "remaining" }), ...draw({ ...ore, section: "extracted" })]);
  });
});
