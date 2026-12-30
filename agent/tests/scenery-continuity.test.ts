import { describe, expect, it } from "vitest";
import type { BuildingId, Resource, Tile } from "../../src/game/types";
import { BUILDINGS } from "../../src/game/data/config";
import { hasFilledCorner, neighbourhood, east, west, south, north } from "../../src/scene/sceneryContinuity";
import { joinGeometry } from "../../src/scene/JoinedScenery";
import { columns, ink, rows } from "../../src/scene/atlas/continuity";
import { battlefield } from "./helpers";

const center = 65;
const steps = [[1,east,west],[12,south,north],[-1,west,east],[-12,north,south]] as const;
const resources: Resource[] = ["animal","crop","ore","fruit","fish","starfish"];

describe("四格围合才填充公共角", () => {
  it("四格中心只补地面，前景点缀数量与四条边单独绘制相同", () => {
    const game = battlefield(), size = game.options.size;
    const square = [center,center+1,center+size+1,center+size];
    function accents(ids: number[]) {
      const explored = new Set(ids);
      const [base,front] = joinGeometry({game,explored,joins:neighbourhood(game,explored)});
      const count = front.getAttribute("position").count;
      base.dispose();
      front.dispose();
      return count;
    }
    for (const [terrain,resource,building] of [
      ["forest",null,null], ["mountain",null,null], ["mountain",null,"mine"],
      ["plain","crop",null], ["plain","fruit",null], ["plain",null,"farm"],
      ["plain",null,"granary"], ["shallow","fish",null],
    ] as const) {
      for (const id of square) Object.assign(game.tiles[id],{terrain,resource,building});
      const edges = square.map((id,i)=>accents([id,square[(i+1)%4]]));
      expect(accents(square)).toBe(edges.reduce((sum,count)=>sum+count,0));
    }
  });

  it("小麦交点只用底色，四个象限遵循各格视野，缺一格立即撤掉底色", () => {
    const game = battlefield(), size = game.options.size, last = center+size+1;
    const explored = new Set([center,center+1,center+size,last]);
    for (const id of explored) game.tiles[id].resource = "crop";
    function cornerLight(sight?: Set<number>) {
      const [base,front] = joinGeometry({game,explored,sight,joins:neighbourhood(game,explored)});
      const uv = base.getAttribute("uv"), color = base.getAttribute("color");
      const lights = [];
      for (let i=0; i<uv.count; i+=4) {
        const stamp = Math.floor(uv.getX(i)*columns) + columns*Math.floor((1-uv.getY(i))*rows);
        if (stamp === ink.grain) lights.push(color.getX(i));
      }
      base.dispose();
      front.dispose();
      return lights;
    }
    expect(cornerLight()).toEqual([1]);
    expect(cornerLight(new Set([center,last]))).toEqual([1,.5,.5,1]);
    game.tiles[last].resource = null;
    expect(cornerLight()).toEqual([]);
  });

  it("四格林地的 16 种组合中，缺角、仅对角相接均不填充", () => {
    const game = battlefield(), size = game.options.size;
    const square = [center,center+1,center+size,center+size+1];
    const known = new Set(square);
    for (let pattern=0; pattern<16; ++pattern) {
      square.forEach((id,i) => {
        game.tiles[id].terrain = pattern & (1<<i) ? "forest" : "plain";
        game.tiles[id].resource = pattern & (1<<i) ? "animal" : null;
      });
      const {ground,objects} = neighbourhood(game,known);
      expect(hasFilledCorner(ground,center,size)).toBe(pattern===0 || pattern===15);
      expect(hasFilledCorner(objects,center,size)).toBe(pattern===15);
    }
  });

  it("四条边必须完整，最后一行和最后一列不能跨界围合", () => {
    const game = battlefield(), size = game.options.size;
    const {ground} = neighbourhood(game,new Set(game.players[0].explored));
    for (const t of game.tiles)
      expect(hasFilledCorner(ground,t.id,size)).toBe(t.x<size-1 && t.y<size-1);
    for (const [id,step,bit,reverse] of [
      [center,1,east,west], [center,size,south,north],
      [center+1,size,south,north], [center+size,1,east,west],
    ]) {
      const cut = ground.slice();
      cut[id] &= ~bit;
      cut[id+step] &= ~reverse;
      expect(hasFilledCorner(cut,center,size)).toBe(false);
    }
  });

  it("未知地块和未解锁的矿石不补角，矿脉消失不影响山体围合", () => {
    const game = battlefield(), size = game.options.size, last = center+size+1;
    const known = new Set([center,center+1,center+size,last]);
    for (const id of known) Object.assign(game.tiles[id],{ terrain:"mountain", resource:"ore" });
    const filled = () => {
      const { ground,objects } = neighbourhood(game,known);
      return [hasFilledCorner(ground,center,size),hasFilledCorner(objects,center,size)];
    };
    known.delete(last);
    expect(filled()).toEqual([false,false]);
    known.add(last);
    game.players[0].technologies = [];
    expect(filled()).toEqual([true,false]);
    game.players[0].technologies.push("climbing");
    expect(filled()).toEqual([true,true]);
    game.tiles[last].resource = null;
    expect(filled()).toEqual([true,false]);
  });

  it("九格覆盖四个交点，采收、拆除和重建只改变相应交点", () => {
    const game = battlefield(), size = game.options.size;
    const patch = Array.from({ length:9 },(_,i)=>center + i%3 + Math.floor(i/3)*size);
    const known = new Set(patch);
    const filled = () => {
      const { objects } = neighbourhood(game,known);
      return patch.filter(id=>hasFilledCorner(objects,id,size));
    };
    const all = [patch[0],patch[1],patch[3],patch[4]];
    for (const id of patch) game.tiles[id].resource = "fruit";
    expect(filled()).toEqual(all);
    game.tiles[patch[0]].resource = null;
    expect(filled()).toEqual(all.slice(1));
    for (const id of patch) Object.assign(game.tiles[id],{ resource:"crop", building:"farm" });
    expect(filled()).toEqual(all);
    game.tiles[patch[4]].building = null;
    expect(filled()).toEqual([]);
    game.tiles[patch[4]].building = "farm";
    expect(filled()).toEqual(all);
  });
});

describe("四向连片只取玩家已知的棋盘", () => {
  it("16 种邻接组合成对登记，斜角、跨行和未探索地块不接边", () => {
    const game = battlefield();
    const known = new Set(game.players[0].explored);
    for (const tile of game.tiles) Object.assign(tile,{ terrain:"mountain", building:"mine" });
    for (let mask=0; mask<16; ++mask) {
      for (const [step,bit] of steps) {
        const tile = game.tiles[center+step];
        tile.terrain = mask & bit ? "mountain" : "forest";
        tile.building = mask & bit ? "mine" : "lumberHut";
      }
      const { ground, objects } = neighbourhood(game,known);
      expect(ground[center]).toBe(mask);
      expect(objects[center]).toBe(mask);
      for (const [step,bit,reverse] of steps) {
        expect(objects[center+step] & reverse).toBe(mask & bit ? reverse : 0);
        expect(ground[center+step] & reverse).toBe(mask & bit ? reverse : 0);
      }
      expect(ground[11] & east).toBe(0);
      expect(objects[12] & west).toBe(0);
    }
    known.delete(center+1);
    const { ground,objects,motifs } = neighbourhood(game,known);
    expect(ground[center] & east).toBe(0);
    expect(objects[center] & east).toBe(0);
    expect(motifs[center+1]).toBeNull();
    expect(objects[center+1]).toBe(0);
  });

  it("矿脉与山体分别变化，开采、拆除、占领都不改变山脊", () => {
    const game = battlefield(), known = new Set([center,center+1]);
    const [a,b] = [game.tiles[center],game.tiles[center+1]];
    for (const tile of [a,b]) Object.assign(tile,{terrain:"mountain",resource:"ore"});
    game.players[0].technologies = [];
    const uncharted = neighbourhood(game,known);
    expect(uncharted.ground[center]).toBe(east);
    expect(uncharted.objects[center]).toBe(0);
    game.players[0].technologies.push("climbing");
    const discovered = neighbourhood(game,known);
    expect(discovered.objects[center]).toBe(east);
    a.building = "mine";
    expect(neighbourhood(game,known).objects[center]).toBe(0);
    b.owner = 1;
    b.building = "mine";
    expect(neighbourhood(game,known).objects[center]).toBe(east);
    a.building = b.building = null;
    expect(neighbourhood(game,known)).toEqual(discovered);
    expect(discovered.ground).toEqual(uncharted.ground);
  });

  it("资源受科技、探索和上层建筑约束，农场与小麦不串连", () => {
    const game = battlefield(), known = new Set([center,center+1]);
    const [a,b] = [game.tiles[center],game.tiles[center+1]];
    game.players[0].technologies = [];
    for (const resource of ["crop","ore","starfish"] as const) {
      a.resource = b.resource = resource;
      expect(neighbourhood(game,known).objects[center]).toBe(0);
    }
    game.players[0].technologies.push("organization");
    a.resource = b.resource = "crop";
    expect(neighbourhood(game,known).objects[center]).toBe(east);
    a.building = "farm";
    expect(neighbourhood(game,known).objects[center]).toBe(0);
    b.building = "farm";
    expect(neighbourhood(game,known).objects[center]).toBe(east);
    b.cityId = game.cities[0].id;
    expect(neighbourhood(game,known).objects[center]).toBe(0);
  });

  it("全部资源和设施都有相应衔接，生成图层不改变逻辑或存档", () => {
    const game = battlefield(), explored = new Set([center,center+12]);
    for (const kind of [...resources,...Object.keys(BUILDINGS) as BuildingId[]]) {
      const stock = resources.includes(kind as Resource);
      const terrain: Tile["terrain"] = stock ? kind==="animal"?"forest":kind==="ore"?"mountain":
        kind==="starfish"?"deep":kind==="fish"?"shallow":"plain" : BUILDINGS[kind as BuildingId].terrain[0];
      for (const id of explored) Object.assign(game.tiles[id],{
        terrain, resource:stock ? kind : null, building:stock ? null : kind,
      });
      const snapshot = structuredClone(game.tiles);
      const joins = neighbourhood(game,explored);
      expect(joins.objects[center]).toBe(south);
      const [base, crowns] = joinGeometry({game,joins,explored});
      expect(base.getAttribute("position").count,kind).toBeGreaterThan(0);
      for (const g of [base,crowns]) {
        expect(g.getAttribute("position").array.every(Number.isFinite)).toBe(true);
        expect(g.getAttribute("uv").array.every(v=>v>=0 && v<=1)).toBe(true);
        g.dispose();
      }
      expect(game.tiles).toEqual(snapshot);
    }
    expect(ink.farm+15).toBeLessThan(ink.crop);
  });

  it("同一条共边两半跟随各自视野，换镜头或重载保持位置", () => {
    const game = battlefield(), explored = new Set([center,center+1]);
    for (const id of explored) game.tiles[id].building = "factory";
    const view = { game, joins:neighbourhood(game,explored), explored, sight:new Set([center]) };
    const [ground,crowns] = joinGeometry(view);
    expect(ground.getAttribute("position").count).toBe(8);
    expect(Array.from(ground.getAttribute("color").array)).toEqual([
      ...Array(12).fill(1), ...Array(12).fill(.5),
    ]);
    const [other,trees] = joinGeometry(structuredClone(view));
    expect(ground.getAttribute("position").array).toEqual(other.getAttribute("position").array);
    for (const g of [ground,crowns,other,trees]) g.dispose();
  });
});
