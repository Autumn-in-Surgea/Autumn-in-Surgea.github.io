import { AlwaysDepth, Color, SRGBColorSpace, type BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { MODEL_SETS } from "../../src/nations/models";
import { hasFieldSurface, pawnOffset, quietSurface } from "../../src/scene/boardStyle";
import { groundMarks } from "../../src/scene/BoardWeather";
import { miniatureMaterial } from "../../src/scene/miniature";
import { planQuietLabels } from "../../src/scene/quietLabels";
import { grove, mountain, resourceModel } from "../../src/scene/landscape";
import { groundOrder, roadOrder, roadOverlay } from "../../src/scene/territoryMaterials";
import { wildWheat, wheatPositions } from "../../src/scene/wildWheat";
import { addUnit, battlefield } from "./helpers";

function checkDetail(near: BufferGeometry, far: BufferGeometry) {
  expect(near.index!.count).toBeGreaterThan(far.index!.count);
  for (const mesh of [near, far]) {
    mesh.computeBoundingBox();
    const { min, max } = mesh.boundingBox!;
    expect(Math.max(-min.x, -min.z, max.x, max.z)).toBeLessThanOrEqual(.5);
    expect(max.y).toBeGreaterThan(0);
    expect(mesh.attributes.position.count).toBe(mesh.attributes.color.count);
    mesh.dispose();
  }
}

describe("简明棋盘", () => {
  it("仅已发现的野生小麦和农场加深底色", () => {
    const game = battlefield();
    const tile = game.tiles[45];
    game.players[0].technologies = [];
    tile.resource = "crop";
    expect(hasFieldSurface(game, tile)).toBe(false);
    game.players[0].technologies.push("organization");
    expect(hasFieldSurface(game, tile)).toBe(true);
    tile.resource = null;
    expect(hasFieldSurface(game, tile)).toBe(false);
    tile.building = "farm";
    expect(hasFieldSurface(game, tile)).toBe(true);
  });

  it("麦地与农场中间留空，其他单体物产保留贴地阴影", () => {
    const game = battlefield();
    game.players[0].technologies = ["organization"];
    const tile = game.tiles[45];
    const marks = () => groundMarks(game, [tile.id], new Set([tile.id])).shadows.index!.count;
    tile.resource = "crop";
    expect(marks()).toBe(0);
    tile.resource = null;
    tile.building = "farm";
    expect(marks()).toBe(0);
    tile.building = null;
    tile.resource = "fruit";
    expect(marks()).toBeGreaterThan(0);
  });
  it.each([false, true])("麦株在原地排成四行四列，四边有留白，农场 %s", farm => {
    const roots = wheatPositions(farm);
    expect(roots.length).toBe(16);
    expect(new Set(roots.map(p => p.join(","))).size).toBe(16);
    expect(new Set(roots.map(p => p[0])).size).toBe(4);
    expect(new Set(roots.map(p => p[2])).size).toBe(4);
    expect(roots.every(([x,y,z]) => y === 0 && Math.abs(x) <= .3 && Math.abs(z) <= .3)).toBe(true);
    for (let variant = 0; variant < 4; variant++) {
      const near = wildWheat(false, variant, farm);
      near.computeBoundingBox();
      expect(near.boundingBox!.max.y).toBeLessThan(.14);
      expect(near.boundingBox!.max.x).toBeLessThan(.4);
      expect(near.boundingBox!.min.x).toBeGreaterThan(-.4);
      checkDetail(near, wildWheat(true, variant, farm));
    }
  });

  it("路面盖住地貌，建筑使用正常深度，材质独立缓存", () => {
    const base = miniatureMaterial.clone();
    const road = roadOverlay(base);
    expect(groundOrder).toBeLessThan(roadOrder);
    expect(roadOrder).toBeLessThan(0);
    expect(road).toBe(roadOverlay(base));
    expect(road.depthFunc).toBe(AlwaysDepth);
    expect(road.depthWrite).toBe(true);
    expect(base.depthFunc).not.toBe(AlwaysDepth);
    expect(base.stencilWrite).toBe(false);
    base.dispose();
    road.dispose();
  });

  it.each(["imperia", "determia", "nosta", "ida", "rina"] as const)("%s 地貌与农场细节随镜头缩放", nation => {
    const tint = (field: boolean) => new Color(quietSurface({ terrain: "plain", terrainVariant: nation }, field))
      .getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace);
    expect(tint(true).s).toBeGreaterThan(tint(false).s);
    expect(tint(true).l).toBeLessThan(tint(false).l);
    for (const make of [grove, mountain])
      checkDetail(make(false,0,nation), make(true,0,nation));
    for (const tier of [1,2,3] as const) {
      const model = (simple: boolean) => MODEL_SETS[nation].building("farm", "#c7663d", tier, false, false, simple);
      checkDetail(model(false), model(true));
    }
  });

  it("资源保留远景轮廓，近景增加切面", () => {
    for (const kind of ["ore","animal","fish","starfish","fruit","crop"] as const)
      checkDetail(resourceModel(kind), resourceModel(kind,true));
  });

  it("城牌只避开画面中的兵人，选中时展开角色名", () => {
    const game = battlefield();
    const unit = addUnit(game, 0, "warrior", 1, 1);
    unit.heroId = "myoukin";
    unit.companionId = "oriha";
    const id = game.options.size + 1;
    const visible = new Set([id]);
    const layout = (selection: number | null) => planQuietLabels(game, [unit], visible, "overview", selection, true);
    const initial = layout(null);
    expect(initial.units.get(unit.id)?.hidden).toBe(true);
    addUnit(game, 1, "cloak", 1, 2).hidden = true;
    expect(layout(null)).toEqual(initial);
    expect(layout(id).units.get(unit.id)).toMatchObject({ expanded: true, hidden: false });
    expect(layout(id).cities.get(id)?.expanded).toBe(true);
    const tile = game.tiles[id + 1];
    tile.resource = "crop";
    expect(pawnOffset(game, tile)).toBe(0);
    tile.building = "farm";
    expect(pawnOffset(game, tile)).toBeGreaterThan(0);
  });
});
