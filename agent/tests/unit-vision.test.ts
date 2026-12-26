import { describe, expect, it } from "vitest";
import {
  applyAction, distance, getAttackTargets, getCityStats, getReachableTiles, getUnitSightTiles, getUnitVision,
  isTerritoryResourceAvailable, isUnitVisible, previewCombat, tileAt, updateVisibility,
  type Action, type GameState, type UnitType, UNITS,
} from "../../src/game";
import { friendlyRoadClaims, searchMovement } from "../../src/game/rules/movement";
import { sightByPlayer, surveyByPlayer } from "../../src/game/rules/sight";
import { observe } from "../../src/game/ai/knowledge";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { addCity, addUnit, battlefield, newGame } from "./helpers";

const at = (x: number, y: number) => y * 12 + x;

function act(s: GameState, action: Action) {
  const result = applyAction(s, action);
  expect(result.ok, result.error).toBe(true);
  return result.state;
}

describe("永久地图与实时视野", () => {
  it("所有兵种在平地、道路、山地及水面的视野与逐格满移动力搜索一致，搜索不改写探雾范围", () => {
    const s = battlefield();
    for (const type of Object.keys(UNITS) as UnitType[]) {
      const naval = UNITS[type].skills.includes("water");
      for (const origin of naval ? ["shallow", "deep"] as const : ["plain", "mountain", "road"] as const) {
        s.units = [];
        const u = addUnit(s, 0, type, 5, 5);
        if (naval) u.carried = { type: "warrior", maxHp: 10, veteran: false, kills: 0 };
        for (const t of s.tiles) {
          if (t.cityId) continue;
          t.terrain = naval ? "shallow" : "plain";
          t.road = !naval;
        }
        const tile = tileAt(s, u);
        tile.road = origin === "road";
        tile.terrain = origin === "road" ? "plain" : origin;
        const direct = surveyByPlayer(s);
        const before = structuredClone(direct);
        const occupancy = friendlyRoadClaims(s, 0);
        const search = searchMovement(s, u, false, false, { occupancy, sight: true });
        const expected = new Set(s.tiles.filter(t => distance(t, u) <= getUnitVision(s, u)).map(t => t.id));
        for (const id of search.reachable) expected.add(id);
        expect(new Set(getUnitSightTiles(s, u)), type + origin).toEqual(expected);
        expect(new Set(sightByPlayer(s, direct)[0])).toEqual(new Set([...before[0], ...expected]));
        expect(direct).toEqual(before);
      }
    }
  });

  it.each(["free", "fair", "story"] as const)("%s 开局及旧版全图可见存档按现有单位、城和使馆计算视野", scenario => {
    const s = newGame({ scenario, civilization: "imperia" });
    const stale = structuredClone(s);
    for (const p of stale.players) p.visible = [...p.explored];
    const restored = deserializeGame(serializeGame(stale));
    for (const p of restored.players) {
      const units = s.units.filter(u => u.owner === p.id);
      const cities = s.cities.filter(c => c.owner === p.id ||
        (c.capitalOf !== null && c.owner === c.capitalOf && p.embassies.includes(c.owner)));
      const unitSight = new Set(units.flatMap(u => getUnitSightTiles(s, u)));
      const expected = p.explored.filter(id => unitSight.has(id)
        || cities.some(c => distance(s.tiles[id], c) <= 1));
      expect(p.visible).toEqual(expected);
      expect(p.visible).toEqual(s.players[p.id].visible);
      expect(p.explored).toEqual(s.players[p.id].explored);
      expect(p.stats.explored).toBe(p.explored.length);
      expect(p.score).toBe(s.players[p.id].score);
      expect(p.visible.length).toBeLessThan(s.tiles.length);
    }
    expect(restored.events).toEqual(s.events);
  });

  it("城市中心和八邻格均可见，扩界只增加开图面积，村庄和外国城市不共享视野", () => {
    const s = battlefield(), p = s.players[0];
    p.explored = [];
    p.technologies = [];
    const town = addCity(s, 5, 5, 0);
    town.borderExpanded = true;
    addCity(s, 9, 3);
    const center = addUnit(s, 1, "warrior", 5, 5);
    const corner = addUnit(s, 1, "archer", 6, 6);
    const outer = addUnit(s, 1, "warrior", 7, 5);
    updateVisibility(s);
    expect(p.visible).toHaveLength(18);
    for (const t of s.tiles.filter(t => distance(t, town) <= 2)) {
      expect(p.explored).toContain(t.id);
      expect(p.visible.includes(t.id)).toBe(distance(t, town) <= 1);
    }
    expect([center, corner, outer].map(u => isUnitVisible(s, u, 0))).toEqual([true, true, false]);
    expect(p.visible).not.toContain(at(9, 3));
    expect(p.visible).not.toContain(at(10, 10));
    s.currentPlayer = 1;
    center.capturedTurn = 0;
    const lost = act(s, { type: "CAPTURE", unitId: center.id });
    expect(lost.players[0].visible).toHaveLength(9);
    expect(lost.players[0].explored).toEqual(p.explored);
    expect(isUnitVisible(lost, corner, 0)).toBe(false);
  });

  it("设馆让派驻国看见首都九格，开战撤馆移除视野且保留地形", () => {
    const s = battlefield(), p = s.players[0];
    p.explored = [];
    const guard = addUnit(s, 1, "warrior", 10, 10);
    const corner = addUnit(s, 1, "warrior", 9, 9);
    const distant = addUnit(s, 1, "archer", 8, 10);
    const own = addUnit(s, 0, "warrior", 5, 5);
    const opponent = addUnit(s, 1, "warrior", 6, 5);
    updateVisibility(s);
    expect(p.explored).toContain(at(10, 10));
    expect(p.explored).not.toContain(at(9, 9));
    expect(isUnitVisible(s, guard, 0)).toBe(false);
    const posted = act(s, { type: "EMBASSY", targetPlayer: 1 });
    expect(posted.players[0].visible.length).toBe(p.visible.length + 9);
    expect(posted.players[1].visible).toEqual(s.players[1].visible);
    expect([guard, corner, distant].map(u => isUnitVisible(posted, u, 0))).toEqual([true, true, false]);
    const attacked = act(posted, { type: "ATTACK", unitId: own.id, targetId: opponent.id });
    expect(attacked.players[0].embassies).toEqual([]);
    expect(attacked.players[0].explored).toContain(at(9, 9));
    expect(isUnitVisible(attacked, guard, 0)).toBe(false);
    expect(isUnitVisible(attacked, corner, 0)).toBe(false);
  });

  it("登山扩大探索和实时视野，地图边缘不会绕到另一侧", () => {
    const s = battlefield();
    s.players[0].explored = [];
    const regular = addUnit(s, 0, "warrior", 5, 5);
    const lookout = addUnit(s, 0, "cloak", 11, 0);
    const target = addUnit(s, 1, "archer", 7, 7);
    const edge = addUnit(s, 1, "warrior", 9, 2);
    updateVisibility(s);
    expect(getUnitVision(s, regular)).toBe(1);
    expect(getUnitVision(s, lookout)).toBe(2);
    expect(isUnitVisible(s, target, 0)).toBe(false);
    expect(s.players[0].explored).not.toContain(at(7, 7));
    expect(isUnitVisible(s, edge, 0)).toBe(true);
    expect(s.players[0].visible).not.toContain(at(8, 1));
    for (const u of [regular, lookout]) tileAt(s, u).terrain = "mountain";
    updateVisibility(s);
    expect(getUnitVision(s, regular)).toBe(2);
    expect(getUnitVision(s, lookout)).toBe(2);
    expect(s.players[0].explored).toContain(at(7, 7));
    expect(isUnitVisible(s, target, 0)).toBe(true);
    expect(s.players[0].visible).toHaveLength(9 + 25 + 9);
    expect(getUnitSightTiles(s, regular)).toHaveLength(25);
    expect(getUnitSightTiles(s, lookout)).toHaveLength(9);
    tileAt(s, regular).terrain = "plain";
    updateVisibility(s);
    expect(isUnitVisible(s, target, 0)).toBe(false);
    expect(s.players[0].explored).toContain(at(7, 7));
  });

  it("侦察重叠时最后一人离开才失去目标，攻击预览、执行和 AI 采用相同判定", () => {
    const s = battlefield();
    const archer = addUnit(s, 0, "archer", 4, 4);
    const a = addUnit(s, 0, "warrior", 5, 3);
    const b = addUnit(s, 0, "warrior", 6, 5);
    const target = addUnit(s, 1, "archer", 6, 4);
    const order = { type: "ATTACK", unitId: archer.id, targetId: target.id } as const;
    updateVisibility(s);
    const first = act(s, { type: "MOVE", unitId: a.id, to: at(4, 3) });
    expect(getAttackTargets(first, archer.id)).toContainEqual(target);
    expect(previewCombat(first, archer.id, target.id)).toMatchObject({ canAttack: true, retaliation: 0 });
    expect(observe(first).enemies).toContainEqual(target);
    const second = act(first, { type: "MOVE", unitId: b.id, to: at(6, 6) });
    expect(second.players[0].explored).toContain(at(6, 4));
    expect(second.players[0].visible).not.toContain(at(6, 4));
    expect(getAttackTargets(second, archer.id)).toEqual([]);
    expect(previewCombat(second, archer.id, target.id).canAttack).toBe(false);
    expect(applyAction(second, order).ok).toBe(false);
    expect(observe(second).enemies).toEqual([]);
    expect(observe(second).occupants.has(at(6, 4))).toBe(false);
    expect(isUnitVisible(second, target, 1)).toBe(true);
    expect(isUnitVisible(deserializeGame(serializeGame(second)), target, 0)).toBe(false);
  });

  it("隐蔽规则优先，视野内的移动预览与资源提示不暴露潜伏单位，接触才现身", () => {
    const s = battlefield();
    const scout = addUnit(s, 0, "rider", 4, 4);
    const tile = s.tiles[at(6, 4)];
    Object.assign(tile, { owner: 0, resource: "fruit" });
    s.cities[0].territory.push(tile.id);
    updateVisibility(s);
    const preview = getReachableTiles(s, scout.id);
    const blocker = addUnit(s, 1, "cloak", 6, 4);
    blocker.hidden = true;
    updateVisibility(s);
    expect(getReachableTiles(s, scout.id)).toEqual(preview);
    expect(isTerritoryResourceAvailable(s, tile, 0)).toBe(true);
    const contact = act(s, { type: "MOVE", unitId: scout.id, to: tile.id });
    expect(contact.units.find(u => u.id === scout.id)).toMatchObject({ x: 4, y: 4 });
    expect(contact.units.find(u => u.id === blocker.id)?.hidden).toBe(false);
    const near = act(s, { type: "MOVE", unitId: scout.id, to: at(5, 4) });
    expect(near.players[0].visible).toContain(tile.id);
    expect(isUnitVisible(near, blocker, 0)).toBe(false);
    expect(isTerritoryResourceAvailable(near, tile, 0)).toBe(true);
    near.units.find(u => u.id === blocker.id)!.hidden = false;
    expect(isTerritoryResourceAvailable(near, tile, 0)).toBe(false);
  });

  it("离开视野的已探索领土要先恢复视野才能采集、建造和铺路", () => {
    const s = battlefield();
    s.cities[0].borderExpanded = true;
    for (const id of [at(3, 1), at(3, 2), at(3, 3)]) {
      s.cities[0].territory.push(id);
      s.tiles[id].owner = 0;
    }
    s.tiles[at(3, 1)].resource = "fruit";
    s.tiles[at(3, 2)].resource = "crop";
    updateVisibility(s);
    expect(s.players[0].visible).not.toContain(at(3, 1));
    expect(applyAction(s, { type: "HARVEST", tileId: at(3, 1) }).ok).toBe(false);
    expect(applyAction(s, { type: "BUILD", tileId: at(3, 2), building:"farm" }).ok).toBe(false);
    expect(applyAction(s, { type: "ROAD", tileId: at(3, 3) }).ok).toBe(false);
    addUnit(s, 0, "warrior", 2, 2);
    updateVisibility(s);
    const harvest = act(s, { type: "HARVEST", tileId: at(3, 1) });
    const build = act(harvest, { type: "BUILD", tileId: at(3, 2), building: "farm" });
    const road = act(build, { type: "ROAD", tileId: at(3, 3) });
    expect(road.tiles[at(3, 1)].resource).toBeNull();
    expect(road.tiles[at(3, 2)].building).toBe("farm");
    expect(road.tiles[at(3, 3)].road).toBe(true);
  });

  it.each(["fair", "free"] as const)("%s 视野外断路只扣发展度，撤离即恢复", scenario => {
    const s = battlefield();
    s.options.scenario = scenario;
    const town = addCity(s, 7, 1, 0);
    for (let x = 2; x <= 6; x++) s.tiles[at(x, 1)].road = true;
    const guard = addUnit(s, 1, "warrior", 4, 2);
    updateVisibility(s);
    const linked = act(s, { type: "END_TURN" });
    const cut = act(linked, { type: "MOVE", unitId: guard.id, to: at(4, 1) });
    expect(isUnitVisible(cut, cut.units[0], 0)).toBe(false);
    const restored = deserializeGame(serializeGame(cut));
    const turn = act(act(restored, { type: "END_TURN" }), { type: "END_TURN" });
    const open = act(turn, { type: "MOVE", unitId: guard.id, to: at(4, 2) });
    for (const state of [linked, cut, restored, open]) {
      const connected = state === linked || state === open;
      const city = state.cities.find(c => c.id === town.id)!;
      expect(getCityStats(state, city)).toMatchObject({
        connected, blockaded: !connected, roadId: undefined, population: Number(connected), retained: 2, capacity: 2,
      });
      expect(state.cities[0].population).toBe(Number(connected));
    }
  });
});
