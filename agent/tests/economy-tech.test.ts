import { describe, expect, it } from "vitest";
import {
  applyAction,
  BUILDINGS,
  getAvailableActions,
  getCityCapacity,
  getCityIncome,
  getCityUnitCount,
  getIncome,
  getScore,
  getTechCost,
  isTerritoryResourceAvailable,
  isTerritoryResourceHarvestable,
  populationNeeded,
  TECHNOLOGIES,
  UNITS,
} from "../../src/game";
import { addUnit, battlefield, newGame } from "./helpers";

// Independent reference values: https://wiki.polytopia.com/wiki/technology, /population, /market.
describe("standard economy and city reward levels", () => {
  it("starts with five stars, capital income three, and pays subsequent turn income once", () => {
    const game = newGame({ quickMode: true });
    expect(game.players[0].resources).toBe(5);
    expect(getIncome(game, 0)).toBe(3);
    const opponent = applyAction(game, { type: "END_TURN" }).state;
    const next = applyAction(opponent, { type: "END_TURN" }).state;
    expect(next.players[0].resources).toBe(8);
  });
  it("supports one unit per development slot regardless of progress", () => {
    const game = battlefield(),
      city = game.cities[0];
    expect(populationNeeded(city)).toBe(2);
    expect(getCityCapacity(city)).toBe(2);
    city.level = 4;
    city.population = 3;
    expect(populationNeeded(city)).toBe(5);
    expect(getCityCapacity(city)).toBe(5);
  });
  it("rejects unaffordable investments and over-capacity training", () => {
    const game = battlefield();
    game.players[0].resources = 0;
    game.players[0].technologies = [];
    expect(
      applyAction(game, {
        type: "TRAIN",
        cityId: game.cities[0].id,
        unitType: "warrior",
      }).ok,
    ).toBe(false);
    expect(applyAction(game, { type: "RESEARCH", techId: "hunting" }).ok).toBe(
      false,
    );
    game.players[0].resources = 100;
    addUnit(game, 0, "warrior", 3, 3);
    addUnit(game, 0, "warrior", 4, 4);
    addUnit(game, 0, "warrior", 5, 5);
    expect(
      applyAction(game, {
        type: "TRAIN",
        cityId: game.cities[0].id,
        unitType: "warrior",
      }).ok,
    ).toBe(false);
  });
  it.each([false, true])("charges two stars for basic infantry and enforces unlocks, quick=%s", quickMode => {
    const game = battlefield();
    game.options.quickMode = quickMode;
    game.players[0].technologies = [];
    expect(
      applyAction(game, {
        type: "TRAIN",
        cityId: game.cities[0].id,
        unitType: "knight",
      }).ok,
    ).toBe(false);
    const result = applyAction(game, {
      type: "TRAIN",
      cityId: game.cities[0].id,
      unitType: "warrior",
    });
    expect(result.ok).toBe(true);
    expect(result.state.players[0].resources).toBe(98);
    if (!quickMode) {
      expect(result.state.units).toHaveLength(0);
      expect(result.state.cities[0].training).toMatchObject({ unitType: "warrior", readyRound: game.round + 1 });
    }
    const ready = quickMode ? result.state :
      applyAction(applyAction(result.state, { type: "END_TURN" }).state, { type: "END_TURN" }).state;
    expect(ready.units[0]).toMatchObject({ type: "warrior", hp: 10, moved: quickMode, attacked: quickMode });
    expect(
      applyAction(result.state, {
        type: "TRAIN",
        cityId: game.cities[0].id,
        unitType: "warrior",
      }).ok,
    ).toBe(false);
  });
  it.each([
    ["fruit", "organization"],
    ["animal", "hunting"],
    ["fish", "fishing"],
  ] as const)(
    "harvests %s for two stars and one population",
    (resource, technology) => {
      const game = battlefield(),
        city = game.cities[0],
        tile = game.tiles[city.territory.find((id) => !game.tiles[id].cityId)!];
      tile.resource = resource;
      tile.terrain =
        resource === "fish"
          ? "shallow"
          : resource === "animal"
            ? "forest"
            : "plain";
      game.players[0].technologies = [];
      expect(isTerritoryResourceHarvestable(game, tile, 0)).toBe(false);
      expect(applyAction(game, { type: "HARVEST", tileId: tile.id }).ok).toBe(
        false,
      );
      game.players[0].technologies.push(technology);
      game.players[0].resources = 0;
      expect(isTerritoryResourceHarvestable(game, tile, 0)).toBe(true);
      expect(isTerritoryResourceHarvestable(game, { ...tile, owner: 1 }, 0)).toBe(false);
      expect(applyAction(game, { type: "HARVEST", tileId: tile.id }).ok).toBe(false);
      game.players[0].resources = 100;
      const result = applyAction(game, { type: "HARVEST", tileId: tile.id });
      expect(result.ok).toBe(true);
      expect(result.state.players[0].resources).toBe(98);
      expect(result.state.tiles[tile.id].resource).toBeNull();
      expect(isTerritoryResourceHarvestable(result.state, result.state.tiles[tile.id], 0)).toBe(false);
      expect(result.state.cities[0].population).toBe(1);
    },
  );
  it.each([
    ["crop", "plain", "organization", "farming", "farm"],
    ["ore", "mountain", "climbing", "mining", "mine"],
  ] as const)(
    "highlights %s when its building is unlocked regardless of stars",
    (resource, terrain, discovery, technology, building) => {
      const game = battlefield();
      const player = game.players[0];
      const tile = game.tiles[game.cities[0].territory.find((id) => !game.tiles[id].cityId)!];
      Object.assign(tile, { resource, terrain });
      const build = { type: "BUILD", tileId: tile.id, building } as const;
      player.technologies = [discovery];
      expect(isTerritoryResourceAvailable(game, tile, 0)).toBe(false);

      player.technologies.push(technology);
      player.resources = 0;
      expect(isTerritoryResourceAvailable(game, tile, 0)).toBe(true);
      expect(applyAction(game, build).ok).toBe(false);
      expect(isTerritoryResourceAvailable(game, { ...tile, owner: 1 }, 0)).toBe(false);
      expect(isTerritoryResourceAvailable(game, { ...tile, ruin: true }, 0)).toBe(false);

      player.visible = player.visible.filter((id) => id !== tile.id);
      expect(isTerritoryResourceAvailable(game, tile, 0)).toBe(true);
      player.explored = player.explored.filter((id) => id !== tile.id);
      expect(isTerritoryResourceAvailable(game, tile, 0)).toBe(false);
      player.explored.push(tile.id);
      player.visible.push(tile.id);
      addUnit(game, 1, "warrior", tile.x, tile.y);
      expect(isTerritoryResourceAvailable(game, tile, 0)).toBe(false);
      game.units = [];

      player.resources = BUILDINGS[building].cost;
      const result = applyAction(game, build);
      expect(result.ok).toBe(true);
      expect(isTerritoryResourceAvailable(result.state, result.state.tiles[tile.id], 0)).toBe(false);
    },
  );
  it("upgrades at two population and restricts rewards to the earned level", () => {
    const game = battlefield(),
      city = game.cities[0],
      tile = game.tiles[city.territory.find((id) => !game.tiles[id].cityId)!];
    tile.resource = "crop";
    const built = applyAction(game, {
      type: "BUILD",
      tileId: tile.id,
      building: "farm",
    });
    expect(built.ok).toBe(true);
    expect(built.state.cities[0]).toMatchObject({
      level: 2,
      population: 0,
      pendingRewards: 1,
      pendingRewardLevels: [2],
    });
    expect(
      applyAction(built.state, {
        type: "CITY_REWARD",
        cityId: city.id,
        reward: "giant",
      }).ok,
    ).toBe(false);
    expect(
      applyAction(built.state, {
        type: "CITY_REWARD",
        cityId: city.id,
        reward: "resources",
      }).ok,
    ).toBe(false);
    const reward = applyAction(built.state, {
      type: "CITY_REWARD",
      cityId: city.id,
      reward: "income",
    });
    expect(reward.ok).toBe(true);
    expect(getCityIncome(reward.state, city.id)).toBe(5);
  });
  it.each([
    [3, "resources"],
    [4, "population"],
    [5, "park"],
  ] as const)("implements the level %s %s reward exactly", (level, reward) => {
    const game = battlefield(),
      city = game.cities[0];
    city.level = level;
    city.pendingRewards = 1;
    city.pendingRewardLevels = [level];
    const before = getScore(game, 0),
      result = applyAction(game, {
        type: "CITY_REWARD",
        cityId: city.id,
        reward,
      });
    expect(result.ok).toBe(true);
    if (reward === "resources")
      expect(result.state.players[0].resources).toBe(105);
    if (reward === "population")
      expect(result.state.cities[0].population).toBe(3);
    if (reward === "park") expect(getScore(result.state, 0) - before).toBe(250);
  });
  it("grants a level-five giant for free and counts it against its home city's capacity", () => {
    const game = battlefield(),
      city = game.cities[0];
    city.level = 5;
    city.pendingRewards = 1;
    city.pendingRewardLevels = [5];
    const result = applyAction(game, {
      type: "CITY_REWARD",
      cityId: city.id,
      reward: "giant",
    });
    expect(result.ok).toBe(true);
    expect(
      result.state.units.some(
        (unit) => unit.type === "giant" && unit.hp === 40,
      ),
    ).toBe(true);
    expect(result.state.players[0].resources).toBe(100);
    expect(getCityUnitCount(result.state, result.state.cities[0])).toBe(1);
  });
  it("keeps level-based tax after development is lost", () => {
    const game = battlefield(),
      city = game.cities[0],
      tile = game.tiles[city.territory.find((id) => !game.tiles[id].cityId)!];
    tile.building = "farm";
    tile.resource = "crop";
    tile.buildingLevel = 1;
    city.population = 0;
    const result = applyAction(game, { type: "DESTROY", tileId: tile.id });
    expect(result.ok).toBe(true);
    expect(result.state.cities[0].population).toBe(-2);
    expect(getCityIncome(result.state, city.id)).toBe(3);
  });
});

describe("25 standard technologies with actual rule effects", () => {
  it("defines five tier-one, ten tier-two and ten tier-three technologies without custom tide effects", () => {
    expect(TECHNOLOGIES).toHaveLength(25);
    expect(
      [1, 2, 3].map(
        (tier) => TECHNOLOGIES.filter((tech) => tech.tier === tier).length,
      ),
    ).toEqual([5, 10, 10]);
    expect(TECHNOLOGIES.some((tech) => tech.id === "forecasting")).toBe(false);
  });
  it("charges tier times city count plus four and rounds philosophy discounts upward", () => {
    const game = battlefield();
    game.players[0].technologies = [];
    expect(getTechCost(game, 0, "organization")).toBe(5);
    expect(getTechCost(game, 0, "farming")).toBe(6);
    expect(getTechCost(game, 0, "construction")).toBe(7);
    game.cities[1].owner = 0;
    expect(getTechCost(game, 0, "construction")).toBe(10);
    game.players[0].technologies = ["philosophy"];
    expect(getTechCost(game, 0, "construction")).toBe(7);
  });
  it("requires tree adjacency, deducts exact prices and supports backwards research", () => {
    const game = battlefield();
    game.players[0].technologies = [];
    expect(applyAction(game, { type: "RESEARCH", techId: "mining" }).ok).toBe(
      false,
    );
    const first = applyAction(game, { type: "RESEARCH", techId: "climbing" });
    expect(first.ok).toBe(true);
    expect(first.state.players[0].resources).toBe(95);
    expect(
      applyAction(first.state, { type: "RESEARCH", techId: "climbing" }).ok,
    ).toBe(false);
    game.players[0].technologies = ["smithery"];
    expect(applyAction(game, { type: "RESEARCH", techId: "mining" }).ok).toBe(
      true,
    );
  });
  it("exposes genuine actions for every technology branch", () => {
    const game = battlefield();
    const trainable = Object.values(UNITS).filter(
      (unit) => unit.trainable && unit.tech,
    );
    expect(trainable.map((unit) => unit.tech)).toEqual(
      expect.arrayContaining([
        "riding",
        "strategy",
        "archery",
        "smithery",
        "mathematics",
        "chivalry",
        "philosophy",
        "diplomacy",
      ]),
    );
    for (const building of Object.values(BUILDINGS))
      if (building.tech)
        expect(TECHNOLOGIES.some((tech) => tech.id === building.tech)).toBe(
          true,
        );
    const legal = getAvailableActions(game);
    expect(legal.some((action) => action.type === "ROAD")).toBe(true);
    expect(
      legal.some(
        (action) => action.type === "TRAIN" && action.unitType === "catapult",
      ),
    ).toBe(true);
  });
});
