import { describe, expect, it } from "vitest";
import {
  applyAction, cityRates, CITY_RATES, getCityBaseIncome, getCityIncome, getCityStats,
  getIncome, getIncomeBreakdown, TECHNOLOGIES, type City, type GameState,
} from "../../src/game";
import { roadCuts } from "../../src/game/story/roadCuts";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { addUnit, newGame } from "./helpers";

function start() {
  return newGame({ scenario: "story", civilization: "imperia", quickMode: true });
}
const city = (s: GameState, name: string) => s.cities.find(c => c.name === name)!;
const stats = (s: GameState, name: string) => getCityStats(s, city(s, name));
const totalPopulation = (c: City) => c.population + c.level * (c.level + 1) / 2 - 1;

describe("人口、税收、控制与交通", () => {
  it("五国所有城市的收支逐城相抵，账本与国家收入一致", () => {
    const s = start();
    const cuts = roadCuts(s);
    expect(s.cities).toHaveLength(45);
    expect(s.cities.every(c => c.owner !== null && c.level >= 2)).toBe(true);
    for (const p of s.players) {
      const cities = s.cities.filter(c => c.owner === p.id);
      let income = 0;
      for (const c of cities) {
        const info = getCityStats(s, c, cuts);
        expect(info.value).toBeLessThan(100);
        expect(info.needed).toBe(c.level + 1);
        expect(info.base).toBe(getCityBaseIncome(s, c.id));
        expect(info.retained + info.tax + info.lost).toBe(info.base);
        expect(info.retained).toBe(getCityIncome(s, c.id));
        income += info.retained;
      }
      const budget = getIncomeBreakdown(s, p.id);
      expect(budget.cities).toBe(income);
      expect(budget.total).toBe(getIncome(s, p.id));
      expect(budget.total).toBe(income + budget.diplomacy + budget.campaign + budget.heroes + budget.diverted);
    }
    expect(getIncomeBreakdown(s, 0).cities).toBe(12);
  });

  it.each(["fair", "free"] as const)("%s 保留原版城税和人口进度", scenario => {
    const s = newGame({ scenario });
    const c = s.cities.find(t => t.capitalOf === 0)!;
    c.level = 3;
    c.incomeBonus = 1;
    c.population = -1;
    expect(getCityStats(s, c)).toMatchObject({
      level: 3, population: -1, needed: 4, capacity: 4, value: 100, base: 4, retained: 4, lost: 0, tax: 0,
    });
    expect(getCityIncome(s, c.id)).toBe(4);
  });

  it("研究按所属国调整现有连接、控制和税基，读档与后续行动不重复发人口", () => {
    const s = start();
    s.players[0].resources = 100;
    const tech = TECHNOLOGIES.find(t => t.id === "hunting")!;
    const original = tech.cityEffects;
    const learned = s.players[0].technologies;
    expect(learned).not.toContain(tech.id);
    const links = s.cities.filter(c => c.owner === 0 && c.connected);
    expect(links).toHaveLength(2);
    try {
      tech.cityEffects = { control: 10, unconnected: 5, recovery: 2, combinedRecovery: 3,
        connectionPopulation: 1, taxPerLevel: 1, seaRange: 1 };
      expect(cityRates(s.players[0])).toEqual(CITY_RATES);
      const result = applyAction(s, { type: "RESEARCH", techId: tech.id });
      expect(result.ok, result.error).toBe(true);
      const next = deserializeGame(serializeGame(result.state));
      expect(cityRates(next.players[0])).toMatchObject({ control: 90, unconnected: 75, recovery: 12,
        combinedRecovery: 18, connectionPopulation: 2, taxPerLevel: 2, seaRange: 6 });
      expect(cityRates({ technologies: [] })).toEqual(CITY_RATES);
      expect(stats(next, "扬浦")).toMatchObject({ limit: 90, value: 80, delta: 10 });
      expect(stats(next, "孤泉")).toMatchObject({ limit: 75, value: 20, base: 4 });
      const road = applyAction(next, { type: "ROAD", tileId: 28 * next.options.size + 17 });
      expect(road.ok, road.error).toBe(true);
      for (const c of s.cities.filter(t => t.owner === 0)) {
        const pop = totalPopulation(c) + (c.capitalOf === 0 ? links.length : Number(c.connected));
        expect(totalPopulation(city(next, c.name))).toBe(pop);
        expect(totalPopulation(city(road.state, c.name))).toBe(pop);
      }
      const town = city(next, "扬浦");
      town.control!.value = 45;
      expect(stats(next, "扬浦").delta).toBe(12);
      addUnit(next, 0, "warrior", town.x, town.y);
      expect(stats(next, "扬浦").delta).toBe(18);
    } finally {
      if (original) tech.cityEffects = original;
      else delete tech.cityEffects;
    }
  });
});
