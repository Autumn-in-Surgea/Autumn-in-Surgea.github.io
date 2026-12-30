import { describe, expect, it } from "vitest";
import { applyAction, distance, runAiTurnDetailed, type GameState } from "../../src/game";
import { leaveClosedBorders, passageOrders, reconsiderPeace } from "../../src/game/ai/diplomacy";
import { observe } from "../../src/game/ai/knowledge";
import { navigationField } from "../../src/game/ai/navigation";
import { grantsPassage, remember } from "../../src/game/rules/relations";
import { addCity, addUnit, battlefield } from "./helpers";

function plan(s: GameState, budget?: number) {
  const result = runAiTurnDetailed(s, budget);
  let replay = s;
  for (const action of result.actions) {
    const step = applyAction(replay, action);
    expect(step.error, JSON.stringify(action)).toBeUndefined();
    replay = step.state;
  }
  expect(replay).toEqual(result.state);
  return result;
}

function partners() {
  const s = battlefield();
  s.options.mode = "score";
  s.currentPlayer = 1;
  s.round = 6;
  for (const id of [0,1]) {
    s.players[id].peaceWith = [1-id];
    Object.assign(remember(s,id,1-id), { value: 65, signedOn: 1 });
  }
  return s;
}

describe("AI passage decisions", () => {
  it("keeps access independent of the partner's border, then waits for a recovery before reopening", () => {
    const s = partners();
    remember(s,0,1).passageClosed = true;
    expect(passageOrders(observe(s))).toEqual([]);
    remember(s,1,0).value = 38;
    const close = { type: "SET_PASSAGE", targetPlayer: 0, enabled: false } as const;
    expect(plan(s,1).actions[0]).toEqual(close);
    const after = applyAction(s,close).state;
    expect(grantsPassage(after,1,0)).toBe(false);
    remember(after,1,0).value = 46;
    expect(passageOrders(observe(after))).toEqual([]);
    remember(after,1,0).value = 60;
    expect(plan(after,1).actions[0]).toEqual({ ...close, enabled:true });
  });

  it("closes one round before ending the final conquest truce, without breaking it early", () => {
    const s = partners();
    s.options.mode = "conquest";
    s.round = 4;
    expect(passageOrders(observe(s))).toEqual([]);
    s.round++;
    expect(reconsiderPeace(observe(s))).toBeUndefined();
    expect(passageOrders(observe(s))).toEqual([{type:"SET_PASSAGE", targetPlayer:0, enabled:false}]);
    s.round++;
    expect(reconsiderPeace(observe(s))).toEqual({type:"BREAK_PEACE", targetPlayer:0});
  });

  it("leads troops out of a closed partner's territory without cancelling peace", () => {
    const s = partners();
    remember(s,0,1).passageClosed = true;
    const column = addUnit(s,1,"warrior",2,2);
    const order = leaveClosedBorders(observe(s));
    expect(order).toMatchObject({type:"MOVE",unitId:column.id});
    const result = plan(s);
    expect(result.actions[0]).toEqual(order);
    const current = result.state.units.find(u => u.id === column.id)!;
    expect(result.state.tiles[current.y*12+current.x].owner).not.toBe(0);
    expect(result.state.players[1].peaceWith).toEqual([0]);
  });

  it("can improve its own crop field while a partner still occupies it", () => {
    const s = partners();
    s.options.quickMode = true;
    s.players[1].technologies = ["organization","farming"];
    s.players[1].resources = 5;
    addUnit(s,1,"warrior",10,10).moved = true;
    addUnit(s,1,"warrior",11,10).moved = true;
    const guest = addUnit(s,0,"warrior",9,10);
    const tileId = 10*12+9;
    s.tiles[tileId].resource = "crop";
    const result = plan(s);
    expect(result.actions).toContainEqual({type:"BUILD",building:"farm",tileId});
    expect(result.state.units.find(u => u.id === guest.id)).toMatchObject({owner:0,x:9,y:10});
  });

  it("does not plan a future crossing through a closed island strait", () => {
    const s = partners();
    for (const t of s.tiles) {
      t.terrain = "shallow";
      if (t.x === 6) t.owner = 0;
    }
    const ship = addUnit(s,1,"scout",4,4);
    s.tiles[4*12+8].ruin = true;
    const route = () => navigationField(s, observe(s), ship).has(ship.y * 12 + ship.x);
    expect(route()).toBe(true);
    remember(s,0,1).passageClosed = true;
    expect(route()).toBe(false);
    remember(s,0,1).passageClosed = false;
    expect(route()).toBe(true);
  });
});

describe("situational orders", () => {
  it("sails to a surveyed starfish, waits for a fresh action and then collects it", () => {
    const s = battlefield();
    for (const tile of s.tiles) if (!tile.cityId) tile.terrain = "deep";
    const ship = addUnit(s,0,"scout",4,4);
    const tileId = 4*12+6;
    s.tiles[tileId].resource = "starfish";
    const turn = plan(s);
    expect(turn.actions).toContainEqual({type:"MOVE", unitId:ship.id, to:tileId});
    expect(turn.state.tiles[tileId].resource).toBe("starfish");
    const next = applyAction(turn.state,{ type:"END_TURN" }).state;
    expect(plan(next).actions).toContainEqual({type:"HARVEST",tileId});
  });

  it("does not steer a ship or buy navigation based on a hidden starfish", () => {
    const s = battlefield();
    for (const tile of s.tiles) if (!tile.cityId) tile.terrain = "deep";
    addUnit(s,0,"scout",4,4);
    const unknown = 4*12+9;
    s.players[0].visible = s.players[0].explored = s.tiles.filter(t=>t.x < 7).map(t=>t.id);
    s.players[0].technologies = ["fishing","sailing"];
    const original = plan(s).actions;
    s.tiles[unknown].resource = "starfish";
    expect(plan(s).actions).toEqual(original);
  });

  it("converts unoccupied forest into a farm only with funds and actions for both orders", () => {
    const s = battlefield();
    s.options.quickMode = true;
    s.players[0].technologies = ["organization","farming","construction"];
    addUnit(s,0,"warrior",1,1).moved = true;
    addUnit(s,0,"warrior",2,1).moved = true;
    const tileId = 12;
    s.tiles[tileId].terrain = "forest";
    s.players[0].resources = 7;
    expect(plan(s).actions.some(a => a.type === "BURN_FOREST")).toBe(false);
    s.players[0].resources = 8;
    expect(plan(s,1).actions.some(a => a.type === "BURN_FOREST")).toBe(false);
    const turn = plan(s);
    expect(turn.actions.slice(0,2)).toEqual([
      {type:"BURN_FOREST", tileId}, {type:"BUILD", tileId, building:"farm"},
    ]);
    expect(turn.state.tiles[tileId].building).toBe("farm");
    expect(turn.state.cities[0].level).toBe(2);
  });

  it("dispatches a medic to a safe casualty instead of marching to a remote city", () => {
    const s = battlefield();
    const medic = addUnit(s,0,"mindBender",5,5);
    const patient = addUnit(s,0,"warrior",3,5);
    patient.moved = patient.attacked = true;
    patient.hp = 3;
    const {state} = plan(s);
    const ended = state.units.find(u => u.id === medic.id)!;
    expect(distance(patient,ended)).toBe(1);
    const next = applyAction(state, {type:"END_TURN"}).state;
    expect(plan(next).actions).toContainEqual({type:"HEAL_OTHERS",unitId:medic.id});
  });

  it("infiltrates an available city even when a neighbouring one has already been hit", () => {
    const s = battlefield();
    const spy = addUnit(s,0,"cloak",6,6);
    addCity(s,5,5,1).infiltratedRound = s.round;
    const target = addCity(s,7,7,1);
    target.level = 5;
    const turn = plan(s);
    expect(turn.actions).toContainEqual({type:"INFILTRATE",unitId:spy.id,cityId:target.id});
    expect(turn.state.units.filter(u=>u.type==="dagger")).toHaveLength(4);
  });
});
