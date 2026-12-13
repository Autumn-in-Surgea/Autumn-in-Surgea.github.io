import { describe, expect, it } from "vitest";
import { applyAction, isUnitVisible, tileAt, updateVisibility, type Action, type GameState } from "../../src/game";
import { affectsHomeFront, observedActionTile } from "../../src/store/actionPlayback";
import { planStructurePlayback } from "../../src/store/structurePlayback";
import {
  freshCombatEvents, freshPlaybackEvents, rememberActionPlayback, witnessedMoves,
} from "../../src/workers/combatEvents";
import { observeMoves } from "../../src/workers/visibleMove";
import { planEncounter } from "../../src/scene/combatMotion";
import { addCity, addUnit, battlefield } from "./helpers";

function play(before: GameState, action: Action, briefing = false) {
  const result = applyAction(before, action);
  expect(result.ok, result.error).toBe(true);
  const after = result.state;
  const moves = observeMoves(before, after, action);
  const combat = freshCombatEvents(before, after);
  const follow = !briefing || affectsHomeFront(before, after, action, moves);
  rememberActionPlayback(before, after, combat, moves, follow);
  const focus = follow ? observedActionTile(before, after, action, combat, moves) : null;
  return { after, follow, focus, moves: witnessedMoves(before, after) };
}

// The road at y=6 allows a six-step move. Lookouts on y=4 can see the
// road from two squares away without obstructing it or affecting its cost.
function crossing(lookouts: number[], end = 8, briefing = true) {
  const s = battlefield();
  s.currentPlayer = 1;
  for (let x = 2; x <= 8; x++) s.tiles[72 + x].road = true;
  const rider = addUnit(s, 1, "knight", 2, 6);
  for (const x of lookouts) {
    const watcher = addUnit(s, 0, "warrior", x, 4);
    tileAt(s, watcher).terrain = "mountain";
  }
  updateVisibility(s);
  const step = play(s, { type: "MOVE", unitId: rider.id, to: 72 + end }, briefing);
  expect(freshPlaybackEvents(s, step.after)).toEqual([]);
  return step;
}

describe("可见移动与简报", () => {
  it("全图已探索时仍只播放路过视野的中段，镜头从首个可见格开始", () => {
    const { after, focus, follow, moves } = crossing([5]);
    expect(after.players[0].explored).toHaveLength(after.tiles.length);
    expect(follow).toBe(true);
    expect(focus).toBe(75);
    expect(moves).toMatchObject([{ entered: true, path: [75, 76, 77, 78, 79], exited: true }]);
  });

  it("连续移动中的两个可见区间各自出入，保留单格现身和离场", () => {
    expect(crossing([1, 9]).moves).toMatchObject([
      { path: [74, 75], exited: true }, { path: [79, 80], entered: true },
    ]);
    expect(crossing([10])).toMatchObject({ focus: 80, moves: [{ path: [80], entered: true }] });
    expect(crossing([0])).toMatchObject({ focus: 74, moves: [{ path: [74], exited: true }] });
  });

  it("只经过视野一角时在同一地块上显现、消失", () => {
    const s = battlefield();
    s.currentPlayer = 1;
    const rider = addUnit(s, 1, "knight", 3, 3);
    for (let i = 3; i <= 8; i++) s.tiles[i * 13].road = true;
    const watcher = addUnit(s, 0, "warrior", 7, 3);
    tileAt(s, watcher).terrain = "mountain";
    updateVisibility(s);
    const step = play(s, { type: "MOVE", unitId: rider.id, to: 104 }, true);
    expect(step).toMatchObject({ focus: 65, follow: true, moves: [{ entered: true, path: [65], exited: true }] });
  });

  it("简报略过视野内的普通境外调动，全程未见时完整回放也保持静默", () => {
    expect(crossing([4], 5)).toMatchObject({ follow: false, focus: null, moves: [] });
    expect(crossing([4], 5, false)).toMatchObject({ focus: 74, moves: [{ path: [74, 75, 76, 77] }] });
    expect(crossing([], 8, false)).toMatchObject({ focus: null, moves: [] });
  });

  it("隐身单位在已观察地块上移动仍无路线或镜头", () => {
    const s = battlefield();
    s.currentPlayer = 1;
    const cloak = addUnit(s, 1, "cloak", 5, 5);
    cloak.hidden = true;
    addUnit(s, 0, "warrior", 5, 4);
    updateVisibility(s);
    expect(play(s, { type: "MOVE", unitId: cloak.id, to: 66 })).toMatchObject({ focus: null, moves: [] });
  });
});

describe("可见行动与跨回合事件", () => {
  it("接收来自视野外的打击时只记录目标和来袭效果，原始战报留在规则层", () => {
    const s = battlefield();
    s.currentPlayer = 1;
    const attacker = addUnit(s, 1, "archer", 4, 5);
    const target = addUnit(s, 0, "warrior", 6, 5);
    addUnit(s, 1, "warrior", 7, 5);
    updateVisibility(s);
    const { after, focus } = play(s, { type: "ATTACK", unitId: attacker.id, targetId: target.id }, true);
    expect(focus).toBe(tileAt(s, target).id);
    const [hit] = freshCombatEvents(s, after);
    expect(hit.combat).toMatchObject({ targetId: target.id, originVisible: false });
    expect(hit.from).toBeUndefined();
    expect(hit.unitId).toBeUndefined();
    expect(after.events.find(event => !!event.combat)?.from).toEqual({ x: 4, y: 5 });
  });

  it("已播放的战报和阵亡不会在回合交接时重播", () => {
    const s = battlefield();
    s.currentPlayer = 1;
    const attacker = addUnit(s, 1, "warrior", 5, 5);
    const target = addUnit(s, 0, "warrior", 6, 5);
    target.hp = 1;
    updateVisibility(s);
    const { after } = play(s, { type: "ATTACK", unitId: attacker.id, targetId: target.id });
    expect(freshCombatEvents(s, after)).toHaveLength(1);
    expect(freshPlaybackEvents(s, after).some(event => event.type === "death")).toBe(true);
    const { after: handoff } = play(after, { type: "END_TURN" }, true);
    expect(handoff.round).toBe(s.round + 1);
    expect(freshCombatEvents(s, handoff)).toEqual([]);
    expect(freshPlaybackEvents(s, handoff)).toEqual([]);
    expect(witnessedMoves(s, handoff)).toEqual([]);
  });

  it("简报略过邻国交战后，切换到另一国时保持静默", () => {
    const s = battlefield();
    s.currentPlayer = 1;
    s.players.push({ ...structuredClone(s.players[1]), id: 2, metPlayers: [0, 1] });
    for (const p of s.players.slice(0, 2)) p.metPlayers.push(2);
    addCity(s, 1, 10, 2);
    const watcher = addUnit(s, 0, "warrior", 5, 3);
    tileAt(s, watcher).terrain = "mountain";
    const attacker = addUnit(s, 1, "warrior", 5, 5);
    const target = addUnit(s, 2, "warrior", 6, 5);
    updateVisibility(s);
    const { after, follow } = play(s, { type: "ATTACK", unitId: attacker.id, targetId: target.id }, true);
    expect(after.events.some(event => !!event.combat?.targetVisible)).toBe(true);
    expect(follow).toBe(false);
    expect(freshCombatEvents(s, after)).toEqual([]);
    const { after: handoff, focus } = play(after, { type: "END_TURN" }, true);
    expect(handoff.currentPlayer).toBe(2);
    expect(focus).toBeNull();
    expect(freshCombatEvents(s, handoff)).toEqual([]);
  });

  it.each([true, false])("交付驻军时按当前视野决定镜头，城旁观察员 %s", observed => {
    const s = battlefield();
    s.currentPlayer = 1;
    s.options.quickMode = false;
    if (observed) addUnit(s, 0, "warrior", 9, 10);
    updateVisibility(s);
    let { after } = play(s, { type: "TRAIN", cityId: s.cities[1].id, unitType: "defender" });
    for (let i = 0; i < 6; i++) {
      const step = play(after, { type: "END_TURN" }, true);
      if (step.after.units.some(unit => unit.owner === 1)) {
        expect(step.focus).toBe(observed ? 130 : null);
        return;
      }
      after = step.after;
    }
    throw new Error("守军未按期交付");
  });

  it("我方已探索地区可施工，视野外的外国建筑不触发动画或镜头", () => {
    const s = battlefield();
    const own = addCity(s, 5, 5, 0);
    own.borderExpanded = true;
    const field = 5 * s.options.size + 7;
    own.territory.push(field);
    Object.assign(s.tiles[field], { resource: "crop", owner: 0 });
    updateVisibility(s);
    expect(s.players[0].visible).not.toContain(field);
    const { after } = play(s, { type: "BUILD", tileId: field, building: "farm" });
    expect(planStructurePlayback(s, after).structures.has(field)).toBe(true);
    s.currentPlayer = 1;
    s.tiles[129].resource = "crop";
    const foreign = play(s, { type: "BUILD", tileId: 129, building: "farm" });
    expect(foreign.focus).toBeNull();
    expect(planStructurePlayback(s, foreign.after).structures.size).toBe(0);
  });

  it("设馆时首都周围驻军进入视野，交战撤馆时原地隐去", () => {
    const s = battlefield();
    const envoy = addUnit(s, 1, "warrior", 9, 10);
    const attacker = addUnit(s, 1, "warrior", 5, 5);
    const target = addUnit(s, 0, "warrior", 6, 5);
    updateVisibility(s);
    expect(isUnitVisible(s, envoy, 0)).toBe(false);
    const { after: linked, focus } = play(s, { type: "EMBASSY", targetPlayer: 1 });
    expect(focus).toBe(tileAt(s, envoy).id);
    expect(planEncounter(s, linked).journeys.get(envoy.id)).toMatchObject([{ entered: true }]);
    const { after: rival } = play(linked, { type: "END_TURN" });
    const { after: war } = play(rival, { type: "ATTACK", unitId: attacker.id, targetId: target.id }, true);
    expect(war.players[0].embassies).toEqual([]);
    expect(planEncounter(rival, war).journeys.get(envoy.id)).toMatchObject([{ exited: true }]);
  });

  it("敌军占领本地城市时简报保留本城与周边单位的离场", () => {
    const s = battlefield();
    s.currentPlayer = 1;
    s.round = 2;
    addCity(s, 5, 5, 0);
    const captor = addUnit(s, 1, "warrior", 5, 5);
    captor.capturedTurn = 1;
    const sentry = addUnit(s, 1, "warrior", 6, 5);
    updateVisibility(s);
    expect(isUnitVisible(s, sentry, 0)).toBe(true);
    const { after, follow, focus } = play(s, { type: "CAPTURE", unitId: captor.id }, true);
    expect(follow).toBe(true);
    expect(focus).toBe(65);
    expect(isUnitVisible(after, sentry, 0)).toBe(false);
    expect(planEncounter(s, after).journeys.get(sentry.id)).toMatchObject([{ exited: true }]);
  });
});
