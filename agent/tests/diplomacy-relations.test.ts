import { describe, expect, it } from "vitest";
import {
  applyAction, assessRelations, canApplyAction, diplomaticStatus, getIncomeBreakdown,
  relationValue, replyTurnsLeft, updateVisibility,
} from "../../src/game";
import type { Action, GameState } from "../../src/game";
import { initializeContacts, recordHostility, remember } from "../../src/game/rules/relations";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { addCity, addUnit, battlefield, newGame } from "./helpers";

function order(s: GameState, action: Action) {
  const result = applyAction(s, action);
  expect(result.error, JSON.stringify(action)).toBeUndefined();
  expect(result.ok).toBe(true);
  return result.state;
}
const end = (s: GameState) => order(s, {type: "END_TURN"});
const reasons = (s: GameState, a: number, b: number) => assessRelations(s, a).get(b)?.factors.map(f => f.label);

describe("directed opinions", () => {
  it("moves once per round, not per action, and keeps the two perspectives separate", () => {
    let s = battlefield();
    initializeContacts(s);
    const a = addUnit(s, 0, "warrior", 6, 6), b = addUnit(s, 1, "warrior", 5, 6);
    s = order(s, {type: "ATTACK", unitId: a.id, targetId: b.id});
    expect(diplomaticStatus(s, 0, 1)).toBe("交战");
    expect(s.players[0].relations?.[1]?.attackedOn).toBe(1);
    expect(s.players[1].relations?.[0]?.attackedOn).toBeUndefined();
    expect(reasons(s, 0, 1)).not.toContain("近期来袭");
    expect(assessRelations(s, 1).get(0)).toMatchObject({value: 50, change: -4});
    const snapshot = structuredClone(s);
    assessRelations(s, 1);
    expect(s).toEqual(snapshot);
    s = end(s);
    expect(relationValue(s.players[1], 0)).toBe(50);
    s = end(s);
    expect(relationValue(s.players[1], 0)).toBe(46);
    expect(diplomaticStatus(s, 1, 0)).toBe("交战");
    s = end(end(s));
    expect(diplomaticStatus(s, 1, 0)).toBe("中立");
    expect(reasons(s, 1, 0)).toContain("近期来袭");
    s = end(end(s));
    expect(reasons(s, 1, 0)).toContain("战事缓和");
    expect(reasons(s, 1, 0)).not.toContain("相安无事");
    for (let i = 0; i < 12; i++) s = end(end(s));
    expect(reasons(s, 1, 0)).not.toContain("近期来袭");
    expect(reasons(s, 1, 0)).toContain("相安无事");
    expect(relationValue(s.players[1], 0)).toBeGreaterThan(46);
  });
  it("ranks the strongest three across signs, caps targets and eases toward them", () => {
    const s = newGame({ aiCount: 2 });
    s.players.forEach(p => { p.metPlayers = s.players.map(o => o.id).filter(id => id !== p.id); });
    initializeContacts(s);
    s.round = 9;
    const [a,b] = s.players;
    a.embassies = [1]; b.embassies = [0];
    a.peaceWith = [1]; b.peaceWith = [0];
    recordHostility(s, 0, 2);
    recordHostility(s, 2, 1);
    remember(s, 0, 1).value = 99;
    const trust = assessRelations(s,0).get(1)!;
    expect(trust).toMatchObject({value: 99, target: 100, change: 1});
    expect(trust.factors.map(f => f.label)).toEqual(["互设使馆", "共同对敌", "信守和约"]);
    b.peaceWith = a.peaceWith = [];
    remember(s, 0, 1).value = 1;
    remember(s, 1, 0).brokeOn = s.round;
    recordHostility(s, 1, 0, true);
    const distrust = assessRelations(s, 0).get(1)!;
    expect(distrust.factors.map(f => f.label)).toEqual(["背弃和约", "夺我城池", "共同对敌"]);
    expect(distrust).toMatchObject({value: 1, target: 0, change: -1});
  });
  it("responds to visible military strength but does not weigh a hidden army, wealth or private tech", () => {
    const s = battlefield();
    addUnit(s, 0, "warrior", 4, 5);
    const other = addUnit(s, 1, "giant", 5, 5);
    updateVisibility(s);
    expect(reasons(s,0,1)).toContain("军力可畏");
    expect(reasons(s,1,0)).toContain("兵力单薄");
    other.x = 7;
    updateVisibility(s);
    const before = assessRelations(s, 0);
    expect(reasons(s,0,1)).not.toContain("军力可畏");
    s.players[1].resources += 1000;
    s.players[1].technologies = [];
    s.players[1].score += 5000;
    addUnit(s, 1, "giant", 7, 6);
    expect(assessRelations(s,0)).toEqual(before);
  });
  it("recognizes a surveyed leading empire and balances against it with a neighbour", () => {
    const s = newGame({ aiCount: 2 });
    s.players[0].metPlayers = [1, 2];
    s.players[0].explored = s.tiles.map(t => t.id);
    s.cities.find(c => c.owner === 1)!.level = 9;
    expect(reasons(s, 0, 1)).toContain("势力独大");
    expect(reasons(s, 0, 2)).toContain("共防强邻");
    recordHostility(s, 1, 2);
    expect(reasons(s, 0, 2)).toContain("抗衡强邻");
    s.players[0].metPlayers = [2];
    expect(reasons(s, 0, 2)).not.toContain("抗衡强邻");
  });
  it("records the capture of a town and clears an unanswered offer and both missions", () => {
    const s = battlefield();
    s.round = 4;
    addCity(s, 6, 5, 1);
    addUnit(s, 0, "warrior", 6, 5).capturedTurn = 3;
    s.players[1].peaceOffers = [0]; s.players[1].embassies = [0]; s.players[0].embassies = [1];
    const after = order(s, {type: "CAPTURE", unitId: s.units[0].id});
    expect(reasons(after, 1, 0)).toContain("夺我城池");
    expect(reasons(after, 1, 0)).not.toContain("近期来袭");
    expect(after.players.flatMap(p => [...p.peaceOffers, ...p.embassies])).toEqual([]);
  });
});

describe("exchange of proposals", () => {
  it.each([0, 1])("allows exactly three reply turns when seat %s sends first", sender => {
    let s = battlefield();
    const receiver = 1-sender;
    s.currentPlayer = sender;
    s = order(s, {type: "PEACE", targetPlayer: receiver});
    expect(canApplyAction(s, {type: "PEACE", targetPlayer: receiver})).toBe(false);
    s = end(s);
    for (const remaining of [3, 2, 1]) {
      expect(s.currentPlayer).toBe(receiver);
      expect(replyTurnsLeft(s, sender, receiver)).toBe(remaining);
      expect(s.players[receiver].peaceOffers).toEqual([sender]);
      s = end(end(s));
    }
    expect(s.players[receiver].peaceOffers).toEqual([]);
    expect(replyTurnsLeft(s, sender, receiver)).toBe(0);
    expect(canApplyAction(s, {type: "DECLINE_PEACE", targetPlayer: sender})).toBe(false);
  });
  it("connects an uncontacted recipient, accepts without research and keeps embassy income reciprocal", () => {
    let s = battlefield();
    s.players[1].metPlayers = [];
    s.players[1].explored = [];
    s.players[1].technologies = [];
    s = order(s, {type: "PEACE", targetPlayer: 1});
    expect(s.players[1].metPlayers).toContain(0);
    expect(reasons(s, 1, 0)).toContain("主动示好");
    s = order(s, {type: "EMBASSY", targetPlayer: 1});
    expect(getIncomeBreakdown(s, 1).diplomacy).toBe(2);
    s = order(end(s), {type: "PEACE", targetPlayer: 0});
    expect(diplomaticStatus(s, 0, 1)).toBe("和平");
    expect(relationValue(s.players[0], 1)).toBe(50);
    expect(relationValue(s.players[1], 0)).toBe(50);
    expect(s.players.map(p => getIncomeBreakdown(s, p.id).diplomacy)).toEqual([4,4]);
    expect(s.players[1].peaceOffers).toEqual([]);
    s = order(end(s), {type: "BREAK_PEACE", targetPlayer: 1});
    expect(reasons(s, 1, 0)).toContain("背弃和约");
    expect(reasons(s, 0, 1)).not.toContain("背弃和约");
    expect(diplomaticStatus(s, 0, 1)).toBe("中立");
  });
  it("removes offers on a subsequent attack, refusal, or elimination", () => {
    let s = battlefield();
    const a = addUnit(s, 0, "warrior", 3, 3), b = addUnit(s, 1, "warrior", 4, 3);
    s = order(s, {type:"PEACE", targetPlayer:1});
    expect(order(s, {type:"ATTACK",unitId:a.id,targetId:b.id}).players[1].peaceOffers).toEqual([]);
    expect(order(s, {type:"RESIGN"}).players[1].peaceOffers).toEqual([]);
    const refusal = order(end(s), {type:"DECLINE_PEACE",targetPlayer:0});
    expect(refusal.players[1].peaceOffers).toEqual([]);
    expect(reasons(refusal,0,1)).toContain("拒绝议和");
    expect(refusal.players[0].peaceWith).toEqual([]);
  });
});

describe("diplomacy in v2 saves", () => {
  it("roundtrips memory, recognizes legacy one-way mail, and never grants a second contact bonus", () => {
    const s = newGame();
    s.players[0].metPlayers = [1];
    s.players[0].technologies = ["strategy"];
    const sent = order(s, {type:"PEACE", targetPlayer:1});
    expect(deserializeGame(serializeGame(sent))).toEqual(sent);
    for (const p of sent.players) delete p.relations;
    sent.players[1].metPlayers = [];
    const legacy = deserializeGame(serializeGame(sent));
    expect(legacy.players[1].metPlayers).toEqual([0]);
    expect(legacy.players[1].resources).toBe(sent.players[1].resources);
    expect(relationValue(legacy.players[1], 0)).toBe(50);
    expect(canApplyAction(end(legacy), {type:"PEACE",targetPlayer:0})).toBe(true);
  });
  it.each([{value:101},{value:-1},{value:3.1},{metRound:0},{attackedOn:2},{declinedOn:-1}])(
    "rejects an invalid diplomatic record %j", invalid => {
      const s = newGame();
      Object.assign(remember(s, 0, 1), invalid);
      expect(() => deserializeGame(serializeGame(s))).toThrow(/外交/);
    });
});
