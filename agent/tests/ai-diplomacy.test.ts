import { describe, expect, it } from "vitest";
import { applyAction, assessRelations, chooseAiAction, runAiTurnDetailed, updateVisibility } from "../../src/game";
import type { GameState } from "../../src/game";
import { embassyPartners, proposePeace, reconsiderPeace, respondToPeace } from "../../src/game/ai/diplomacy";
import { observe } from "../../src/game/ai/knowledge";
import { initializeContacts, recordHostility, remember } from "../../src/game/rules/relations";
import { addUnit, battlefield, newGame } from "./helpers";

function threePowers() {
  const s = newGame({aiCount: 2, mapType:"dryland", size:24});
  s.round = 8;
  s.currentPlayer = 1;
  for (const p of s.players) {
    p.metPlayers = s.players.filter(q => q !== p).map(q => q.id);
    p.resources = 16;
    p.technologies = ["organization", "strategy", "diplomacy"];
  }
  initializeContacts(s);
  return s;
}

function negotiate(s: GameState) {
  const original = structuredClone(s);
  const result = runAiTurnDetailed(s);
  expect(s).toEqual(original);
  let replay = s;
  for (const action of result.actions) {
    const step = applyAction(replay, action);
    expect(step.error, JSON.stringify(action)).toBeUndefined();
    replay = step.state;
  }
  expect(replay).toEqual(result.state);
  return result;
}

describe("diplomatic planning", () => {
  it.each(["easy","normal","hard"] as const)("%s negotiates and funds an embassy with a preferred neighbour", difficulty => {
    const s = threePowers();
    s.options.difficulty = difficulty;
    remember(s,1,0).value = 72;
    remember(s,1,2).value = 24;
    const result = negotiate(s);
    expect(result.actions).toContainEqual({type:"PEACE",targetPlayer:0});
    expect(result.actions).toContainEqual({type:"EMBASSY",targetPlayer:0});
    expect(result.state.players[0].peaceOffers).toEqual([1]);
    expect(result.state.players[1].peaceWith).toEqual([]);
    expect(result.state.players[1].embassies).toEqual([0]);
    expect(result.diagnostics.phases.diplomacy).toBe(2);
    expect(result.state.players[1].resources).toBeGreaterThanOrEqual(0);
    expect(chooseAiAction({...result.state,currentPlayer:1}).type).not.toBe("PEACE");
  });
  it("can negotiate with another AI because of a shared rival even without high initial trust", () => {
    const s = threePowers();
    expect(proposePeace(observe(s))).toBeUndefined();
    recordHostility(s,0,1);
    recordHostility(s,0,2);
    expect(embassyPartners(observe(s)).map(p=>p.id)).toEqual([2]);
    expect(chooseAiAction(s)).toEqual({type:"PEACE",targetPlayer:2});
    const sent = negotiate(s);
    expect(sent.state.players[2].peaceOffers).toEqual([1]);
    const answer = negotiate(sent.state);
    expect(answer.actions[0]).toEqual({type:"PEACE",targetPlayer:1});
    expect(answer.state.players[1].peaceWith).toEqual([2]);
    expect(answer.state.players[2].peaceWith).toEqual([1]);
  });
  it("ranks simultaneous letters, signs the stronger proposal and replies to the others without technology", () => {
    const s = threePowers();
    s.players[1].technologies = [];
    s.players[1].peaceOffers = [0,2];
    remember(s,1,0).value = 49;
    remember(s,1,2).value = 81;
    const result = negotiate(s);
    expect(result.actions.slice(0,2)).toEqual([
      {type:"PEACE",targetPlayer:2}, {type:"DECLINE_PEACE",targetPlayer:0},
    ]);
    expect(result.state.players[1].peaceOffers).toEqual([]);
    expect(result.state.players[1].peaceWith).toEqual([2]);
  });
  it("refuses recent attackers even after earlier good relations, and waits before proposing again", () => {
    const s = threePowers();
    remember(s,1,0).value = 99;
    recordHostility(s,0,1);
    s.players[1].peaceOffers = [0];
    expect(respondToPeace(observe(s))).toEqual({type:"DECLINE_PEACE",targetPlayer:0});
    s.players[1].peaceOffers = [];
    const date = s.round;
    remember(s,0,1).declinedOn = date;
    remember(s,1,0).offeredOn = date;
    s.round = date + 5;
    expect(proposePeace(observe(s))).toBeUndefined();
    s.round = date + 8;
    expect(proposePeace(observe(s))).toEqual({type:"PEACE",targetPlayer:0});
  });
  it("respects pending proposals even with an easy kill in reach", () => {
    const s = battlefield();
    s.options.mode = "score";
    s.players[1].peaceOffers = [0];
    remember(s,0,1).offeredOn = s.round;
    const defender = addUnit(s,1,"warrior",6,6);
    defender.hp = 1;
    addUnit(s,0,"archer",5,6);
    addUnit(s,0,"warrior",6,5);
    updateVisibility(s);
    const result = negotiate(s);
    expect(result.actions.some(a=>a.type==="ATTACK")).toBe(false);
    expect(result.state.players[1].peaceOffers).toEqual([0]);
    expect(result.state.units.find(u=>u.id===defender.id)).toBeDefined();
  });
  it("will still rescue its own city after the recipient moves in during negotiations", () => {
    const s = battlefield();
    s.round = 4;
    s.players[1].peaceOffers = [0];
    remember(s,0,1).offeredOn = 3;
    const intruder = addUnit(s,1,"warrior",1,1);
    intruder.hp = 1;
    addUnit(s,0,"warrior",1,2);
    updateVisibility(s);
    const result = negotiate(s);
    expect(result.actions.some(a=>a.type==="ATTACK" && a.targetId===intruder.id)).toBe(true);
    expect(result.state.players[1].peaceOffers).toEqual([]);
  });
  it("avoids breaking off talks through splash damage on a visible partner", () => {
    const s = threePowers();
    s.units = [];
    for (const t of s.tiles) if (!t.cityId) t.terrain = "plain";
    const ship = addUnit(s,1,"bomber",10,10);
    s.tiles[10*24+10].terrain = "shallow";
    const enemy = addUnit(s,2,"warrior",11,10);
    enemy.hp = 2;
    const partner = addUnit(s,0,"warrior",11,11);
    // A bomber cannot go ashore. A spent spotter still sees both land units.
    const spotter = addUnit(s,1,"warrior",12,10);
    spotter.moved = spotter.attacked = true;
    updateVisibility(s);
    s.players[0].peaceOffers = [1];
    remember(s,1,0).offeredOn = s.round;
    const attack = {type:"ATTACK", unitId:ship.id, targetId:enemy.id} as const;
    const rushed = applyAction(s, attack).state;
    expect(rushed.units.find(u=>u.id===partner.id)?.hp).toBeLessThan(partner.hp);
    const result = negotiate(s);
    expect(result.actions).not.toContainEqual(attack);
    expect(result.state.players[0].peaceOffers).toEqual([1]);
  });
  it("can realign after a partner takes an ally's town, but will not sacrifice troops to do it", () => {
    const s = threePowers();
    s.options.mode = "score";
    s.players[0].peaceWith = [1];
    s.players[1].peaceWith = [0,2];
    s.players[2].peaceWith = [1];
    for (const id of [0,2]) remember(s,1,id).signedOn = 1;
    remember(s,1,0).value = 46;
    expect(reconsiderPeace(observe(s))).toBeUndefined();
    recordHostility(s,0,2,true);
    expect(assessRelations(s,1).get(0)?.factors[0].label).toBe("夺取盟城");
    expect(reconsiderPeace(observe(s))).toEqual({type:"BREAK_PEACE",targetPlayer:0});
    const ally = s.cities.find(c=>c.owner===0)!;
    const ground = s.tiles[ally.territory.find(id=>!s.tiles[id].cityId)!];
    addUnit(s,1,"warrior",ground.x,ground.y);
    expect(reconsiderPeace(observe(s))).toBeUndefined();
  });
  it("remembers the annexation of a partner, even though it no longer has a seat", () => {
    const s = threePowers();
    s.players[1].peaceWith = [2];
    s.players[2].peaceWith = [1];
    remember(s,1,0).value = 73;
    recordHostility(s,0,2,true);
    s.players[2].eliminated = true;
    s.players[1].peaceOffers = [0];
    s.options.mode = "score";
    expect(assessRelations(s,1).get(0)?.factors[0].label).toBe("吞并盟国");
    expect(respondToPeace(observe(s))?.type).toBe("DECLINE_PEACE");
    s.round += 4;
    expect(assessRelations(s,1).get(0)?.factors.map(f=>f.label)).not.toContain("吞并盟国");
  });
  it("withdraws from the last partner before ending a conquest truce", () => {
    const s = battlefield();
    s.players[0].peaceWith = [1];
    s.players[1].peaceWith = [0];
    initializeContacts(s);
    s.round = 7;
    const u = addUnit(s,0,"warrior",9,9);
    const result = negotiate(s);
    expect(result.actions[0]).toMatchObject({type:"MOVE",unitId:u.id});
    expect(result.actions[1]).toEqual({type:"BREAK_PEACE",targetPlayer:1});
    expect(result.state.units.some(piece=>piece.id===u.id)).toBe(true);
  });
  it("waits another turn for a column too far from the border to leave immediately", () => {
    const s = battlefield();
    s.players[0].peaceWith = [1];
    s.players[1].peaceWith = [0];
    initializeContacts(s);
    s.round = 7;
    for (const tile of s.tiles) if (tile.x>=8 && tile.y>=8) tile.owner = 1;
    const u = addUnit(s,0,"warrior",9,9);
    const retreat = negotiate(s);
    expect(retreat.actions[0]).toMatchObject({type:"MOVE",unitId:u.id});
    expect(retreat.state.players[0].peaceWith).toEqual([1]);
    const next = applyAction(retreat.state,{type:"END_TURN"}).state;
    const result = negotiate(next);
    expect(result.actions).toContainEqual({type:"BREAK_PEACE",targetPlayer:1});
    expect(result.state.units.some(piece=>piece.id===u.id)).toBe(true);
  });
  it("will not negotiate away a settlement it is about to take", () => {
    const s = threePowers();
    const city = s.cities.find(c=>c.owner===0)!;
    s.units = s.units.filter(u=>u.owner!==0);
    addUnit(s,1,"warrior",city.x,city.y).capturedTurn = s.round-1;
    updateVisibility(s);
    remember(s,1,0).value = 95;
    expect(proposePeace(observe(s))).toBeUndefined();
    expect(embassyPartners(observe(s)).some(p=>p.id===0)).toBe(false);
    s.players[1].peaceOffers = [0];
    const result = negotiate(s);
    expect(result.actions[0]).toEqual({type:"DECLINE_PEACE", targetPlayer:0});
    expect(result.state.cities.find(c=>c.id===city.id)?.owner).toBe(1);
  });
  it("uses a single respite in a conquest duel and avoids a cycle of broken treaties", () => {
    const s = battlefield();
    s.players[0].peaceWith = [1];
    s.players[1].peaceWith = [0];
    initializeContacts(s);
    s.round += 4;
    expect(reconsiderPeace(observe(s))).toBeUndefined();
    s.round++;
    const result = negotiate(s);
    expect(result.actions[0]).toEqual({type:"BREAK_PEACE",targetPlayer:1});
    expect(result.actions.some(a=>a.type==="PEACE")).toBe(false);
    const after = result.state;
    after.round += 12;
    after.players[1].peaceOffers = [0];
    remember(after,1,0).value = 100;
    expect(respondToPeace(observe(after))?.type).toBe("DECLINE_PEACE");
    s.options.mode="score";
    expect(reconsiderPeace(observe(s))).toBeUndefined();
  });
  it("keeps the counterpart's hidden troops and treasury out of its decision", () => {
    const s = threePowers();
    remember(s,1,0).value = 68;
    const original = chooseAiAction(s);
    const c = s.cities.find(c=>c.owner===0)!;
    addUnit(s,0,"giant",c.x+1,c.y);
    s.players[0].resources = 12000;
    s.players[0].technologies = [];
    s.players[0].score += 15000;
    expect(chooseAiAction(s)).toEqual(original);
  });
});
