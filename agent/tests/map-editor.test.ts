import { describe, expect, it } from "vitest";
import { BUILDINGS, DEFAULT_OPTIONS } from "../../src/game/data/config";
import {
  createEditorDraft,
  deserializeDraft,
  getBrushTiles,
  getEditorBuildingError,
  getEditorCityAt,
  moveEditorCity,
  paintEditorBuildings,
  paintEditorTerritory,
  paintEditorTiles,
  renameEditorCity,
  serializeDraft,
  setEditorCityLevel,
  setEditorCityOwner,
  setEditorCityRadius,
} from "../../src/game/map/editorDraft";
import { neighbors } from "../../src/game/map/generate";
import type { GameState } from "../../src/game/types";
import { createGame } from "../../src/game/rules/engine";
import { deserializeGame, readTurnUndo, serializeGame } from "../../src/store/save";

describe("story map editor draft", () => {
  it("loads all names and the six approved preview positions independently of the game", () => {
    const game = createGame({ ...DEFAULT_OPTIONS, scenario: "story" });
    const draft = createEditorDraft();
    expect(draft.options.size).toBe(64);
    expect(draft.units).toEqual([]);
    expect(draft.events).toEqual([]);
    expect(game.units).toHaveLength(24);
    expect(game.units.find(unit => unit.heroId === "myoukin")?.companionId).toBe("oriha");
    expect(draft.story).toBeUndefined();
    expect(draft.cities.map(city => city.name)).toEqual(game.cities.map(city => city.name));
    expect(new Set(draft.cities.map(city => city.name)).size).toBe(45);
    for (const [name, x, y] of [
      ["孤泉", 12, 15], ["嘉原", 18, 16], ["辽汀", 26, 11],
      ["丹阳", 25, 15], ["岑阳", 16, 52], ["岚港", 25, 50],
    ]) {
      expect(draft.cities.find(city => city.name === name)).toMatchObject({ x, y });
    }
    expect(draft.tiles.filter(tile => tile.owner !== null)).toHaveLength(5);
    expect(draft.players.every(player => player.visible.length === 9 && player.explored.length === draft.tiles.length)).toBe(true);
  });

  it("clips circular brushes at board edges", () => {
    expect(getBrushTiles(4, 0, 0)).toEqual([0]);
    expect(getBrushTiles(4, 0, 1)).toEqual([0, 1, 4]);
    expect(getBrushTiles(4, 0, 2)).toEqual([0, 1, 2, 4, 5, 8]);
    expect(getBrushTiles(4, 16, 1)).toEqual([]);
    expect(getBrushTiles(4, 0, -1)).toEqual([]);
  });

  it("protects city and lighthouse squares and only clears incompatible scenery", () => {
    const draft = createEditorDraft();
    const city = draft.tiles.find(tile => tile.cityId)!;
    const lighthouse = draft.tiles.find(tile => tile.lighthouse)!;
    const fruit = draft.tiles.find(tile => tile.resource === "fruit")!;
    const ruin = draft.tiles.find(tile => tile.ruin)!;
    expect(paintEditorTiles(draft, [city.id, lighthouse.id, -1], "deep")).toBe(draft);
    const painted = paintEditorTiles(draft, [fruit.id, ruin.id], "shallow");
    expect(painted.tiles[fruit.id]).toMatchObject({ terrain: "shallow", resource: null, terrainVariant: fruit.terrainVariant });
    expect(painted.tiles[ruin.id].ruin).toBe(false);
    expect(draft.tiles[fruit.id].resource).toBe("fruit");
    expect(painted.tiles[city.id]).toBe(city);
  });

  it("moves and renames a capital with consistent IDs and survives round-trip storage", () => {
    const draft = createEditorDraft();
    const city = draft.cities.find(candidate => candidate.capitalOf === 0)!;
    const source = city.y * draft.options.size + city.x;
    const target = draft.tiles.find(tile => tile.terrain === "forest" && !tile.cityId)!;
    const water = draft.tiles.find(tile => tile.terrain === "deep")!;
    const lighthouse = draft.tiles.find(tile => tile.lighthouse)!;
    for (const invalid of [water.id, lighthouse.id, source, -1]) {
      expect(moveEditorCity(draft, source, invalid)).toBe(draft);
    }
    const moved = moveEditorCity(draft, source, target.id);
    expect(draft.tiles[source].cityId).toBe(city.id);
    expect(moved.tiles[source]).toMatchObject({ cityId: null, owner: null });
    expect(moved.tiles[target.id]).toMatchObject({ terrain: "plain", cityId: city.id, owner: 0, resource: null, ruin: false });
    expect(moved.cities.find(candidate => candidate.id === city.id)).toMatchObject({
      x: target.x, y: target.y, territory: [target.id], capitalOf: 0,
    });
    expect(renameEditorCity(moved, city.id, "  大台  ")).toBe(moved);
    expect(renameEditorCity(moved, city.id, "  ")).toBe(moved);
    const renamed = renameEditorCity(moved, city.id, "  新中京  ");
    expect(renamed.cities.find(candidate => candidate.id === city.id)?.name).toBe("新中京");
    expect(deserializeGame(serializeGame(renamed))).toEqual(renamed);
  });
});

function roundTrip(s: GameState) {
  expect(deserializeDraft(serializeDraft(s))).toEqual(s);
}

describe("编辑器辖区与设施", () => {
  it("旧版草稿照常读取，现行故事版图去掉对局数据后也可独立保存", () => {
    const legacy = createEditorDraft();
    const raw = JSON.stringify({ format: "surgea-map-draft-v1", game: legacy });
    expect(deserializeDraft(raw)).toEqual(legacy);
    expect(() => deserializeGame(raw)).toThrow();
    const s = createEditorDraft("story");
    expect(s.cities).toHaveLength(45);
    expect(s.cities.every(c => c.owner !== null && c.territory.length && !("control" in c))).toBe(true);
    expect(s.cities.find(c => c.name === "大台")!.level).toBe(4);
    expect(s.tiles.filter(t => t.building === "port")).toHaveLength(12);
    expect(s.tiles.some(t => t.road)).toBe(true);
    expect(s.story).toBeUndefined();
    expect(s.units).toEqual([]);
    expect(s.events).toEqual([]);
    roundTrip(s);
    const active = createGame({ ...DEFAULT_OPTIONS, scenario: "story" });
    expect(() => deserializeDraft(serializeGame(active))).toThrow();
    expect(() => deserializeDraft(serializeDraft(active))).toThrow();
    expect(() => deserializeDraft("not json")).toThrow();
  });

  it("可将五国调为中立再恢复，保留城级，首都和存续状态始终对应", () => {
    let s = createEditorDraft();
    const capitals = s.cities.filter(c => c.capitalOf !== null);
    for (const c of capitals) s = setEditorCityOwner(s, c.id, null);
    expect(s.players.every(p => p.eliminated)).toBe(true);
    expect(s.cities.every(c => c.capitalOf === null && !c.territory.length)).toBe(true);
    expect(s.tiles.every(t => t.owner === null)).toBe(true);
    roundTrip(s);
    const first = capitals[0].id;
    s = setEditorCityLevel(s, first, 9);
    expect(setEditorCityLevel(s, first, 0)).toBe(s);
    expect(setEditorCityLevel(s, first, 1.5)).toBe(s);
    expect(setEditorCityOwner(s, first, 5)).toBe(s);
    expect(setEditorCityRadius(s, first, 1)).toBe(s);
    for (const c of capitals) s = setEditorCityOwner(s, c.id, (c.capitalOf! + 1) % 5);
    expect(s.players.every(p => !p.eliminated)).toBe(true);
    expect(s.cities.find(c => c.id === first)).toMatchObject({ level: 9, owner: 1, capitalOf: 1 });
    expect(s.cities.filter(c => c.capitalOf !== null)).toHaveLength(5);
    roundTrip(s);
  });

  it("移交首都和周边地块后，原国改用最大城市，建筑交接而非重复登记", () => {
    const before = createEditorDraft("story");
    const capital = before.cities.find(c => c.capitalOf === 0)!;
    const next = setEditorCityOwner(before, capital.id, 1);
    expect(before.cities.find(c => c.id === capital.id)!.owner).toBe(0);
    expect(next.cities.find(c => c.capitalOf === 0)!.name).toBe("大台");
    expect(next.cities.find(c => c.id === capital.id)!.capitalOf).toBeNull();
    expect(capital.territory.every(i => next.tiles[i].owner === 1)).toBe(true);
    expect(capital.territory.some(i => next.tiles[i].building === "port")).toBe(true);
    const neutral = setEditorCityOwner(next, capital.id, null);
    expect(capital.territory.every(i => neutral.tiles[i].owner === null && !neutral.tiles[i].building)).toBe(true);
    roundTrip(neutral);
  });

  it("半径和逐格收放可以跨国接管，同国城市也只有一份辖区记录", () => {
    let s = createEditorDraft();
    const [a, b] = s.cities;
    const size = s.options.size;
    const center = a.y * size + a.x, other = b.y * size + b.x;
    const shore = center + 1;
    s = setEditorCityRadius(s, a.id, 1);
    expect(s.cities[0].territory).toHaveLength(9);
    s = paintEditorTiles(s, [shore], "plain");
    s = paintEditorBuildings(s, a.id, [shore], "temple");
    s = paintEditorTerritory(s, b.id, [shore, shore, center, other, 0, -1], true);
    expect(getEditorCityAt(s, shore)?.id).toBe(b.id);
    expect(s.cities[0].territory).not.toContain(shore);
    expect(s.tiles[shore]).toMatchObject({ owner: b.owner, building: "temple" });
    expect(getEditorCityAt(s, center)?.id).toBe(a.id);
    expect(s.tiles[0].owner).toBeNull();
    s = setEditorCityOwner(s, b.id, a.owner);
    s = paintEditorTerritory(s, a.id, [shore], true);
    expect(s.cities[1].territory).not.toContain(shore);
    expect(paintEditorTerritory(s, b.id, [shore, other], false)).toBe(s);
    s = paintEditorTerritory(s, a.id, [shore, center], false);
    expect(s.tiles[shore]).toMatchObject({ owner: null, building: null });
    expect(s.tiles[center].owner).toBe(0);
    s = setEditorCityRadius(s, a.id, 63);
    expect(s.tiles.filter(t => t.lighthouse).every(t => t.owner === null)).toBe(true);
    expect(s.tiles[other]).toMatchObject({ cityId: b.id, owner: a.owner });
    expect(getEditorCityAt(s, other)?.id).toBe(b.id);
    s = setEditorCityRadius(s, a.id, 0);
    expect(s.cities[0].territory).toEqual([center]);
    roundTrip(s);
  });

  it("迁移带辖区的城市时剪去旧地，在新址接管原属地并清空中心设施", () => {
    let s = createEditorDraft("story");
    const city = s.cities.find(c => c.name === "大台")!;
    const destination = s.cities.find(c => c.name === "丰化")!;
    const from = city.y * s.options.size + city.x;
    const to = destination.territory.find(i => !s.tiles[i].cityId && s.tiles[i].terrain === "plain")!;
    s = paintEditorBuildings(s, destination.id, [to], "farm");
    s = paintEditorBuildings(s, destination.id, [to], "road");
    const next = moveEditorCity(s, from, to);
    expect(s.tiles[to]).toMatchObject({ road: true, building: "farm" });
    expect(next.tiles[to]).toMatchObject({ cityId: city.id, owner: 0, building: null, road: false });
    expect(city.territory.every(i => next.tiles[i].owner === null && !next.tiles[i].building)).toBe(true);
    expect(next.cities.find(c => c.id === destination.id)!.territory).not.toContain(to);
    expect(next.cities.find(c => c.id === city.id)!.territory.length).toBeGreaterThan(1);
    roundTrip(next);
  });

  it("旧地图、对局与撤销快照只迁移建筑编号，保留原城和自定义名称", () => {
    const draft = createEditorDraft();
    const city = draft.cities[0];
    const site = city.y * draft.options.size + city.x + 1;
    const flat = paintEditorTiles(setEditorCityRadius(draft, city.id, 2), [site], "plain");
    const named = renameEditorCity(flat, city.id, "market");
    const other = site - 2;
    const town = paintEditorBuildings(named, city.id, [site], "town");
    const factory = paintEditorBuildings(paintEditorTiles(town, [other], "plain"), city.id, [other], "factory");
    const grain = site - 1 + draft.options.size;
    const placed = paintEditorBuildings(paintEditorTiles(factory, [grain], "plain"), city.id, [grain], "granary");
    expect(BUILDINGS.granary.name).toBe("谷仓");
    expect(BUILDINGS.factory.name).toBe("工厂");
    expect(BUILDINGS.town.name).toBe("新城");
    const legacy = (raw: string) => raw.replaceAll('"building":"factory"', '"building":"forge"')
      .replaceAll('"building":"granary"', '"building":"windmill"')
      .replaceAll('"building":"town"', '"building":"market"');
    const loaded = deserializeGame(legacy(serializeGame(placed)));
    const restored = deserializeDraft(legacy(serializeDraft(placed)));
    const previous = JSON.parse(legacy(serializeGame(named, [], undefined, placed))).undo;
    const undo = readTurnUndo(named, previous);
    if (!undo || undo === "spent") throw new Error("缺少撤销快照");
    for (const state of [loaded, restored, undo]) {
      expect(state.tiles[site].building).toBe("town");
      expect(state.tiles[grain].building).toBe("granary");
      expect(state.tiles[other].building).toBe("factory");
      expect(state.cities[0]).toMatchObject({ id: city.id, name: "market" });
      expect(serializeGame(state)).not.toContain('"building":"market"');
    }
  });

  it("旧地图和撤销快照移除平地锯木厂，保留道路、发展度和星数", () => {
    const draft = createEditorDraft(), city = draft.cities[0];
    const site = city.y * draft.options.size + city.x + 1;
    const plain = paintEditorTiles(setEditorCityRadius(draft, city.id, 2), [site], "plain");
    const placed = paintEditorBuildings(plain, city.id, [site], "factory");
    const old = paintEditorBuildings(placed, city.id, [site], "road");
    old.tiles[site].buildingLevel = 2;
    old.cities[0].population = 1;
    const legacy = (raw: string) => raw.replaceAll('"building":"factory"', '"building":"sawmill"');
    const loaded = deserializeGame(legacy(serializeGame(old)));
    const restored = deserializeDraft(legacy(serializeDraft(old)));
    const previous = JSON.parse(legacy(serializeGame(plain, [], undefined, old))).undo;
    const undo = readTurnUndo(plain, previous);
    if (!undo || undo === "spent") throw new Error("缺少撤销快照");
    for (const state of [loaded, restored, undo]) {
      expect(state.tiles[site]).toMatchObject({ building: null, terrain: "plain", road: true, owner: city.owner });
      expect(state.tiles[site].builtTurn).toBeUndefined();
      expect(state.tiles[site].buildingLevel).toBeUndefined();
      expect(state.cities[0].population).toBe(1);
      expect(state.players[0].resources).toBe(old.players[0].resources);
    }
  });

  it("伐木场绘制道路和读写草稿保留进度，拆换建筑、改绘地形和撤销领地清空进度", () => {
    const draft = createEditorDraft(), city = draft.cities[0];
    const site = city.y * draft.options.size + city.x + 1;
    const forest = paintEditorTiles(setEditorCityRadius(draft, city.id, 2), [site], "forest");
    const camp = paintEditorBuildings(forest, city.id, [site], "lumberHut");
    expect(camp.tiles[site].loggingTurns).toBe(0);
    camp.tiles[site].loggingTurns = 2;
    const saved = deserializeDraft(serializeDraft(camp));
    const road = paintEditorBuildings(saved, city.id, [site], "road");
    expect(road.tiles[site]).toMatchObject({ road: true, loggingTurns: 2 });
    for (const changed of [
      paintEditorBuildings(road, city.id, [site], "removeBuilding"),
      paintEditorBuildings(road, city.id, [site], "forestTemple"),
      paintEditorTiles(road, [site], "plain"),
      paintEditorTerritory(road, city.id, [site], false),
    ]) expect(changed.tiles[site].loggingTurns).toBeUndefined();
    expect(road.tiles[site].loggingTurns).toBe(2);
  });

  it("全部建筑可直接放置和清除，地形不相容时提示且不改图", () => {
    const draft = createEditorDraft();
    const city = draft.cities[0];
    const center = city.y * draft.options.size + city.x, site = center + 1;
    const district = setEditorCityRadius(draft, city.id, 2);
    const flat = paintEditorTiles(district, district.cities[0].territory, "plain");
    for (const b of Object.values(BUILDINGS)) {
      const ready = paintEditorTiles(flat, [site], b.terrain[0]);
      expect(getEditorBuildingError(ready, city.id, site, b.id)).toBeNull();
      const placed = paintEditorBuildings(ready, city.id, [site], b.id);
      expect(placed.tiles[site]).toMatchObject({ building: b.id, resource: null, ruin: false });
      expect(placed.tiles[site].builtTurn).toBe(placed.round);
      if (b.monument) expect(placed.players[0].builtMonuments).toContain(b.id);
      const removed = paintEditorBuildings(placed, city.id, [site], "removeBuilding");
      expect(removed.tiles[site].building).toBeNull();
      expect(removed.tiles[site].bridgeAxis).toBeUndefined();
      expect(removed.tiles[site].builtTurn).toBeUndefined();
      expect(removed.players[0].builtMonuments).toEqual([]);
    }
    for (const tileId of [center, 0, -1, 120, site]) {
      expect(getEditorBuildingError(flat, city.id, tileId, "waterTemple")).toBeTruthy();
      expect(paintEditorBuildings(flat, city.id, [tileId], "waterTemple")).toBe(flat);
    }
  });

  it("改绘地形连带清理不再适用的相邻桥岸、道路和设施", () => {
    let s = createEditorDraft();
    const city = s.cities[0], at = city.y * s.options.size + city.x + 1;
    s = setEditorCityRadius(s, city.id, 2);
    s = paintEditorTiles(s, s.cities[0].territory, "plain");
    s = paintEditorBuildings(s, city.id, [at], "farm");
    s = paintEditorBuildings(s, city.id, [at], "road");
    expect(s.tiles[at]).toMatchObject({ road: true, building: "farm" });
    s = paintEditorTiles(s, [at], "shallow");
    expect(s.tiles[at]).toMatchObject({ road: false, building: null });
    s = paintEditorBuildings(s, city.id, [at], "bridge");
    expect(s.tiles[at].bridgeAxis).toBeDefined();
    roundTrip(s);
    const banks = neighbors(s.tiles, s.options.size, s.tiles[at]).map(t => t.id);
    s = paintEditorTiles(s, banks, "shallow");
    expect(s.tiles[at].building).toBeNull();
    expect(s.tiles[at].bridgeAxis).toBeUndefined();
    expect(getEditorBuildingError(s, city.id, at, "bridge")).toContain("陆地");
    roundTrip(s);
  });

  it("道路可以连接无主地，不得直接跨国铺设或拆除", () => {
    const s = createEditorDraft("story");
    const road = s.tiles.find(t => t.road && t.owner === null)!;
    const removed = paintEditorBuildings(s, s.cities[0].id, [road.id], "removeRoad");
    expect(removed.tiles[road.id].road).toBe(false);
    const rebuilt = paintEditorBuildings(removed, s.cities[0].id, [road.id], "road");
    expect(rebuilt.tiles[road.id].road).toBe(true);
    const foreign = paintEditorTerritory(rebuilt, s.cities[1].id, [road.id], true);
    expect(paintEditorBuildings(foreign, s.cities[0].id, [road.id], "removeRoad")).toBe(foreign);
    expect(paintEditorBuildings(foreign, s.cities[0].id, [road.id], "road")).toBe(foreign);
    roundTrip(foreign);
  });

  it("导入时拒绝损坏的归属、设施、城市和灯塔数据", () => {
    const s = createEditorDraft("story");
    for (const damage of [
      (g: GameState) => { g.cities[0].territory.push(g.cities[1].territory[0]); },
      (g: GameState) => { g.cities[0].level = 100; },
      (g: GameState) => { g.cities[0].name = g.cities[1].name; },
      (g: GameState) => { g.tiles.find(t => t.building === "port")!.terrain = "forest"; },
      (g: GameState) => { g.tiles[0].lighthouse = false; },
    ]) {
      const bad = structuredClone(s);
      damage(bad);
      expect(() => deserializeDraft(serializeDraft(bad))).toThrow();
    }
  });
});
