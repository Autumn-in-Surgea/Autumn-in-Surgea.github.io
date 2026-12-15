import { describe, expect, it } from "vitest";
import {
  applyAction, distance, getCityIncome, getIncome, getTechCost, runAiTurnDetailed, UNITS, updateVisibility,
  type GameState,
} from "../../src/game";
import { addCity, addUnit, battlefield, newGame } from "./helpers";

const end = (game: GameState) => applyAction(game, { type: "END_TURN" }).state;

function run(game: GameState, budget?: number) {
  const before = structuredClone(game);
  const result = runAiTurnDetailed(game, budget);
  expect(game).toEqual(before);
  let replay = game;
  for (const action of result.actions) {
    const next = applyAction(replay, action);
    expect(next.ok, JSON.stringify(action)).toBe(true);
    replay = next.state;
  }
  expect(replay).toEqual(result.state);
  return result;
}

describe("the only difficulty subsidy is hard capital income", () => {
  it.each([true,false])("starts equally and pays the bonus exactly once on normal income turns (quick %s)", quickMode => {
    const easy = newGame({ difficulty: "easy", quickMode });
    const normal = newGame({ difficulty: "normal", quickMode });
    const hard = newGame({ difficulty: "hard", quickMode });
    expect(hard.players).toEqual(normal.players);
    expect(easy.players).toEqual(normal.players);
    expect(hard.tiles).toEqual(normal.tiles);
    expect(hard.units).toEqual(normal.units);
    expect(getIncome(normal,1)).toBe(getIncome(easy,1));
    expect(getIncome(hard,0)).toBe(getIncome(normal,0));
    const first = end(hard);
    expect(first.players[1].resources).toBe(normal.players[1].resources);
    const after = end(end(first)), control = end(end(end(normal)));
    expect(after.players[0].resources).toBe(control.players[0].resources);
    expect(after.players[1].resources).toBe(control.players[1].resources + 1);
    expect(after.players[1].stats.resourcesEarned).toBe(control.players[1].stats.resourcesEarned + 1);
    run(after);
  });

  it("does not subsidize the human, occupied capitals, ordinary cities, sieges or infiltration", () => {
    const game = battlefield(), [human, capital] = game.cities;
    const town = addCity(game,6,6,1);
    game.options.difficulty = "hard";
    expect(getCityIncome(game,human.id)).toBe(3);
    expect(getCityIncome(game,capital.id)).toBe(4);
    expect(getCityIncome(game,town.id)).toBe(2);
    human.owner = 1;
    expect(getCityIncome(game,human.id)).toBe(2);
    human.owner = 0;
    capital.infiltratedRound = 1;
    expect(getCityIncome(game,capital.id)).toBe(0);
    capital.infiltratedRound = null;
    addUnit(game,0,"warrior",capital.x,capital.y);
    expect(getCityIncome(game,capital.id)).toBe(0);
  });
});

function tactical(difficulty: "normal" | "hard") {
  const game = battlefield();
  game.options.quickMode = true;
  game.options.difficulty = difficulty;
  game.players[0].resources = 0;
  game.players[0].technologies = ["archery","organization","climbing","riding"];
  game.players[0].unlockedMonuments = [];
  return game;
}

describe.each(["normal","hard"] as const)("%s coordinated play", difficulty => {
  it("saves across turns for a technology chain and actually orders the counter unit", () => {
    let game = tactical(difficulty);
    game.options.quickMode = false;
    game.players[0].resources = 9;
    game.players[0].technologies = ["organization","riding","hunting"];
    game.cities[0].level = 5;
    game.cities[0].incomeBonus = 1;
    addCity(game,3,6,0).level = 2;
    for (const y of [2,3,4]) {
      addUnit(game,0,"warrior",8,y);
      addUnit(game,1,"archer",9,y);
    }
    updateVisibility(game);
    const purchases = [];
    // Hold the existing front still to isolate budgeting and production.
    for (let i = 0; i < 5; i++) {
      for (const unit of game.units) unit.moved = unit.attacked = true;
      const turn = run(game);
      for (const action of turn.actions) {
        if (action.type === "RESEARCH") purchases.push(action.techId);
        if (action.type === "TRAIN") purchases.push(action.unitType);
      }
      expect(turn.state.units.some(u => u.owner === 0 && u.upkeep)).toBe(false);
      game = end(turn.state);
    }
    expect(purchases.filter(x => ["freeSpirit","chivalry","knight"].includes(x)).slice(0,3))
      .toEqual(["freeSpirit","chivalry","knight"]);
  });

  it("moves the archer into range before the melee finisher occupies a fortified city", () => {
    const game = tactical(difficulty);
    const infantry = addUnit(game,0,"warrior",5,4);
    const archer = addUnit(game,0,"archer",3,3);
    const guard = addUnit(game,1,"warrior",6,4);
    guard.hp = 9;
    addCity(game,6,4,1);
    const result = run(game);
    expect(result.actions.slice(0,3)).toMatchObject([
      { type: "MOVE", unitId: archer.id },
      { type: "ATTACK", unitId: archer.id, targetId: guard.id },
      { type: "ATTACK", unitId: infantry.id, targetId: guard.id },
    ]);
    expect(result.state.units.find(u => u.id === infantry.id)).toMatchObject({ x: 6, y: 4, hp: 10 });
    expect(result.state.units.some(u => u.id === guard.id)).toBe(false);
  });

  it("uses a dash, strike and escape to end outside the remaining threat", () => {
    const game = tactical(difficulty);
    const rider = addUnit(game,0,"rider",4,4);
    const victim = addUnit(game,1,"warrior",6,4);
    victim.hp = 2;
    const ranged = addUnit(game,1,"catapult",8,4);
    const lookout = addUnit(game, 0, "warrior", 7, 3);
    lookout.moved = lookout.attacked = true;
    updateVisibility(game);
    const result = run(game);
    expect(result.actions.slice(0,3).map(a => a.type)).toEqual(["MOVE","ATTACK","MOVE"]);
    expect(result.state.units.some(u => u.id === victim.id)).toBe(false);
    expect(distance(result.state.units.find(u => u.id === rider.id)!,ranged)).toBeGreaterThan(UNITS.catapult.range);
  });

  it("buys an intended growth technology before annexation increases its price", () => {
    const game = tactical(difficulty);
    game.players[0].technologies = [];
    game.players[0].resources = 5;
    for (const id of [12,14]) game.tiles[id].resource = "fruit";
    addCity(game,4,4);
    const unit = addUnit(game,0,"warrior",4,4);
    unit.capturedTurn = 0;
    const result = run(game);
    expect(result.actions.slice(0,2)).toEqual([
      { type: "RESEARCH", techId: "organization" }, { type: "CAPTURE", unitId: unit.id },
    ]);
    expect(getTechCost(result.state,0,"organization")).toBe(6);
    expect(run(game,1).actions[0].type).toBe("CAPTURE");
  });

  it("keeps the delivery square open unless the city can be taken first", () => {
    const game = tactical(difficulty), city = game.cities[0];
    game.options.quickMode = false;
    game.players[0].resources = 1;
    city.level = 2;
    city.training = { unitType: "rider", readyRound: game.round + 1 };
    const guard = addUnit(game,0,"defender",city.x,city.y);
    const rival = addUnit(game,1,"warrior",city.x+3,city.y);
    const next = end(run(game).state);
    expect(next.units.find(u => u.type === "rider")).toMatchObject({ x: city.x, y: city.y });
    expect(next.cities[0].training).toBeUndefined();
    rival.x = city.x + 1;
    const defended = run(game).state;
    expect(defended.units.find(u => u.id === guard.id)).toMatchObject({ x: city.x, y: city.y });
  });

  it("ignores private enemy research, unseen units, cloaks and rival exploration during attack planning", () => {
    const game = tactical(difficulty);
    addUnit(game,0,"archer",3,3);
    addUnit(game,0,"warrior",5,4);
    addUnit(game,1,"warrior",6,4);
    game.tiles[4*12+6].terrain = "forest";
    const survey = game.players[0].explored.filter(i => i < 110);
    game.players[0].visible = game.players[0].explored = survey;
    const secret = structuredClone(game);
    secret.players[1].technologies = [];
    secret.players[1].visible = secret.players[1].explored = [];
    addUnit(secret,1,"knight",10,10);
    addUnit(secret,1,"cloak",2,6).hidden = true;
    expect(run(secret).actions).toEqual(run(game).actions);
  });
});
