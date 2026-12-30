import { describe, expect, it } from "vitest";
import {
  applyAction, getActiveUpkeep, getAvailableActions, getDeferredUpkeep,
  getReachableTiles, getSpendableStars, getUnitSightTiles, isTerritoryResourceAvailable,
  isUnitVisible, updateVisibility, validateAction, type Action, type GameState,
} from "../../src/game";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { addUnit, battlefield } from "./helpers";

const at = (x: number, y: number) => y * 12 + x;
function play(s: GameState, a: Action) {
  const result = applyAction(s, a);
  expect(result.ok, result.error).toBe(true);
  return result.state;
}
const end = (s: GameState) => play(s, { type:"END_TURN" });
const reload = (s: GameState) => deserializeGame(serializeGame(s));

describe("渗透前封存占用格，按距离分圈集结", () => {
  it.each([[1,2],[2,2],[3,3],[4,3],[5,4],[6,4],[9,4]])("等级 %i 最多 %i 支，优先城心和内圈", (level, limit) => {
    const s = battlefield(), city = s.cities[1];
    city.level = level;
    const spy = addUnit(s, 0, "cloak", 9, 10);
    const outer = at(8, 10);
    city.territory.unshift(outer);
    Object.assign(s.tiles[outer], {owner:1, terrain:"mountain"});
    const guard = addUnit(s, 1, "cloak", 9, 9);
    guard.hidden = true;
    const after = play(s, {type:"INFILTRATE",unitId:spy.id,cityId:city.id});
    const recruits = after.units.filter(unit => unit.owner === 0);
    expect(recruits).toHaveLength(limit);
    expect(recruits[0]).toMatchObject({x:10,y:10,type:"dagger"});
    expect(recruits.every(u => u.moved && u.attacked && u.homeCityId === "")).toBe(true);
    const ids = recruits.map(u => at(u.x,u.y));
    expect(new Set(ids).size).toBe(limit);
    for (const id of [at(9,10), at(9,9), outer]) expect(ids).not.toContain(id);
  });

  it.each([0,1,2])("只剩 %i 格时不挤占、不越界，水面保留游击队乘员", vacancies => {
    const s = battlefield(), city = s.cities[1];
    city.level = 5;
    const spy = addUnit(s,0,"cloak",9,9);
    const free = city.territory.slice(-vacancies || city.territory.length);
    for (const id of city.territory) {
      if (id === at(9,9) || free.includes(id)) continue;
      const t = s.tiles[id];
      addUnit(s,1,"defender",t.x,t.y);
    }
    if (vacancies) s.tiles[free[0]].terrain = "shallow";
    const after = play(s, {type:"INFILTRATE",unitId:spy.id,cityId:city.id});
    const recruits = after.units.filter(u => u.owner === 0);
    expect(recruits.map(u => at(u.x,u.y)).sort()).toEqual(free.sort());
    if (vacancies) expect(recruits.find(u => u.type === "pirate")?.carried?.type).toBe("dagger");
    expect(after.units.filter(u => u.owner === 1)).toHaveLength(8-vacancies);
  });
});

describe("探雾和理想可达范围不相互放大", () => {
  it("道路投影不探雾，不经未知道路偷看远端，也不触发远处灯塔或接触", () => {
    const s = battlefield(), p = s.players[0];
    p.explored = [];
    p.metPlayers = [];
    p.technologies = ["roads","riding"];
    const rider = addUnit(s,0,"rider",3,5);
    for (let x=3;x<=7;x++) s.tiles[at(x,5)].road = true;
    const enemy = addUnit(s,1,"warrior",7,5);
    s.tiles[at(6,5)].lighthouse = true;
    updateVisibility(s);
    const surveyed = p.explored.slice();
    for(let i=0;i<3;i++) updateVisibility(s);
    expect(p.explored).toEqual(surveyed);
    expect(p.explored).toContain(at(4,5));
    for (let x=5;x<=7;x++) {
      expect(p.explored).not.toContain(at(x,5));
      expect(getUnitSightTiles(s,rider)).not.toContain(at(x,5));
    }
    expect(end(s).players[0].metPlayers).toEqual([]);
    p.explored.push(at(7,5));
    updateVisibility(s);
    expect(isUnitVisible(s,enemy,0)).toBe(false);
    p.explored.push(at(5,5),at(6,5));
    updateVisibility(s);
    expect(isUnitVisible(s,enemy,0)).toBe(true);
    expect(reload(s).players[0].visible).toEqual(p.visible);
    expect(p.visible.every(id => p.explored.includes(id))).toBe(true);
  });

  it("开发命令与可用动作清单一致，原地获得视野才能操作", () => {
    const s = battlefield(), tileId = at(3,1), tile = s.tiles[tileId];
    tile.owner = 0;
    s.cities[0].territory.push(tileId);
    const actions: Action[] = [
      {type:"BUILD",building:"lumberHut",tileId}, {type:"BURN_FOREST",tileId}, {type:"ROAD",tileId},
      {type:"GROW_FOREST",tileId},{type:"DESTROY",tileId}, {type:"HARVEST",tileId},
      {type:"BUILD",building:"farm",tileId},
    ];
    for (const a of actions) {
      tile.terrain = a.type === "BURN_FOREST" || (a.type === "BUILD" && a.building === "lumberHut") ? "forest" : "plain";
      tile.resource = a.type === "BUILD" && a.building === "farm" ? "crop" : a.type === "HARVEST" ? "fruit" : null;
      tile.building = a.type === "DESTROY" ? "farm" : null;
      updateVisibility(s);
      expect(validateAction(s,a)).not.toBeNull();
      expect(getAvailableActions(s)).not.toContainEqual(a);
      expect(isTerritoryResourceAvailable(s,tile,0)).toBe(false);
      addUnit(s,0,"warrior",2,1);
      updateVisibility(s);
      expect(validateAction(s,a),a.type).toBeNull();
      expect(getAvailableActions(s)).toContainEqual(a);
      s.units = [];
    }
  });
});

it("侦察船载老兵轻骑兵登陆后不能凭撤离再走一次", () => {
  const s = battlefield(), ship = addUnit(s,0,"scout",4,4);
  s.tiles[at(4,4)].terrain = "shallow";
  ship.carried = {type:"rider", kills:4, maxHp:15, veteran:true};
  ship.hp = 7;
  ship.maxHp = 15;
  const after = play(s,{type:"MOVE",unitId:ship.id,to:at(4,5)});
  expect(after.units[0]).toMatchObject({type:"rider",hp:7,maxHp:15,kills:4,veteran:true});
  expect(getReachableTiles(after,ship.id)).toEqual([]);
});

it("即时工兵只花三颗星，读档、改预算和回合结束都不会收取首回合维护费", () => {
  const s = battlefield();
  s.options.quickMode = false;
  s.players[0].resources = 5;
  const t = reload(play(s,{type:"TRAIN",cityId:s.cities[0].id,unitType:"defender"}));
  expect(getSpendableStars(t,0)).toBe(2);
  expect(getActiveUpkeep(t,0)).toBe(0);
  expect(getDeferredUpkeep(t,0)).toBe(2);
  const enemy = end(play(t,{type:"SET_OVERSPEND",enabled:true}));
  expect(enemy.players[0].resources).toBe(2);
  const back = end(enemy);
  expect(getActiveUpkeep(back,0)).toBe(2);
  expect(end(back).players[0].resources).toBe(back.players[0].resources-2);
  t.units[0].deployedRound = t.round + 1;
  expect(() => reload(t)).toThrow();
});
