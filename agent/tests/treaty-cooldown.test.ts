import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  applyAction, canApplyAction, getAttackTargets, getReachableTiles, isTruce, previewCombat,
  runAiTurnDetailed, type Action, type GameState,
} from "../../src/game";
import { grantsPassage, sharesVisionWith } from "../../src/game/rules/relations";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { DiplomacyRow } from "../../src/ui/DiplomacyPanel";
import { addCity, addUnit, battlefield, newGame } from "./helpers";

function order(game: GameState, action: Action) {
  const result = applyAction(game, action);
  expect(result.ok, result.error).toBe(true);
  return result.state;
}
const end = (game: GameState) => order(game, { type: "END_TURN" });

function partners(breaker: number) {
  const s = battlefield();
  s.options.quickMode = true;
  s.currentPlayer = breaker;
  s.players[0].peaceWith = [1];
  s.players[1].peaceWith = [0];
  return s;
}

describe("解约后的先手", () => {
  it.each([0, 1])("由席位 %i 解约，冷却覆盖对方的一个完整回合，读档不延长", breaker => {
    const target = 1 - breaker, s = partners(breaker);
    const first = addUnit(s, breaker, "warrior", 5, 5);
    const other = addUnit(s, target, "warrior", 6, 5);
    const atPeace = order(s, { type: "SET_VISION_SHARING", targetPlayer: target, enabled: true });
    const broken = order(atPeace, { type: "BREAK_PEACE", targetPlayer: target });
    expect(broken.players[breaker].peaceWith).toEqual([]);
    expect(grantsPassage(broken, breaker, target)).toBe(false);
    expect(sharesVisionWith(broken, breaker, target)).toBe(false);
    expect(isTruce(broken, breaker, target)).toBe(true);
    expect(getReachableTiles(broken, first.id)).toEqual([]);
    expect(canApplyAction(broken, { type: "BREAK_PEACE", targetPlayer: target })).toBe(false);
    const waiting = deserializeGame(serializeGame(end(broken)));
    expect(waiting.currentPlayer).toBe(target);
    expect(isTruce(waiting, target, breaker)).toBe(true);
    expect(getReachableTiles(waiting, other.id).length).toBeGreaterThan(0);
    expect(getAttackTargets(waiting, other.id)).toEqual([]);
    expect(previewCombat(waiting, other.id, first.id).canAttack).toBe(false);
    expect(canApplyAction(waiting, { type: "ATTACK", unitId: other.id, targetId: first.id })).toBe(false);
    const html = renderToStaticMarkup(createElement(DiplomacyRow, {
      game: waiting, other: waiting.players[1], busy: false, onCommand() {},
    }));
    expect(html).toContain("解约冷却");
    expect(html).toContain(breaker === 0 ? "我方下回合先攻" : "对方下回合先攻");
    const ready = end(waiting);
    expect(ready.currentPlayer).toBe(breaker);
    expect(isTruce(ready, breaker, target)).toBe(false);
    expect(canApplyAction(ready, { type: "ATTACK", unitId: first.id, targetId: other.id })).toBe(true);
    expect(canApplyAction(end(ready), { type: "ATTACK", unitId: other.id, targetId: first.id })).toBe(true);
  });

  it("冷却期间允许调防和征兵，阻止进城、劝降和渗透", () => {
    const s = partners(1), city = s.cities[1];
    const spy = addUnit(s, 0, "cloak", 9, 10);
    const rider = addUnit(s, 0, "rider", 9, 9);
    const medic = addUnit(s, 0, "mindBender", 7, 7);
    const soldier = addUnit(s, 1, "warrior", 8, 7);
    const waiting = end(order(s, { type: "BREAK_PEACE", targetPlayer: 0 }));
    expect(getReachableTiles(waiting, rider.id)).not.toContain(city.y * 12 + city.x);
    expect(canApplyAction(waiting, { type: "CONVERT", unitId: medic.id, targetId: soldier.id })).toBe(false);
    expect(canApplyAction(waiting, { type: "INFILTRATE", unitId: spy.id, cityId: city.id })).toBe(false);
    waiting.cities[0].level = 4;
    expect(canApplyAction(waiting, { type: "TRAIN", cityId: s.cities[0].id, unitType: "warrior" })).toBe(true);
    const next = end(end(waiting));
    expect(getReachableTiles(next, rider.id)).toContain(city.y * 12 + city.x);
    expect(canApplyAction(next, { type: "CONVERT", unitId: medic.id, targetId: soldier.id })).toBe(true);
    expect(canApplyAction(next, { type: "INFILTRATE", unitId: spy.id, cityId: city.id })).toBe(true);
  });

  it("仍可攻击第三国，炮舰溅射与无畏舰践踏不伤及冷却对象", () => {
    const s = partners(0);
    const third = newGame({ aiCount: 2 }).players[2];
    s.players.push(third);
    addCity(s, 1, 10, 2);
    const gun = addUnit(s, 1, "bomber", 4, 4);
    const ship = addUnit(s, 1, "juggernaut", 4, 6);
    for (const id of [52, 76, 77]) s.tiles[id].terrain = "shallow";
    const protectedUnit = addUnit(s, 0, "warrior", 6, 5);
    const thirdParty = addUnit(s, 2, "warrior", 5, 4);
    const waiting = end(order(s, { type: "BREAK_PEACE", targetPlayer: 1 }));
    const fired = order(waiting, { type: "ATTACK", unitId: gun.id, targetId: thirdParty.id });
    const moved = order(fired, { type: "MOVE", unitId: ship.id, to: 77 });
    expect(moved.units.find(u => u.id === protectedUnit.id)?.hp).toBe(protectedUnit.hp);
    expect(moved.units.find(u => u.id === thirdParty.id)!.hp).toBeLessThan(thirdParty.hp);
    expect(isTruce(end(moved), 0, 1)).toBe(true);
    expect(isTruce(end(end(moved)), 0, 1)).toBe(false);
  });

  it("AI 在冷却期间仍会针对即将先攻的部队布防", () => {
    const s = partners(0);
    const invader = addUnit(s, 0, "rider", 8, 10);
    const waiting = end(order(s, { type: "BREAK_PEACE", targetPlayer: 1 }));
    const result = runAiTurnDetailed(waiting);
    expect(result.actions.some(a => a.type === "ATTACK" && a.targetId === invader.id)).toBe(false);
    expect(result.state.units.some(u => u.x === 10 && u.y === 10 && u.owner === 1)).toBe(true);
    expect(isTruce(result.state, 0, 1)).toBe(false);
  });
});
