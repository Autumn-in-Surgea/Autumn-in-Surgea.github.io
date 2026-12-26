import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { applyAction, getActiveUpkeep, getAvailableActions, getPendingUpgradeCity, getUpgradeRewards, runAiTurnDetailed } from "../../src/game";
import type { City, Reward } from "../../src/game/types";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { SelectionControls } from "../../src/ui/SelectionControls";
import { addCity, addUnit, battlefield, newGame } from "./helpers";

function queueLevels(city: City, ...levels: number[]) {
  city.level = levels[levels.length - 1];
  city.pendingRewardLevels = levels;
  city.pendingRewards = levels.length;
}

describe("mandatory city upgrade choices", () => {
  it("carries deferred rewards through the level queue and repeats only parks and elite units", () => {
    let game = battlefield();
    const cityId = game.cities[0].id;
    queueLevels(game.cities[0], 2, 3, 4, 5, 6, 7, 8, 9, 10, 11);
    const options = () => getUpgradeRewards(game.cities[0]);
    const pick = (reward: Reward) => {
      const result = applyAction(game, { type: "CITY_REWARD", cityId, reward });
      expect(result.ok).toBe(true);
      game = result.state;
    };
    expect(options()).toEqual(["income", "explore"]);
    pick("income");
    expect(options()).toEqual(["resources", "defense", "explore"]);
    const spent = { type: "CITY_REWARD", cityId, reward: "income" } as const;
    expect(applyAction(game, spent).ok).toBe(false);
    expect(getAvailableActions(game)).not.toContainEqual(spent);
    pick("explore");
    expect(options()).toEqual(["population", "territory", "resources", "defense"]);
    pick("resources");
    for (const choice of ["park", "park", "defense"] as const) {
      expect(options()).toEqual(["park", "giant", "population", "territory", "defense"]);
      pick(choice);
    }
    pick("population");
    pick("territory");
    expect(options()).toEqual(["park", "giant"]);
    pick("giant");
    pick("giant");
    expect(game.cities[0].parks).toBe(2);
    expect(game.units.filter(u => u.type === "giant")).toHaveLength(2);
    expect(options()).toEqual([]);
  });

  it("shows earlier options alongside new ones in the city action bar", () => {
    const game = battlefield(), city = game.cities[0];
    queueLevels(city, 6);
    city.claimedRewards = ["income", "resources", "population"];
    const html = renderToStaticMarkup(createElement(SelectionControls, {
      game, city, tileId: city.y * game.options.size + city.x, hasDestinations: false,
      onCommand() {}, onSelectCity() {}, onLocate() {}, onHero() {},
    }));
    for (const name of ["探索者", "城墙", "边界扩张", "公园", "近卫装甲师"])
      expect(html).toContain(`aria-label="${name}，`);
    expect(html).toContain('aria-label="近卫装甲师，维护 3 星/回合"');
    expect(html).not.toContain('aria-label="工坊，');
    expect(html).not.toContain("可重复");
  });

  it("点开驻军所在城市时，直接提示所有招募按钮不可用的共同原因", () => {
    const game = battlefield(), city = game.cities[0];
    game.options.quickMode = false;
    game.players[0].technologies = [];
    const guard = addUnit(game, 0, "warrior", city.x, city.y);
    const render = () => renderToStaticMarkup(createElement(SelectionControls, {
      game, city, tileId: city.y * game.options.size + city.x, hasDestinations: false,
      onCommand() {}, onSelectCity() {}, onLocate() {}, onHero() {},
    }));
    expect(render()).toContain('class="hud-selection-empty">请先腾出城市中心');
    guard.x++;
    expect(render()).not.toContain("请先腾出城市中心");
    expect(render()).toContain("出场当回合免收");
  });

  it("shows the time and rate of each order and grants one free turn to deployed armor", () => {
    const game = battlefield(), city = game.cities[0];
    game.options.quickMode = false;
    const html = renderToStaticMarkup(createElement(SelectionControls, {
      game, city, tileId: city.y * game.options.size + city.x, hasDestinations: false,
      onCommand() {}, onSelectCity() {}, onLocate() {}, onHero() {},
    }));
    expect(html).toContain("国民步兵，2 星，即时出场，交付后维护费每回合 1 星");
    expect(html).toContain("工兵，3 星，即时出场，交付后维护费每回合 2 星");
    expect(html).toContain("炮兵，8 星，需 3 回合，交付后维护费每回合 2 星");
    queueLevels(city, 5);
    const deployed = applyAction(game, { type: "CITY_REWARD", cityId: city.id, reward: "giant" }).state;
    expect(getActiveUpkeep(deployed, 0)).toBe(0);
    const ended = applyAction(deployed, { type: "END_TURN" }).state;
    expect(ended.players[0].resources).toBe(game.players[0].resources);
    expect(getActiveUpkeep(applyAction(ended, { type:"END_TURN" }).state,0)).toBe(3);
  });

  it("keeps one-time choices with the city when it changes hands", () => {
    const game = battlefield(), town = addCity(game, 5, 5, 1);
    town.level = 2;
    town.incomeBonus = 1;
    town.claimedRewards = ["income"];
    const unit = addUnit(game, 0, "warrior", town.x, town.y);
    unit.capturedTurn = 0;
    const captured = applyAction(game, { type: "CAPTURE", unitId: unit.id }).state;
    const city = captured.cities.find(c => c.id === town.id)!;
    expect(city.owner).toBe(0);
    queueLevels(city, 3);
    expect(getUpgradeRewards(city)).toEqual(["resources", "defense", "explore"]);
    queueLevels(captured.cities[0], 2);
    expect(getUpgradeRewards(captured.cities[0])).toContain("income");
  });

  it("restores old fixed-pair choices only for upgrades already settled", () => {
    const game = newGame(), city = game.cities[0];
    queueLevels(city, 4);
    city.incomeBonus = 1;
    const file = JSON.parse(serializeGame(game));
    const old = file.game.cities[0];
    delete old.claimedRewards;
    const restored = deserializeGame(JSON.stringify(file)).cities[0];
    expect(restored.claimedRewards).toEqual(["income", "resources"]);
    expect(getUpgradeRewards(restored)).toEqual(["population", "territory", "defense", "explore"]);
    for (const claimed of [["income", "income"], ["resources", "defense"], ["park"], ["territory"], ["unknown"]]) {
      old.claimedRewards = claimed;
      expect(() => deserializeGame(JSON.stringify(file))).toThrow("领奖记录");
    }
  });

  it("leaves prebuilt levels unspent when importing old capital and story saves", () => {
    for (const game of [
      newGame({ startingProfiles: ["luxury", "organization"] }),
      newGame({ scenario: "story", civilization: "imperia" }),
    ]) {
      const city = game.story ? game.cities.find(c => c.name === "大台")! : game.cities[0];
      expect(city.level).toBe(game.story ? 4 : 2);
      queueLevels(city, city.level + 1);
      const file = JSON.parse(serializeGame(game));
      const raw = JSON.stringify(file, (key, value) => key === "claimedRewards" ? undefined : value);
      const restored = deserializeGame(raw).cities.find(c => c.id === city.id)!;
      expect(restored.claimedRewards).toEqual([]);
      expect(getUpgradeRewards(restored)).toEqual(expect.arrayContaining(["income", "explore"]));
    }
  });

  it("lets AI use a deferred growth reward and then choose a deferred workshop", () => {
    const game = battlefield(), city = game.cities[1];
    game.currentPlayer = 1;
    queueLevels(city, 6);
    city.population = 4;
    const run = runAiTurnDetailed(game, 1);
    expect(run.actions.filter(action => action.type === "CITY_REWARD").map(action => action.reward))
      .toEqual(["population", "income"]);
  });

  it("requires every level of every owned city and leaves other players' rewards for their turns", () => {
    const game = battlefield();
    const [capital, opponent] = game.cities;
    const town = addCity(game, 5, 5, 0);
    queueLevels(capital, 2, 3);
    queueLevels(town, 2);
    queueLevels(opponent, 2);
    const rejected = applyAction(game, { type: "END_TURN" });
    expect(rejected.ok).toBe(false);
    expect(rejected.state).toBe(game);
    expect(getAvailableActions(game)).not.toContainEqual({ type: "END_TURN" });

    let state = applyAction(game, { type: "CITY_REWARD", cityId: capital.id, reward: "income" }).state;
    expect(getPendingUpgradeCity(state)?.id).toBe(capital.id);
    state = applyAction(state, { type: "CITY_REWARD", cityId: capital.id, reward: "resources" }).state;
    expect(getPendingUpgradeCity(state)?.id).toBe(town.id);
    expect(applyAction(state, { type: "END_TURN" }).ok).toBe(false);
    state = applyAction(state, { type: "CITY_REWARD", cityId: town.id, reward: "income" }).state;
    expect(getAvailableActions(state)).toContainEqual({ type: "END_TURN" });
    const next = applyAction(state, { type: "END_TURN" });
    expect(next.ok).toBe(true);
    expect(next.state.currentPlayer).toBe(1);
    expect(getPendingUpgradeCity(next.state)?.id).toBe(opponent.id);
  });

  it("preserves a chained level-five choice across save and reload", () => {
    const game = newGame();
    const capital = game.cities.find((city) => city.owner === 0)!;
    queueLevels(capital, 4);
    capital.population = 3;
    const grown = applyAction(game, { type: "CITY_REWARD", cityId: capital.id, reward: "population" });
    expect(grown.ok).toBe(true);
    const restored = deserializeGame(serializeGame(grown.state));
    expect(getPendingUpgradeCity(restored)?.pendingRewardLevels).toEqual([5]);
    expect(getUpgradeRewards(restored.cities[0])).toContain("territory");
    expect(getUpgradeRewards(restored.cities[0])).not.toContain("population");
    expect(applyAction(restored, { type: "END_TURN" }).ok).toBe(false);
    const park = applyAction(restored, { type: "CITY_REWARD", cityId: capital.id, reward: "park" });
    expect(park.ok).toBe(true);
    expect(applyAction(park.state, { type: "END_TURN" }).ok).toBe(true);
  });

  it("requires the last score-turn reward before scoring and still allows resignation", () => {
    const game = battlefield();
    game.options.mode = "score";
    game.round = game.options.maxRounds;
    game.currentPlayer = 1;
    const city = game.cities[1];
    queueLevels(city, 5);
    expect(applyAction(game, { type: "END_TURN" }).ok).toBe(false);
    expect(applyAction(game, { type: "RESIGN" }).ok).toBe(true);
    const rewarded = applyAction(game, { type: "CITY_REWARD", cityId: city.id, reward: "park" }).state;
    const end = applyAction(rewarded, { type: "END_TURN" });
    expect(end.ok).toBe(true);
    expect(end.state.status).toBe("finished");
    expect(end.state.winner).toBe(1);
  });

  it.each(["easy", "normal"] as const)("%s AI resolves an upgrade earned on its last budgeted command", (difficulty) => {
    const game = battlefield();
    game.currentPlayer = 1;
    game.options.difficulty = difficulty;
    const player = game.players[1], capital = game.cities[1];
    player.technologies = ["organization"];
    player.resources = 4; // Covers the harvest and both troops' maintenance reserve.
    player.unlockedMonuments = [];
    capital.population = 1;
    const fruit = game.tiles[capital.territory.find((id) => !game.tiles[id].cityId)!];
    fruit.resource = "fruit";
    const guard = addUnit(game, 1, "warrior", capital.x, capital.y);
    guard.moved = guard.attacked = true;
    // Fill the remaining slot so the last command targets the upgrade.
    const patrol = addUnit(game, 1, "warrior", capital.x - 1, capital.y);
    patrol.moved = patrol.attacked = true;
    const result = runAiTurnDetailed(game, 1);
    expect(result.actions.map((action) => action.type)).toEqual(["HARVEST", "CITY_REWARD", "END_TURN"]);
    expect(result.diagnostics.actionCount).toBe(1);
    expect(result.diagnostics.requiredRewardCount).toBe(1);
    expect(result.state.currentPlayer).toBe(0);
    let replay = game;
    for (const action of result.actions) {
      const applied = applyAction(replay, action);
      expect(applied.ok).toBe(true);
      replay = applied.state;
    }
    expect(replay).toEqual(result.state);
  });
});
