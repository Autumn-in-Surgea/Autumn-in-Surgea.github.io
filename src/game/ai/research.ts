import { isProcessor, populationNeeded, processorDevelopment } from "../rules/cityEconomy";
import { ACTIVE_TECH_BY_ID, ACTIVE_TECHNOLOGIES, BUILDINGS, LOGGING_YIELDS, PROCESSOR_SOURCES, UNITS } from "../data/config";
import { neighbors } from "../map/generate";
import {
  blocksDevelopment, bridgeConstructionAxis, getBuildingCost, getEmbassyCost, getNavalUpgradeOrderCost, getTechCost, getTrainingCost,
  getUnitTrainingRounds, getUnitUpkeep, getVisibleResource, isResearchConnected,
} from "../rules/engine";
import type { City, GameState, Player, Tile } from "../types";
import { observableTownIncome, type Knowledge, type ThreatMap } from "./knowledge";
import { recruitmentOpen } from "./development";
import { priceSequence } from "./tidePlanning";

interface Project {
  tech: string;
  cost: number;
  population: number;
}

interface Site {
  city: City;
  projects: Project[];
}

interface ResearchBudget {
  available: number;
  netIncome: number;
  fundsByTurn: number[];
  horizon: number;
  coastal: boolean;
  armyShortage: boolean;
  embassyIncome: number;
  reserve: number;
}

const harvestTech = { fruit: "organization", animal: "hunting", fish: "fishing" } as const;
const economicBuildings = ["farm", "mine", "granary", "factory", "bridge"] as const;

export function loggingProfit(turns: number, cost = BUILDINGS.lumberHut.cost) {
  return LOGGING_YIELDS.slice(0, Math.max(0, turns)).reduce<number>((total, income) => total + income, 0)
    - cost;
}

/** Existing camps only pay their remaining instalments. Index 0 is today's balance. */
export function forecastFunds(tiles: readonly Tile[], available: number, netIncome: number, horizon: number) {
  const funds = Array.from({ length: horizon + 1 }, () => netIncome);
  funds[0] = available;
  for (const tile of tiles) {
    if (tile.building !== "lumberHut") continue;
    const paid = tile.loggingTurns ?? 0;
    for (let i = 0; paid + i < LOGGING_YIELDS.length && i < horizon; i++)
      funds[i + 1] += LOGGING_YIELDS[paid + i];
  }
  for (let i = 1; i <= horizon; i++) funds[i] += funds[i - 1];
  return funds;
}

function growthSites(s: GameState, k: Knowledge, cityByTile: ReadonlyMap<number, City>, plots: readonly Tile[]): Site[] {
  const projects = new Map(k.ownCities.map((city) => [city.id, { city, projects: [] as Project[] }]));
  const unique = new Map<string, Project>();
  for (const plot of plots) {
    const city = cityByTile.get(plot.id);
    if (!city || blocksDevelopment(s, s.players[k.player], k.occupants.get(plot.id))) continue;
    const site = projects.get(city.id)!;
    const resource = getVisibleResource(s, plot, k.player);
    const harvest = resource && resource in harvestTech ? harvestTech[resource as keyof typeof harvestTech] : null;
    if (harvest) site.projects.push({ tech: harvest, cost: 2, population: 1 });
    const adjacent = neighbors(s.tiles, s.options.size, plot)
      .filter((t) => k.known.has(t.id) && t.owner === k.player);
    for (const id of economicBuildings) {
      const b = BUILDINGS[id];
      if (!b.terrain.includes(plot.terrain) || (b.resource && b.resource !== resource)) continue;
      if (id === "bridge" && !bridgeConstructionAxis(s, plot, s.players[k.player])) continue;
      if (b.unique && city.territory.some((tileId) => s.tiles[tileId].building === id)) continue;
      const population = isProcessor(id) ? processorDevelopment(id,
        adjacent.filter(t => t.building === PROCESSOR_SOURCES[id]).length) : b.population;
      if (!population) continue;
      // This knapsack spans the entire research horizon. Use normal costs
      // here instead of granting today's first discount on every future plot.
      const project = { tech: b.tech!, cost: b.cost, population };
      const key = `${city.id}:${id}`;
      if (!b.unique) site.projects.push(project);
      else if (population > (unique.get(key)?.population ?? 0)) unique.set(key, project);
    }
  }
  for (const [key, project] of unique) projects.get(key.slice(0, key.lastIndexOf(":")))!.projects.push(project);
  return [...projects.values()].filter((site) => site.projects.length);
}

/** Minimum cost to finish the next upgrade. Land improvements affect at most
 * one local city by this estimate. Cap the forecast to a practical build budget. */
function nextUpgrade(site: Site, techs: ReadonlySet<string>, spendingLimit: number) {
  const required = populationNeeded(site.city) - site.city.population;
  const applicable = site.projects.filter((project) => techs.has(project.tech));
  const population = applicable.reduce((sum, project) => sum + project.population, 0);
  if (required <= 0 || population < required || required > spendingLimit * 2) return { cost: Infinity, progress: population };
  const costs = new Float64Array(required + 1).fill(Infinity);
  costs[0] = 0;
  for (const project of applicable) {
    for (let pop = required - 1; pop >= 0; pop--) {
      const cost = costs[pop] + project.cost, after = Math.min(required, pop + project.population);
      if (cost < costs[after] && cost <= spendingLimit) costs[after] = cost;
    }
  }
  return { cost: costs[required], progress: population };
}

/** Collect every missing parent before a joint project, counting shared
 * prerequisites once. The engine also recognizes backtracking from known leaves. */
export function researchSteps(player: Player, target: string): string[] {
  const steps = new Set<string>();
  function visit(id: string): boolean {
    if (steps.has(id) || player.technologies.includes(id)) return true;
    const tech = ACTIVE_TECH_BY_ID.get(id);
    if (!tech || (!isResearchConnected(player, tech) && !tech.prerequisites.every(visit))) return false;
    steps.add(id);
    return true;
  }
  return visit(target) ? [...steps] : [];
}

/** Share the same attainable upgrades between research, civic development
 * and recruitment. Otherwise a cheap first harvest looks unimportant until
 * the second one has already been purchased. */
export function growthForecast(
  s: GameState, k: Knowledge, cityByTile: ReadonlyMap<number, City>, plots: readonly Tile[], budget: ResearchBudget,
) {
  const known = new Set(s.players[k.player].technologies.filter(id => ACTIVE_TECH_BY_ID.has(id)));
  const spendingLimit = Math.min(64, Math.max(...budget.fundsByTurn));
  const sites = growthSites(s, k, cityByTile, plots);
  const baseline = sites.map(site => nextUpgrade(site, known, spendingLimit));
  const nextByCity = new Map(sites.map((site, i) => [site.city.id, baseline[i].cost]));
  return { known, spendingLimit, sites, baseline, nextByCity };
}

export function estimateResearch(
  s: GameState, k: Knowledge, threats: ThreatMap, cityByTile: ReadonlyMap<number, City>,
  plots: readonly Tile[], budget: ResearchBudget, baseValues: Readonly<Record<string, number>>,
  forecast: ReturnType<typeof growthForecast>,
) {
  const scores = new Map<string, number>();
  const p = s.players[k.player];
  const { known, spendingLimit, sites, baseline } = forecast;
  const costs = new Map(ACTIVE_TECHNOLOGIES.map((tech) => [tech.id, getTechCost(s, p.id, tech.id)]));
  if (known.size === ACTIVE_TECHNOLOGIES.length) return scores;
  const at = priceSequence(k.view, p.id, "research");
  const canRecruit = k.ownCities.some(city => recruitmentOpen(s, k, city));
  const needDefense = [...threats.cityPressure.values()].some((value) => value > 3);
  const nearScoreEnd = s.options.mode === "score" && s.options.maxRounds - s.round < 3;
  const unitsByType = new Map<string, number>();
  for (const unit of k.own) if (!unit.upkeep)
    unitsByType.set(unit.type, (unitsByType.get(unit.type) ?? 0) + 1);
  const net = Math.max(0, budget.netIncome);
  const turnsToFund = (cost: number) => {
    const turn = budget.fundsByTurn.findIndex(funds => funds >= cost);
    return turn < 0 ? Infinity : turn;
  };
  // Save for an actual upgrade to the army while the empire is still
  // small enough to afford the prerequisites. Otherwise a succession of
  // cheap recruits consumes the research budget as city prices climb.
  const modernize = k.own.length >= 3 && net >= 3 && canRecruit &&
    budget.armyShortage && !["chivalry","smithery","mathematics"].some(id => known.has(id));
  const heavy = k.enemies.some(e => UNITS[e.type].defense >= 3 || e.maxHp >= 30);
  const light = k.enemies.filter(e => e.hp <= 10 && UNITS[e.type].defense < 3).length;

  for (const { id: target } of ACTIVE_TECHNOLOGIES) {
    if (known.has(target)) continue;
    const steps = researchSteps(p, target);
    if (!steps.length) continue;
    const path = { steps, cost: steps.reduce((sum, id, index) => sum +
      (at(index) === k.view ? costs.get(id)! : getTechCost(at(index), p.id, id)), 0) };
    const [first] = path.steps;
    if (nearScoreEnd) {
      if (path.steps.length === 1)
        scores.set(first, 36 + ACTIVE_TECH_BY_ID.get(first)!.tier * 18);
      continue;
    }
    const researchDelay = turnsToFund(path.cost);
    if (researchDelay >= budget.horizon) continue;
    const techs = new Set([...known, ...path.steps]);
    const returns: number[] = [];
    let breakthrough = false;
    sites.forEach((site, index) => {
      if (!site.projects.some((project) => !known.has(project.tech) && techs.has(project.tech))) return;
      const next = nextUpgrade(site, techs, spendingLimit);
      const previous = baseline[index];
      const funding = turnsToFund(path.cost + next.cost);
      // Unlocking the first workshop can double disposable income.
      if (site.city.level === 1 && !Number.isFinite(previous.cost) && funding <= 3) breakthrough = true;
      if (Number.isFinite(next.cost) && next.cost < previous.cost && funding + 1 < budget.horizon) {
        // Level 2 usually grants an extra star for the Workshop. Discount it
        // when the city is threatened and estimate later levels at 1 star.
        const incomeGain = site.city.level === 1 && !threats.cityPressure.has(site.city.id) ? 2 : 1;
        const income = incomeGain * (budget.horizon - funding - 1);
        const incremental = Number.isFinite(previous.cost) ? previous.cost - next.cost : income - next.cost;
        returns.push(incremental);
      } else if (!Number.isFinite(previous.cost) && !Number.isFinite(next.cost)) {
        const progress = next.progress - previous.progress;
        if (progress > 0) returns.push(Math.min(3, progress));
      }
    });
    if (target === "forestry") {
      let camps = 0, outlay = 0;
      const buildAt = priceSequence(k.view, p.id, "build");
      for (const plot of plots) {
        if (plot.terrain !== "forest" || blocksDevelopment(s, p, k.occupants.get(plot.id))) continue;
        const cost = getBuildingCost(buildAt(camps++), p.id, "lumberHut");
        outlay += cost;
        const funding = turnsToFund(path.cost + outlay);
        const profit = loggingProfit(budget.horizon - funding, cost);
        if (profit <= 0) break;
        returns.push(profit);
        if (camps === 2) break;
      }
    }
    returns.sort((a, b) => b - a);
    // Improvements compete for the same stars. Count at most one full
    // project and discount a second one within this short timeframe.
    let returnStars = Math.max(0, returns[0] ?? 0) + Math.max(0, returns[1] ?? 0) * 0.45;
    if (target === "trade" && !known.has("trade")) {
      for (const plot of plots) {
        const city = cityByTile.get(plot.id);
        if (plot.terrain !== "plain" || !city || city.territory.some((id) => s.tiles[id].building === "town")) continue;
        const income = observableTownIncome(s, k, plot);
        const cost = getBuildingCost(k.view, p.id, "town");
        const beforePayoff = turnsToFund(path.cost + cost) + 1;
        if (income && beforePayoff < budget.horizon)
          returnStars = Math.max(returnStars, income * (budget.horizon - beforePayoff) - cost);
      }
    }
    if (target === "diplomacy" && budget.embassyIncome) {
      const cost = getEmbassyCost(s, p.id);
      const income = budget.embassyIncome;
      const beforePayoff = turnsToFund(path.cost + cost) + 1;
      if (beforePayoff < budget.horizon) returnStars = Math.max(returnStars, income * (budget.horizon - beforePayoff) - cost);
    }
    if (target === "philosophy") {
      const subsequentPurchases = Math.min(4, Math.max(0, ACTIVE_TECHNOLOGIES.length - techs.size));
      const savings = Math.floor((2 * k.ownCities.length + 4) / 3);
      const futureFunds = budget.fundsByTurn[budget.horizon] - path.cost;
      returnStars = Math.max(returnStars, Math.min(subsequentPurchases, Math.floor(futureFunds / (2 * savings + 1))) * savings);
    }
    let unitValue = 0;
    for (const def of Object.values(UNITS)) {
      if (!def.tech || !path.steps.includes(def.tech) || def.id === "raft" || def.id === "dinghy") continue;
      const navy = def.skills.includes("water");
      if ((navy && (!budget.coastal || !k.own.some((u) => u.type === "raft" && !u.navalTraining))) ||
        (!navy && (!canRecruit || !def.trainable))) continue;
      const extra = getUnitUpkeep(s, { type: def.id }) - (navy ? getUnitUpkeep(s, { type: "raft" }) : 0);
      if (s.options.quickMode === false && (extra > net || (!needDefense && extra > net - budget.reserve))) continue;
      const raft = navy && k.own.find(u => u.type === "raft" && !u.navalTraining);
      const price = raft && (def.id === "scout" || def.id === "rammer" || def.id === "bomber")
        ? getNavalUpgradeOrderCost(k.view, raft, def.id) : getTrainingCost(s, p.id, def.id);
      const beforeReady = turnsToFund(path.cost + price) + getUnitTrainingRounds(s, def.id);
      if (beforeReady >= budget.horizon) continue;
      const role = baseValues[def.tech] ?? 15;
      if (!role) continue;
      const duplicate = unitsByType.get(def.id) ?? 0;
      const demand = budget.armyShortage || needDefense ? 10 : 0;
      unitValue = Math.max(unitValue, (role + 10 + demand) / (1 + duplicate * 0.55) - beforeReady * 4);
    }
    const payoff = Math.min(22, returnStars) - path.cost;
    const incomeValue = returnStars > 0 ? 28 + payoff * 3.2 : 0;
    let utility = (baseValues[target] ?? 5) * 0.62;
    if (target === "sailing" && k.own.some((u) => u.type === "raft")) utility += 20;
    if ((target === "organization" || target === "climbing") && plots.some((plot) =>
      plot.terrain === (target === "organization" ? "plain" : "mountain")))
      utility += 5; // Prospect based on terrain, never check hidden crops or ore.
    const firstWorkshop = breakthrough ? (net <= 2 || k.own.length >= 2 ? 78 : 62) : 0;
    let score = Math.max(utility, incomeValue, unitValue, firstWorkshop) - costs.get(first)! * 0.45 -
      (path.steps.length - 1) * 5 - researchDelay * 2;
    if (modernize && (target === "chivalry" || target === "smithery" || target === "mathematics")) {
      const type = target === "chivalry" ? "knight" : target === "smithery" ? "swordsman" : "catapult";
      const upkeep = getUnitUpkeep(s, { type });
      const funding = turnsToFund(path.cost + getTrainingCost(s,p.id,type));
      const ready = funding + getUnitTrainingRounds(s,type);
      if (ready < budget.horizon && net - upkeep >= budget.reserve) {
        const fit = type === "knight" ? Math.min(15, light * 5) :
          type === "catapult" ? (heavy ? 16 : -12) : (unitsByType.get("defender") ? 1 : 7);
        score = Math.max(score, 85 + fit - funding * 4 - path.steps.length * 4);
      }
    }
    if (needDefense && turnsToFund(path.cost + 3) > 0) score -= 20;
    if (!k.own.length) score -= 22;
    // No production, units or immediate geographic benefit. Cash for next
    // turn is worth more than an irrelevant, barely affordable technology.
    if (score < 12 && budget.available - path.cost < Math.max(6, net * 2)) continue;
    scores.set(first, Math.max(scores.get(first) ?? 0, score));
  }
  return scores;
}
