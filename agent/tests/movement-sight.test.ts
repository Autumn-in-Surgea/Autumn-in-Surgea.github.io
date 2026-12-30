import { describe, expect, it } from "vitest";
import {
  applyAction, canApplyAction, canBuild, getAttackTargets, getMovementPath, getReachableTiles,
  getUnitSightTiles, isTerritoryResourceAvailable, isUnitVisible, isWater, movementCost,
  updateConnections, updateVisibility, type Action, type GameState, type Tile,
} from "../../src/game";
import { observe } from "../../src/game/ai/knowledge";
import { navigationField } from "../../src/game/ai/navigation";
import { roadLink } from "../../src/game/ai/development";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { observeMoves } from "../../src/workers/visibleMove";
import { addCity, addUnit, battlefield } from "./helpers";

const at = (x: number, y: number) => y * 12 + x;

function ally(game: GameState) {
  game.players[0].peaceWith = [1];
  game.players[1].peaceWith = [0];
}

describe("单位视野合并探雾范围和整回合可达格", () => {
  it.each(["free", "fair", "story"] as const)("%s 骑兵看穿封锁和控制区，移动、攻击和换回合不缩小视野", scenario => {
    const s = battlefield();
    s.options.scenario = scenario;
    s.players[0].explored = [at(5, 5), at(6, 5), at(7, 5)];
    for (let x = 3; x <= 8; x++) Object.assign(s.tiles[at(x, 5)], { road: true, owner: 0 });
    const rider = addUnit(s, 0, "rider", 3, 5);
    const blocker = addUnit(s, 1, "warrior", 4, 5);
    const behind = addUnit(s, 1, "warrior", 7, 5);
    updateVisibility(s);
    expect(getReachableTiles(s, rider.id)).not.toContain(at(7, 5));
    expect(getAttackTargets(s, rider.id)).toContain(blocker);
    expect(isUnitVisible(s, behind, 0)).toBe(true);
    const sight = s.players[0].visible;
    expect(sight).not.toContain(at(8, 5));
    rider.moved = rider.attacked = rider.escapeUsed = true;
    s.currentPlayer = 1;
    updateVisibility(s);
    expect(getReachableTiles(s, rider.id)).toEqual([]);
    expect(s.players[0].visible).toEqual(sight);
    s.tiles[at(5, 5)].road = false;
    updateVisibility(s);
    expect(isUnitVisible(s, behind, 0)).toBe(false);
    expect(s.players[0].explored).toContain(at(7, 5));
  });

  it("邻格不可通行也能看见，视野向外延伸时仍受地形、科技和道路影响", () => {
    const s = battlefield();
    const rider = addUnit(s, 0, "rider", 4, 5);
    const origin = at(4, 5), middle = at(5, 5), far = at(6, 5);
    s.players[0].technologies = [];
    for (const t of s.tiles) if (t.x === 5) t.terrain = "mountain";
    const adjacent = s.tiles.filter(t => Math.abs(t.x - rider.x) <= 1 && Math.abs(t.y - rider.y) <= 1);
    const verify = (canCross: boolean, seesFar: boolean) => {
      const sight = getUnitSightTiles(s, rider);
      const reachable = getReachableTiles(s, rider.id);
      const expected = new Set([...adjacent.map(t => t.id), ...reachable]);
      expect(new Set(sight)).toEqual(expected);
      expect(sight.length).toBe(expected.size);
      expect(sight).toContain(middle);
      expect(reachable.includes(middle)).toBe(canCross);
      expect(sight.includes(far)).toBe(seesFar);
    };
    verify(false, false);
    s.players[0].technologies = ["climbing"];
    verify(true, false);
    s.tiles[middle].terrain = "forest";
    verify(true, false);
    s.tiles[middle].road = s.tiles[origin].road = true;
    verify(true, true);
    Object.assign(s.tiles[middle], { terrain: "shallow", owner: 0, road: false, building: "bridge" });
    verify(true, true);
    s.tiles[middle].building = null;
    verify(false, false);
  });

  it.each(["mountain", "shallow"] as const)("位于 %s 的敌军仅在可见时阻断邻格通行", terrain => {
    const s = battlefield();
    s.players[0].technologies = [];
    const rider = addUnit(s, 0, "rider", 3, 5);
    const guard = addUnit(s, 1, terrain === "mountain" ? "warrior" : "raft", 5, 4);
    s.tiles[at(5, 4)].terrain = terrain;
    s.tiles[at(4, 4)].terrain = terrain;
    s.tiles[at(4, 6)].terrain = "mountain";
    updateVisibility(s);
    const action = { type: "MOVE", unitId: rider.id, to: at(5, 5) } as const;
    expect(isUnitVisible(s, guard, 0)).toBe(false);
    expect(getReachableTiles(s, rider.id)).toContain(action.to);
    expect(getReachableTiles(observe(s).view, rider.id)).toEqual(getReachableTiles(s, rider.id, true));
    const result = applyAction(s, action);
    expect(result.ok).toBe(true);
    expect(observeMoves(s, result.state, action)[0].path).toEqual([at(3, 5), at(4, 5), at(5, 5)]);
    // The guard enters the rider's exploration square on impassable terrain.
    guard.x = 4;
    updateVisibility(s);
    expect(isUnitVisible(s, guard, 0)).toBe(true);
    expect(observe(s).enemies).toContain(guard);
    expect(getUnitSightTiles(s, rider)).toContain(action.to);
    expect(getReachableTiles(s, rider.id)).not.toContain(action.to);
    expect(canApplyAction(s, action)).toBe(false);
  });

  it("潜伏者不改变经过路线或回放，直接接触才揭露并保留行动", () => {
    const s = battlefield();
    const rider = addUnit(s, 0, "rider", 3, 5);
    for (const y of [4, 6]) s.tiles[at(4, y)].terrain = "deep";
    updateVisibility(s);
    const preview = getReachableTiles(s, rider.id);
    const spy = addUnit(s, 1, "cloak", 4, 5);
    spy.hidden = true;
    updateVisibility(s);
    expect(getReachableTiles(s, rider.id)).toEqual(preview);
    const through = { type: "MOVE", unitId: rider.id, to: at(5, 5) } as const;
    const moved = applyAction(s, through);
    expect(moved.ok).toBe(true);
    expect(observeMoves(s, moved.state, through)).toMatchObject([{ path: [at(3, 5), at(4, 5), at(5, 5)] }]);
    expect(moved.state.units[1].hidden).toBe(true);
    const contact = applyAction(s, { ...through, to: at(4, 5) });
    expect(contact.ok).toBe(true);
    expect(contact.state.units).toMatchObject([{ x: 3, moved: false }, { x: 4, hidden: false }]);
    expect(getReachableTiles(contact.state, rider.id)).not.toContain(at(4, 5));
  });
});

describe("同盟军驻留", () => {
  function foreignRoad() {
    const s = battlefield();
    s.options.aiCount = 2;
    s.players.push({ ...structuredClone(s.players[1]), id: 2, metPlayers: [0, 1] });
    for (const p of s.players.slice(0, 2)) p.metPlayers.push(2);
    addCity(s, 5, 4, 2).capitalOf = 2;
    ally(s);
    for (const x of [3, 4, 5]) s.tiles[at(x, 5)].road = true;
    return s;
  }

  it.each(["road", "bridge"])("未共享视野的盟军占领第三国 %s 时，可达格均可见，读档结果一致", kind => {
    const s = foreignRoad();
    const soldier = addUnit(s, 0, "warrior", 3, 5);
    addUnit(s, 1, "warrior", 4, 5);
    if (kind === "bridge") Object.assign(s.tiles[at(4, 5)],
      { road: false, terrain: "shallow", building: "bridge", bridgeAxis: "westEast" });
    const to = at(5, 5);
    s.players[0].visible = [];
    updateVisibility(s);
    const path = [at(3, 5), at(4, 5), to];
    expect(getMovementPath(s, soldier.id, to)).toEqual(path);
    expect(getUnitSightTiles(s, soldier)).toContain(to);
    expect(s.players[0].visible).toEqual(expect.arrayContaining(getReachableTiles(s, soldier.id)));
    expect(applyAction(s, { type: "MOVE", unitId: soldier.id, to }).ok).toBe(true);
    const guard = addUnit(s, 2, "warrior", 5, 5);
    updateVisibility(s);
    s.players[0].visible = []; // stale save, before the new sight rules
    const loaded = deserializeGame(serializeGame(s));
    expect(isUnitVisible(loaded, guard, 0)).toBe(true);
    expect(getReachableTiles(loaded, soldier.id)).not.toContain(to);
    expect(getReachableTiles(observe(loaded).view, soldier.id)).not.toContain(to);
  });

  it("最后半步不会靠视野外的盟军发现其自身，潜伏者也不提供占路加成", () => {
    const s = foreignRoad();
    const soldier = addUnit(s, 0, "warrior", 3, 5);
    const ally = addUnit(s, 1, "cloak", 5, 5);
    const middle = s.tiles[at(4, 5)];
    middle.owner = null;
    updateVisibility(s);
    expect(isUnitVisible(s, ally, 0)).toBe(false);
    ally.x = 4;
    updateVisibility(s);
    expect(getUnitSightTiles(s, soldier)).not.toContain(at(5, 5));
    middle.owner = 2;
    ally.hidden = true;
    updateVisibility(s);
    expect(getUnitSightTiles(s, soldier)).not.toContain(at(5, 5));
  });
  const tileId = at(2, 1);
  const actions: [Partial<Tile>, Action][] = [
    [{ resource: "crop" }, { type: "BUILD", tileId, building: "farm" }],
    [{ resource: "fruit" }, { type: "HARVEST", tileId }],
    [{}, { type: "ROAD", tileId }],
    [{}, { type: "GROW_FOREST", tileId }],
    [{ terrain: "forest" }, { type: "BUILD", tileId, building: "lumberHut" }],
    [{ terrain: "forest" }, { type: "BURN_FOREST", tileId }],
    [{ building: "farm" }, { type: "DESTROY", tileId }],
  ];
  for (const [props, action] of actions) it(`允许盟军脚下的 ${action.type === "BUILD" ? action.building : action.type}，敌占时仍受阻`, () => {
    const s = battlefield();
    const guard = addUnit(s, 1, "warrior", 2, 1);
    const tile = Object.assign(s.tiles[tileId], props);
    updateVisibility(s);
    expect(canApplyAction(s, action)).toBe(false);
    ally(s);
    if (action.type === "BUILD") expect(canBuild(s, tile.id, action.building)).toBe(true);
    if (action.type === "HARVEST") expect(isTerritoryResourceAvailable(s, tile, 0)).toBe(true);
    const result = applyAction(s, action);
    expect(result.ok, result.error).toBe(true);
    expect(result.state.units).toContainEqual(guard);
  });

  it("道路经过盟军时可建设、连通和行军，不会调动盟军或与之重叠", () => {
    const s = battlefield();
    ally(s);
    const town = addCity(s, 3, 1, 0);
    const mover = addUnit(s, 0, "warrior", 1, 1);
    const guard = addUnit(s, 1, "warrior", 2, 1);
    for (const y of [0, 2]) s.tiles[at(2, y)].terrain = "mountain";
    expect(roadLink(s, observe(s), 3)?.tileId).toBe(tileId);
    const built = applyAction(s, { type: "ROAD", tileId }).state;
    const end = at(town.x, town.y);
    expect(built.cities.find(c => c.id === town.id)?.connected).toBe(true);
    expect(getMovementPath(built, mover.id, end)).toEqual([at(1, 1), tileId, end]);
    expect(getMovementPath(built, mover.id, tileId)).toEqual([]);
    const move = applyAction(built, { type: "MOVE", unitId: mover.id, to: end });
    expect(move.ok, move.error).toBe(true);
    expect(move.state.units).toContainEqual(guard);
    built.players.forEach(p => { p.peaceWith = []; });
    updateConnections(built);
    expect(built.cities.find(c => c.id === town.id)?.connected).toBe(false);
    expect(getMovementPath(built, mover.id, end)).toEqual([]);
  });
});

describe.each(["scout", "bomber"] as const)("%s 登陆规则", type => {
  function atSea() {
    const s = battlefield();
    const ship = addUnit(s, 0, type, 5, 5);
    ship.carried = { type: "warrior", maxHp: 10, veteran: false, kills: 0 };
    const port = s.tiles[at(5, 5)];
    Object.assign(port, { terrain: "shallow", building: "port", owner: 0 });
    Object.assign(s.tiles[at(6, 5)], { terrain: "shallow", building: "bridge" });
    s.tiles[at(7, 5)].terrain = "deep";
    return { s, ship, port };
  }

  it("保留水道和桥下通行，侦察船可登陆或换位，炮舰限制水域", () => {
    const { s, ship, port } = atSea();
    const shore = s.tiles[at(5, 6)], sea = s.tiles[at(7, 5)];
    updateVisibility(s);
    expect(getMovementPath(s, ship.id, sea.id)).toEqual([port.id, at(6, 5), sea.id]);
    if (type === "scout") {
      expect(getMovementPath(s, ship.id, shore.id)).toEqual([port.id, shore.id]);
      const landing = applyAction(s, { type: "MOVE", unitId: ship.id, to: shore.id });
      expect(landing.ok).toBe(true);
      expect(landing.state.units[0]).toMatchObject({ type: "warrior", moved: true, attacked: true });
      expect(landing.state.units[0].carried).toBeUndefined();
      const guard = addUnit(s, 0, "warrior", shore.x, shore.y);
      const swap = applyAction(s, { type:"MOVE", unitId:guard.id, to:port.id });
      expect(swap.ok).toBe(true);
      expect(swap.state.units.map(u => u.type)).toEqual(["warrior","raft"]);
      return;
    }
    expect(movementCost(s, ship, port, shore)).toBe(Infinity);
    expect(getMovementPath(s, ship.id, shore.id)).toEqual([]);
    expect(canApplyAction(s, { type: "MOVE", unitId: ship.id, to: shore.id })).toBe(false);
    const soldier = addUnit(s, 0, "warrior", shore.x, shore.y);
    expect(canApplyAction(s, { type: "MOVE", unitId: soldier.id, to: port.id })).toBe(false);
    sea.ruin = true;
    const field = navigationField(s, observe(s), ship);
    expect(field.has(port.id)).toBe(true);
    expect([...field.keys()].every(id => isWater(s.tiles[id]))).toBe(true);
  });

  it("战舰可自行发现探雾范围内的岸上目标，射击后保留舰型和位置", () => {
    const { s, ship } = atSea();
    const target = addUnit(s, 1, "warrior", 5, type === "scout" ? 7 : 6);
    updateVisibility(s);
    expect(getReachableTiles(s, ship.id)).not.toContain(at(target.x, target.y));
    expect(getAttackTargets(s, ship.id)).toContain(target);
    const shot = applyAction(s, { type: "ATTACK", unitId: ship.id, targetId: target.id });
    expect(shot.ok, shot.error).toBe(true);
    expect(shot.state.units.find(u => u.id === ship.id)).toMatchObject({ x: 5, y: 5, type });
  });
});

it("炮舰射程内超出探雾和通航范围的岸上目标仍须友军观察", () => {
  const s = battlefield();
  const ship = addUnit(s, 0, "bomber", 5, 5);
  s.tiles[at(5, 5)].terrain = "shallow";
  const target = addUnit(s, 1, "warrior", 5, 8);
  updateVisibility(s);
  expect(getAttackTargets(s, ship.id)).toEqual([]);
  addUnit(s, 0, "warrior", 5, 9);
  updateVisibility(s);
  expect(getAttackTargets(s, ship.id)).toContain(target);
});
