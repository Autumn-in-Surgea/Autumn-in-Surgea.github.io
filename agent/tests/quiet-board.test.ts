import { AlwaysDepth, Color, SRGBColorSpace, type BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { BUILDINGS } from "../../src/game/data/config";
import { MODEL_SETS } from "../../src/nations/models";
import { hasFieldSurface, occupiedLayout, pawnOffset, quietSurface } from "../../src/scene/boardStyle";
import { groundMarks } from "../../src/scene/BoardWeather";
import { miniatureMaterial } from "../../src/scene/miniature";
import { planQuietLabels, showBoardHealth } from "../../src/scene/quietLabels";
import { grove, mountain, resourceModel } from "../../src/scene/landscape";
import { groundOrder, roadOrder, roadOverlay } from "../../src/scene/territoryMaterials";
import { wildWheat } from "../../src/scene/wildWheat";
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
  it("所有建筑遇驻军保持同档原尺寸，只错开站位，桥面维持对齐", () => {
    const game = battlefield();
    expect(occupiedLayout({ cityId: "capital", building: null }).shrink).toBe(0);
    for (const {id: building} of Object.values(BUILDINGS)) {
      const tile = { ...game.tiles[45], cityId: null, building };
      const layout = occupiedLayout(tile);
      expect(layout.shrink).toBe(0);
      if (building === "port") continue;
      if (building === "bridge") {
        expect(pawnOffset(game, tile)).toBe(0);
        continue;
      }
      expect(layout.x + layout.z).toBeLessThan(0);
      expect(pawnOffset(game, tile)).toBeGreaterThan(0);
    }
  });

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
  it.each([false, true])("麦束和收割后的矮麦垄都留出四周空地，农场 %s", farm => {
    for (let variant = 0; variant < 4; variant++) {
      const near = wildWheat(false, variant, farm);
      near.computeBoundingBox();
      expect(near.boundingBox!.max.y).toBeLessThan(farm ? .10 : .48);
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

  it.each(["close", "field", "far", "overview"] as const)("己城发展度常显，驻军与选中其他格只影响位置（%s）", band => {
    const game = battlefield();
    const [city, enemy] = game.cities.map(c => c.y * game.options.size + c.x);
    const visible = new Set([city, enemy]);
    const garrison = addUnit(game, 0, "warrior", 1, 1);
    const wounded = addUnit(game, 0, "warrior", 0, 2);
    wounded.hp--;
    const layout = (selection: number | null, details = true) =>
      planQuietLabels(game, [garrison, wounded], visible, band, selection, details);
    for (const selection of [null, city, wounded.y * game.options.size, enemy]) {
      const { cities, units } = layout(selection);
      expect(cities.get(city)).toMatchObject({ expanded: true, hidden: false });
      expect(cities.get(enemy)?.expanded).toBe(false);
      expect(units.has(garrison.id)).toBe(false);
      expect(units.get(wounded.id)?.hidden).toBe(false);
    }
    expect(layout(city, false).cities.get(city)?.expanded).toBe(false);
    visible.delete(city);
    expect(layout(null).cities.has(city)).toBe(false);
  });

  it("按当前命中动画的血量展示伤员数字，满血人物仍显示名牌", () => {
    const unit = addUnit(battlefield(), 0, "warrior", 1, 1);
    unit.hp--;
    expect(showBoardHealth(unit, unit.maxHp)).toBe(false);
    expect(showBoardHealth(unit)).toBe(true);
    unit.heroId = "myoukin";
    expect(showBoardHealth(unit, unit.maxHp)).toBe(true);
  });

  it.each(["close", "field", "far", "overview"] as const)("木筏满血也保留敌我生命数字，未显示的敌军不占位（%s）", band => {
    const game = battlefield();
    const own = addUnit(game, 0, "raft", 2, 1);
    const enemy = addUnit(game, 1, "raft", 3, 1);
    own.hp = own.maxHp = 15;
    own.carried = { type: "defender", maxHp: 15, veteran: false, kills: 0 };
    enemy.carried = { type: "catapult", maxHp: 10, veteran: false, kills: 0 };
    const explored = new Set([14, 15]);
    for (const id of explored) game.tiles[id].terrain = "shallow";
    const { units } = planQuietLabels(game, [own, enemy], explored, band, null, false);
    expect(units.get(own.id)?.hidden).toBe(false);
    expect(units.get(enemy.id)?.hidden).toBe(false);
    expect(planQuietLabels(game, [own], explored, band, null, false).units.has(enemy.id)).toBe(false);
    own.hp--;
    expect(showBoardHealth(own, own.maxHp)).toBe(true);
    own.hp++;
    own.type = "scout";
    expect(showBoardHealth(own)).toBe(false);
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

it("高楼后方的产业牌固定在本格屋顶上方，城址未知时不泄露城级", () => {
  const game = battlefield();
  const rear = game.tiles[2], other = game.tiles[14];
  rear.building = "town";
  other.building = "factory";
  const explored = new Set([2, 13, 14]);
  game.cities[0].level = 8;
  for (const band of ["close", "field", "far", "overview"] as const) {
    const labels = planQuietLabels(game, [], explored, band, null, false).industries;
    expect(labels.get(2)?.y).toBeLessThan(-.4);
    expect(labels.get(2)?.x).toBe(0);
    expect(labels.get(14)?.y).toBeGreaterThan(0);
  }
  const garrison = addUnit(game, 0, "warrior", 2, 0);
  const plate = planQuietLabels(game, [garrison], explored, "field", null, false).industries.get(2)!;
  expect(plate.x).toBeLessThan(0);
  explored.delete(13);
  expect(planQuietLabels(game, [], explored, "field", null, false).industries.get(2)?.y).toBeGreaterThan(0);
});
