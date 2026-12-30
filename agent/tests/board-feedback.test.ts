import { describe, expect, it } from "vitest";
import { applyAction, getIncomeBreakdown, updateVisibility } from "../../src/game";
import { planOverview } from "../../src/scene/Overview";
import { actionCue, cannonLaunches, observedCue } from "../../src/ui/sound";
import { planCombat } from "../../src/scene/combatMotion";
import { observeMoves } from "../../src/workers/visibleMove";
import { rememberActionPlayback } from "../../src/workers/combatEvents";
import { observedActionTile } from "../../src/store/actionPlayback";
import { planStructurePlayback } from "../../src/store/structurePlayback";
import { addUnit, battlefield } from "./helpers";

describe("远景和操作反馈", () => {
  it.each(["catapult", "bomber", "giant", "juggernaut"] as const)("为 %s 的开炮和可见回放使用同一炮声", type => {
    const before = battlefield();
    before.currentPlayer = 1;
    const attacker = addUnit(before, 1, type, 4, 4);
    if (type === "bomber" || type === "juggernaut") before.tiles[52].terrain = "shallow";
    const target = addUnit(before, 0, "warrior", 5, 4);
    const action = { type: "ATTACK", unitId: attacker.id, targetId: target.id } as const;
    expect(actionCue(action, before)).toBe("cannon");
    const { ok, state: after } = applyAction(before, action);
    expect(ok).toBe(true);
    const step = { id: 1, focusTile: 53, previousGame: before, ...planStructurePlayback(before, after) };
    expect(observedCue(step, after)).toBe("cannon");
    const strikes = planCombat(before, after);
    expect(cannonLaunches(before, after, strikes)).toEqual([strikes[0].launch]);
    rememberActionPlayback(before, after, [], [], false);
    expect(observedCue(step, after)).toBeNull();
    expect(cannonLaunches(before, after, strikes)).toEqual([]);
  });

  it("步兵进攻用原音效，装甲反击在第二次出手时开炮", () => {
    const before = battlefield();
    const attacker = addUnit(before, 0, "warrior", 4, 4);
    const tank = addUnit(before, 1, "giant", 5, 4);
    const action = { type: "ATTACK", unitId: attacker.id, targetId: tank.id } as const;
    expect(actionCue(action, before)).toBe("attack");
    const { state: after } = applyAction(before, action);
    const strikes = planCombat(before, after);
    expect(strikes).toHaveLength(2);
    expect(cannonLaunches(before, after, strikes)).toEqual([strikes[1].launch]);
  });

  it("炮舰溅射和无畏舰移动齐射每轮各响一次", () => {
    for (const type of ["bomber", "juggernaut"] as const) {
      const before = battlefield();
      const ship = addUnit(before, 0, type, 3, 3);
      before.tiles[39].terrain = before.tiles[40].terrain = "shallow";
      const a = addUnit(before, 1, "warrior", 5, 3);
      addUnit(before, 1, "warrior", 5, 4);
      const { ok, state: after } = applyAction(before, type === "bomber"
        ? { type: "ATTACK", unitId: ship.id, targetId: a.id }
        : { type: "MOVE", unitId: ship.id, to: 40 });
      expect(ok).toBe(true);
      const strikes = planCombat(before, after);
      expect(strikes).toHaveLength(2);
      expect(cannonLaunches(before, after, strikes)).toEqual([strikes[0].launch]);
    }
  });

  it("大图仅合批已勘测且静止的物产，单位、道路、城镇和动画保留详细表现", () => {
    const game = battlefield();
    for (const id of [3,4,5,6,7,8]) {
      Object.assign(game.tiles[id], { terrain: "mountain", resource: "ore", owner: 0 });
    }
    game.cities.find(c => c.owner === 0)!.territory.push(3,4,5,6,7,8);
    game.tiles[4].road = true;
    game.players[0].visible = [3,5];
    const known = new Set([3,4,5,6,7,13]);
    const plan = planOverview(game, known, new Set([5]), new Map([[6,true]]), true);
    expect(plan.detailed).toEqual(new Set([4,5,6,13]));
    const goods = [...plan.batches.values()].filter(({ art }) => art.kind === "resource");
    expect(goods).toHaveLength(2);
    expect(goods.find(({ art }) => art.kind === "resource" && art.hint)?.tiles).toEqual([3]);
    expect([...plan.batches.values()].flatMap(b => b.tiles).sort()).toEqual([3,3,7,7]);
    const plain = planOverview(game, known, new Set([5]), new Map([[6,true]]), false);
    expect([...plain.batches.values()].some(b => b.art.kind === "resource" && b.art.hint)).toBe(false);
  });

  it("对手在暗区施工不会泄露镜头或声音，退回视野时也不补播", () => {
    const before = battlefield();
    before.currentPlayer = 1;
    updateVisibility(before);
    const after = structuredClone(before);
    const id = 10 * 12 + 9;
    after.tiles[id].building = "farm";
    const action = { type: "BUILD", tileId: id, building: "farm" } as const;
    expect(observedActionTile(before, after, action, [])).toBeNull();
    const plan = planStructurePlayback(before, after);
    expect(plan.structures.size).toBe(0);
    expect(observedCue({ focusTile: null, id: 1, ...plan }, after)).toBeNull();
    after.players[0].visible.push(id);
    expect(planStructurePlayback(before, after).structures.size).toBe(0);
  });

  it("骑兵、舰船和炮击反馈不同，敌方移动仅依据目击的路段", () => {
    const before = battlefield();
    const rider = addUnit(before, 1, "rider", 5,5);
    addUnit(before, 0, "warrior", 5,4);
    const gun = addUnit(before, 0, "catapult", 4,3);
    before.currentPlayer = 1;
    updateVisibility(before);
    const move = { type: "MOVE", unitId: rider.id, to: 66 } as const;
    expect(actionCue(move, before)).toBe("ride");
    before.tiles[8].terrain = "shallow";
    expect(actionCue({ ...move, to: 8 }, before)).toBe("sail");
    expect(actionCue({ type: "ATTACK", unitId: gun.id, targetId: rider.id }, before)).toBe("cannon");
    const result = applyAction(before, move);
    expect(result.ok).toBe(true);
    const after = result.state;
    const moves = observeMoves(before, after, move);
    rememberActionPlayback(before, after, [], moves, true);
    const plan = planStructurePlayback(before, after);
    expect(observedCue({ id: 2, focusTile: 66, previousGame: before, ...plan }, after)).toBe("ride");
    expect(observedCue({ id: 2, focusTile: null, ...plan }, after)).toBeNull();
  });

  it("已离场国家不再显示原使馆的外交收入", () => {
    const game = battlefield();
    game.players[1].embassies = [0];
    expect(getIncomeBreakdown(game, 1).diplomacy).toBe(2);
    game.players[1].eliminated = true;
    expect(getIncomeBreakdown(game, 1)).toMatchObject({ diplomacy: 0, total: 0 });
    expect(getIncomeBreakdown(game, 0).diplomacy).toBe(0);
  });
});

it("晋升事件只记当时坐标，后续移动不拖走历史标记，行动快照相互独立", () => {
  const initial = battlefield();
  const unit = addUnit(initial, 0, "warrior", 4,4);
  unit.kills = 3;
  const first = applyAction(initial, { type: "PROMOTE", unitId: unit.id });
  expect(first.ok).toBe(true);
  const second = applyAction(first.state, { type: "MOVE", unitId: unit.id, to: 4 * 12 + 5 });
  expect(second.ok).toBe(true);
  expect(second.state.events.find(e => e.type === "promotion")?.at).toEqual({ x: 4, y: 4 });
  expect(second.state.units[0].x).toBe(5);
  expect(first.state.units[0].x).toBe(4);
  expect(initial.units[0].veteran).toBe(false);
  second.state.cities[0].territory.length = 0;
  second.state.events[0].at!.x = 0;
  second.state.players[0].visible.length = 0;
  expect(first.state.cities[0].territory).toHaveLength(9);
  expect(first.state.events[0].at!.x).toBe(4);
  expect(first.state.players[0].visible.length).toBeGreaterThan(0);
});
