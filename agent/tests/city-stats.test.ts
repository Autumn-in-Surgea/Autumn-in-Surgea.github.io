import { describe, expect, it } from "vitest";
import {
  applyAction, cityRates, CITY_RATES, getCityIncome, getCityStats, getIncome, getIncomeBreakdown,
  getTechCost, TECHNOLOGIES, validateAction, type GameState,
} from "../../src/game";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { addUnit, battlefield, newGame } from "./helpers";

const start = () => newGame({ scenario: "story", civilization: "imperia", quickMode: true });
const town = (s: GameState, name: string) => s.cities.find(c => c.name === name)!;

describe("城市发展度、人口上限、税收", () => {
  it.each(["fair", "free", "story"] as const)("%s 人口上限与基础税收均等于发展度槽数，进度独立累计", scenario => {
    const s = newGame({ scenario, civilization: "imperia" });
    const c = s.cities.find(t => t.capitalOf === 0)!;
    c.capitalOf = null;
    c.incomeBonus = 0;
    for (const level of [1, 2, 3, 4, 5, 6, 8]) {
      c.level = level;
      const slots = level + 1;
      for (const population of [-1, 0, level]) {
        c.population = population;
        expect(getCityStats(s, c)).toMatchObject({ level, population, needed: slots, capacity: slots, retained: slots });
        expect(getCityIncome(s, c.id)).toBe(slots);
      }
    }
    c.incomeBonus = 1;
    c.capitalOf = 0;
    expect(getCityIncome(s, c.id)).toBe(11);
  });

  it("一级城两支军队才满员，升至二级后增加一个名额和一星", () => {
    const s = battlefield(), city = s.cities[0];
    city.population = 1;
    addUnit(s, 0, "warrior", 3, 3);
    const train = { type: "TRAIN", cityId: city.id, unitType: "warrior" } as const;
    expect(validateAction(s, train)).toBeNull();
    addUnit(s, 0, "warrior", 4, 3);
    expect(validateAction(s, train)).toContain("人口");
    expect(getCityStats(s, city)).toMatchObject({ population: 1, needed: 2, capacity: 2, units: 2, retained: 3 });
    const tile = s.tiles[city.territory.find(id => !s.tiles[id].cityId)!];
    tile.resource = "fruit";
    const harvest = applyAction(s, { type: "HARVEST", tileId: tile.id });
    expect(harvest.ok, harvest.error).toBe(true);
    const next = harvest.state;
    expect(getCityStats(next, next.cities[0])).toMatchObject({
      level: 2, population: 0, needed: 3, capacity: 3, units: 2, retained: 4,
    });
    expect(validateAction(next, train)).toBeNull();
  });

  it("五国共 45 城，所有城市都计研究费用，城市税收合计与国家账本一致", () => {
    const s = start();
    expect(s.cities).toHaveLength(45);
    for (const p of s.players) {
      const cities = s.cities.filter(c => c.owner === p.id);
      const budget = getIncomeBreakdown(s, p.id);
      for (const c of cities) {
        expect(c).not.toHaveProperty("control");
        expect(c.level).toBeGreaterThanOrEqual(2);
        expect(getCityIncome(s, c.id)).toBe(c.level + 1 + Number(c.capitalOf === p.id));
      }
      expect(budget.cities).toBe(cities.reduce((sum, c) => sum + getCityStats(s, c).retained, 0));
      expect(budget.total).toBe(getIncome(s, p.id));
      expect(budget.total).toBe(budget.cities + budget.diplomacy + budget.campaign + budget.heroes + budget.logging);
    }
    expect(getIncomeBreakdown(s, 0).cities).toBe(74);
    const before = getTechCost(s, 0, "hunting");
    town(s, "孤泉").owner = 1;
    expect(getTechCost(s, 0, "hunting")).toBe(before - 1);
  });

  it("未来科技可为现有通路增加定额发展度，升级、读档和后续行动各自只结算一次", () => {
    const s = start();
    s.players[0].resources = 100;
    const tech = TECHNOLOGIES.find(t => t.id === "hunting")!;
    const original = tech.cityEffects;
    expect(s.players[0].technologies).not.toContain(tech.id);
    try {
      tech.cityEffects = { connectionDevelopment: 1, seaRange: 1 };
      expect(cityRates(s.players[0])).toEqual(CITY_RATES);
      const result = applyAction(s, { type: "RESEARCH", techId: tech.id });
      expect(result.ok, result.error).toBe(true);
      const next = deserializeGame(serializeGame(result.state));
      expect(cityRates(next.players[0])).toEqual({ connectionDevelopment: 2, seaRange: 6 });
      expect(cityRates({ technologies: [] })).toEqual(CITY_RATES);
      const road = applyAction(next, { type: "ROAD", tileId: 28 * s.options.size + 17 });
      expect(road.ok, road.error).toBe(true);
      for (const game of [next, road.state]) {
        expect(town(game, "中京")).toMatchObject({ level: 4, population: 0, pendingRewardLevels: [4] });
        expect(town(game, "扬浦")).toMatchObject({ level: 2, population: 2 });
        expect(town(game, "柳梁")).toMatchObject({ level: 2, population: 2 });
        expect(town(game, "孤泉").population).toBe(0);
      }
    } finally {
      if (original) tech.cityEffects = original;
      else delete tech.cityEffects;
    }
  });
});
