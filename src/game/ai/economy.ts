import { cityTax, isCityUnderSiege, isProcessor, populationNeeded, processorDevelopment } from "../rules/cityEconomy";
import { ACTIVE_TECHNOLOGIES, BUILDINGS, PROCESSOR_SOURCES, UNITS } from "../data/config";
import { distance, isWater, neighbors } from "../map/generate";
import {
  applyAction, blocksDevelopment, canApplyAction, getActiveUpkeep, getDeferredUpkeep, getEmbassyCost, getIncomeBreakdown, getPendingUpgradeCity, getPendingUpkeep,
  getBuildingCost, getSpendableStars, getTechCost, getTrainingCost, getTrainingRounds, getUnitUpkeep, getUpgradeRewards,
  getUpcomingIncome, getVisibleResource,
} from "../rules/engine";
import type { Action, City, GameState, Resource, UnitType } from "../types";
import { priorities } from "./trainedPriorities";
import { getArmyTarget, type AiProfile } from "./profiles";
import { expanding, incomingDamage, observableTownIncome, type Knowledge, type ThreatMap } from "./knowledge";
import { estimateResearch, forecastFunds, growthForecast, loggingProfit } from "./research";
import { embassyPartners } from "./diplomacy";
import { exposedCities } from "./defense";
import { expansionAccess, localRecruitment, recruitmentOpen, recruitmentRisk, roadLink } from "./development";
import { tideAdjustment } from "../rules/tides";
import { forecastOrder, incomeDrop, insulate, priceSequence, tideBids, usesTides } from "./tidePlanning";

const regularTraining: UnitType[] = ["warrior", "rider", "archer", "swordsman", "defender"];
const specialistTraining: UnitType[] = [...regularTraining, "catapult", "knight", "mindBender", "cloak"];

export function getMaintenanceBudget(s: GameState, k: Knowledge, urgent = false) {
  const available = getSpendableStars(k.view, k.player);
  // A new garrison owes its first upkeep next turn. When a city can fall
  // immediately, let Ida use the sealed recovery from a low-income tide.
  const upcoming = urgent && usesTides(k.view) && k.view.players[k.player].civilization === "ida"
    ? getUpcomingIncome(k.view, k.player) : undefined;
  const { total, logging } = upcoming ?? getIncomeBreakdown(k.view, k.player);
  const sustainableIncome = Math.max(0, total - logging - (upcoming?.next ? 0 : incomeDrop(k.view, k.player)));
  if (s.options.quickMode !== false) return { available, recurringRoom: Infinity, sustainableIncome };
  const active = getActiveUpkeep(k.view, k.player);
  const pending = getPendingUpkeep(k.view, k.player) + getDeferredUpkeep(k.view, k.player);
  return { available, recurringRoom: sustainableIncome - active - pending, sustainableIncome };
}

/** A queue due next turn cannot stop a landing this turn. Only interrupt
 * an existing order after checking the refund, free slot and both commands. */
export function recruitGarrison(k: Knowledge, threats: ThreatMap, city: City, commands: number): Action[] {
  const id = city.y * k.view.options.size + city.x;
  if (commands < 1 || k.occupants.has(id) || !threats.posts.has(id)) return [];
  let view = k.view;
  const orders: Action[] = [];
  if (city.training) {
    if (commands < 2 || !threats.canOccupy.has(id)) return [];
    const cancel = { type: "CANCEL_TRAINING", cityId: city.id } as const;
    const preview = applyAction(view, cancel);
    if (!preview.ok) return [];
    view = preview.state;
    orders.push(cancel);
  }
  const vacant = [...threats.canOccupy.keys()].filter(tile => !k.occupants.has(tile)).length;
  // Buy back the normal price only for a real defensive order, preserving
  // enough commands to place the actual garrisons after the switch.
  if (usesTides(view) && view.players[k.player].civilization === "determia" && threats.canOccupy.has(id) &&
    commands > orders.length + vacant && tideAdjustment(view, k.player, "train") > 0 && canApplyAction(view, insulate)) {
    const preview = applyAction(view, insulate);
    if (preview.ok) {
      orders.push(insulate);
      view = preview.state;
    }
  }
  const { available, recurringRoom } = getMaintenanceBudget(view, { ...k, view }, threats.canOccupy.has(id));
  // Spread a tight budget over simultaneous attacks before upgrading the
  // first garrison. Leave the strongest option first if only one is viable.
  const upkeep = getUnitUpkeep(view, { type: "warrior" });
  const at = priceSequence(view, k.player, "train");
  let budget = available, cover = 0;
  while (cover < vacant && upkeep * (cover + 1) <= recurringRoom) {
    const price = getTrainingCost(at(cover), k.player, "warrior");
    if (budget < price) break;
    budget -= price;
    cover++;
  }
  const needMilitia = cover > 1 && (budget + getTrainingCost(view, k.player, "warrior") < getTrainingCost(view, k.player, "defender") ||
    recurringRoom - upkeep * (cover - 1) < getUnitUpkeep(view, { type: "defender" }));
  const types: UnitType[] = threats.posts.get(id) === "border" || needMilitia
    ? ["warrior", "defender"] : ["defender", "swordsman", "warrior"];
  for (const unitType of types) {
    const order = { type: "TRAIN", cityId: city.id, unitType } as const;
    if (!getTrainingRounds(view, city, unitType) && getUnitUpkeep(view, { type: unitType }) <= recurringRoom &&
      canApplyAction(view, order)) return [...orders, order];
  }
  return [];
}

export function chooseReactivation(s: GameState, k: Knowledge, profile: AiProfile): Action | undefined {
  if (s.options.quickMode !== false || !k.own.some((unit) => unit.upkeep === "reactivation")) return;
  const available = getSpendableStars(k.view, k.player);
  let best: Action | undefined, bestScore = -Infinity;
  for (const unit of k.own) {
    if (unit.upkeep !== "reactivation") continue;
    const fee = getUnitUpkeep(s, unit);
    // Pay both the activation charge and this turn's recurring bill.
    if (available < fee * 2) continue;
    const action = { type: "REACTIVATE", unitId: unit.id } as const;
    if (!canApplyAction(k.view, action)) continue;
    if (!profile.coordinated) return action;
    const city = k.cities.find((city) => distance(unit, city) === 0);
    const nearestEnemy = k.enemies.reduce((nearest, enemy) => Math.min(nearest, distance(unit, enemy)), Infinity);
    const score = (city && city.owner !== k.player ? 30 : 0) +
      (nearestEnemy <= UNITS[unit.type].range + UNITS[unit.type].movement ? 15 : 0) +
      UNITS[unit.type].cost + unit.hp / unit.maxHp * 5 - fee * 4;
    if (score > bestScore) { best = action; bestScore = score; }
  }
  return best;
}

export function chooseCityReward(s: GameState, city: City, k: Knowledge, threats: ThreatMap, profile: AiProfile): Action {
  const choices = getUpgradeRewards(city);
  const danger = threats.cityPressure.get(city.id) ?? 0;
  const id = city.y * s.options.size + city.x;
  const threatened = threats.posts.has(id);
  if (profile.coordinated && threatened) {
    const guard = k.occupants.get(id);
    if (guard?.owner === k.player && UNITS[guard.type].skills.includes("fortify") && choices.includes("defense"))
      return { type: "CITY_REWARD", cityId: city.id, reward: "defense" };
    if (guard?.owner !== k.player && choices.includes("giant") &&
        getMaintenanceBudget(s, k).recurringRoom >= getUnitUpkeep(s, { type: "giant" }))
      return { type: "CITY_REWARD", cityId: city.id, reward: "giant" };
  }
  const lateScore = s.options.mode === "score" && s.options.maxRounds - s.round <= 12;
  // Before taking a repeatable prize, consider what this city deferred. Growth
  // that immediately earns another choice leaves that prize available too.
  if (choices.includes("population") && city.population + 3 >= populationNeeded(city))
    return { type: "CITY_REWARD", cityId: city.id, reward: "population" };
  if (lateScore && choices.includes("park"))
    return { type: "CITY_REWARD", cityId: city.id, reward: "park" };
  let reward = choices[0];
  if (choices.includes("income") && !lateScore) reward = "income";
  if (choices.includes("explore") && profile.coordinated && !danger && city.capitalOf !== k.player &&
    k.known.size < Math.min(s.tiles.length * 0.35, 144)) {
    const { recurringRoom, sustainableIncome } = getMaintenanceBudget(s, k);
    if (s.options.quickMode !== false ? sustainableIncome >= 4 : recurringRoom >= 1) reward = "explore";
  }
  if (choices.includes("territory") && profile.coordinated) {
    const edgeResources = [...k.known].filter((id) => {
      const tile = s.tiles[id];
      return tile.owner === null && distance(tile, city) === 2 && getVisibleResource(s, tile, k.player);
    });
    if (edgeResources.length >= 3) reward = "territory";
  }
  if (choices.includes("defense") && profile.coordinated && danger >= 6) reward = "defense";
  if (choices.includes("giant") && (danger || reward === "park")) {
    const fee = getUnitUpkeep(s, { type: "giant" });
    const { recurringRoom } = getMaintenanceBudget(s, k);
    if (fee === 0 || fee <= recurringRoom) reward = "giant";
  }
  return { type: "CITY_REWARD", cityId: city.id, reward };
}

/** A siege stops collection before the next payday. Protect one payroll
 * shortfall from discretionary orders, after emergency recruitment. */
function siegeReserve(k: Knowledge, threats: ThreatMap, recurringRoom: number) {
  const s = k.view;
  if (!threats.posts.size || s.options.quickMode !== false ||
    (s.options.mode === "score" && s.round >= s.options.maxRounds)) return 0;
  let exposedTax = 0;
  for (const city of k.ownCities) {
    const id = city.y * s.options.size + city.x;
    // A charge and compulsory advance can reach one square farther
    // than an ordinary march into an empty city.
    const post = threats.posts.get(id);
    if (post !== "immediate" && post !== "approach") continue;
    const guard = k.occupants.get(id);
    if (!guard && post !== "immediate") continue;
    if (guard && (guard.owner !== k.player || incomingDamage(s, k, threats, guard, id) < guard.hp)) continue;
    exposedTax += cityTax(s, city, false);
  }
  return exposedTax ? Math.max(0, exposedTax - recurringRoom) : 0;
}

export function chooseEconomic(s: GameState, k: Knowledge, threats: ThreatMap, profile: AiProfile, commands = Infinity): Action | undefined {
  const pending = getPendingUpgradeCity(s);
  if (pending) return chooseCityReward(s, pending, k, threats, profile);
  for (const city of exposedCities(k, threats)) {
    const [order] = recruitGarrison(k, threats, city, usesTides(s) && !city.training ? Math.min(2, commands) : 1);
    if (order) return order;
  }
  const reactivation = chooseReactivation(s, k, profile);
  if (reactivation) return reactivation;
  const p = s.players[k.player], competitive = profile.coordinated;
  const { available: funds, recurringRoom, sustainableIncome } = getMaintenanceBudget(s, k);
  const available = Math.max(0, funds - (competitive ? siegeReserve(k, threats, recurringRoom) : 0));
  const prediction = commands > 1 && forecastOrder(k, threats, available);
  if (prediction) return prediction;
  const bids = tideBids(k, available, commands);
  const cities = k.ownCities, units = k.own.filter((unit) => !unit.upkeep), armyTarget = getArmyTarget(s);
  // Independent units may help a local fight, but they do not occupy
  // a barracks slot, so their presence must not suppress regular orders.
  const regulars = units.filter(u => !u.independent && !UNITS[u.type].skills.includes("independent"));
  const armySize = regulars.length + cities.filter((c) => c.training).length;
  const tiles = cities.flatMap((c) => c.territory.map((id) => s.tiles[id]))
    .filter((t) => t.owner === p.id && k.known.has(t.id));
  const empty = tiles.filter((t) => k.visible.has(t.id) && !t.building && !t.cityId && !t.ruin);
  const cityByTile = new Map(cities.flatMap((c) => c.territory.map((id) => [id, c] as const)));
  const remaining = s.options.mode === "score" ? Math.max(1, s.options.maxRounds - s.round) : 20;
  const horizon = Math.min(profile.economicHorizon, remaining);
  let water = 0, mountains = 0;
  for (const id of k.known) {
    const tile = s.tiles[id];
    if (isWater(tile)) water++;
    if (tile.terrain === "mountain") mountains++;
  }
  const ports = tiles.filter((t) => t.building === "port");
  const access = competitive && (water || mountains) ? expansionAccess(s, k) : "land";
  // An inland enclave surrounded by water beyond its borders still needs
  // recruits. Do not wait indefinitely for a port without a legal shore.
  const coastal = ports.length > 0 || ((access === "sea" || water > k.known.size * 0.16) &&
    empty.some(t => t.terrain === "shallow" && !blocksDevelopment(s, p, k.occupants.get(t.id)) &&
      neighbors(s.tiles, s.options.size, t).some(n => k.known.has(n.id) && n.owner === p.id && !isWater(n))));
  const island = competitive && coastal && (access === "sea" ||
    (water > k.known.size * .42 && k.cities.length === cities.length));
  const naval = units.filter((u) => UNITS[u.type].skills.includes("water"));
  const enemyNaval = k.enemies.filter((u) => UNITS[u.type].skills.includes("water"));
  const netIncome = Number.isFinite(recurringRoom) ? recurringRoom : sustainableIncome;
  const fundsByTurn = forecastFunds(tiles, available, netIncome, horizon);
  const pressure = [...threats.cityPressure.values()].reduce((n, v) => n + v, 0);
  // Capture transfers the scout's home slot to the new village. Refill the
  // freed slot before spending the treasury on a second research branch.
  const scouting = expanding(s, k) && (access === "land" || naval.length > 0) && (!island || ports.length > 0) &&
    armySize < Math.min(armyTarget, 5, cities.length + 1);
  // Keep some recurring income for harvests and research as the army grows.
  const reserve = s.options.quickMode !== false || !armySize || remaining <= 3 ? 0 :
    scouting ? 1 : !competitive ? 0 :
    Math.max(1, Math.min(5, Math.ceil(cities.length / 2)));
  const partners = embassyPartners(k);
  const embassyIncome = partners[0]?.income ?? 0;
  const budget = { available, netIncome, fundsByTurn, horizon, coastal, reserve, armyShortage: armySize < armyTarget, embassyIncome };
  const forecast = competitive ? growthForecast(s, k, cityByTile, empty, budget) : undefined;
  let best: Action | undefined, bestScore = 0, savingForInvestment = 0;
  const secure = pressure <= 3 || (armySize >= 3 && netIncome >= 3 &&
    !cities.some(c => k.enemies.some(e => distance(c,e) <= 1)));
  const futureStars = competitive && armySize > 0 && secure && remaining > 2 ?
    Math.max(0, fundsByTurn[Math.min(3, remaining - 1)] - available) : 0;
  const fundedView = futureStars > 0 ? { ...k.view, players: k.view.players.map((player) =>
    player.id === p.id ? { ...player, resources: player.resources + futureStars } : player,
  ) } : k.view;
  const offer = (a: Action, score: number, cost = 0, investment = false) => {
    if (bids && (a.type !== "TRAIN" || !threats.cityPressure.has(a.cityId))) {
      const adjusted = bids.score(a, score, cost);
      // Easy uses smaller, one-step valuations. A transient discount
      // should not turn a low-value project into the main objective.
      score = !competitive && s.options.scenario === "fair" && score > 0
        ? Math.min(adjusted, score * 1.5) : adjusted;
    }
    if (cost > available) {
      // Pause discretionary purchases if a short wait can fund
      // a substantially better and otherwise legal research or building.
      if (investment && score >= 34 && score > savingForInvestment && cost <= available + futureStars &&
        canApplyAction(fundedView, a)) savingForInvestment = score;
      return;
    }
    if (score <= bestScore || !canApplyAction(k.view, a)) return;
    best = a; bestScore = score;
  };
  const growthValue = (c: City, pop: number, cost: number) => {
    const upgrade = c.population + pop >= populationNeeded(c);
    const target = forecast?.nextByCity.get(c.id) ?? Infinity;
    const imminent = upgrade || target <= Math.max(available, fundsByTurn[1]);
    const workshop = competitive && c.level === 1 && imminent ? (cost <= 2 ? 44 : 29) : 0;
    const progress = competitive && !upgrade ? (imminent ? 12 : -10) : 0;
    return 18 + pop / Math.max(1, cost) * 28 + workshop + progress +
      (upgrade ? 24 + (c.level === 4 ? 14 : 0) : 0) + horizon;
  };
  for (const c of cities) {
    const danger = threats.cityPressure.get(c.id) ?? 0;
    if (island && !scouting && !ports.length && !danger && armySize > 0 && !naval.length) continue;
    if ((armySize >= armyTarget && danger <= 3) || !recruitmentOpen(s, k, c)) continue;
    const tile = c.y * s.options.size + c.x;
    // An order blocked behind a pinned garrison ties up both funds and upkeep.
    if (k.occupants.has(tile) && threats.canOccupy.has(tile)) continue;
    const urgent = !k.occupants.has(tile) && threats.canOccupy.has(tile);
    const scoutPost = scouting && !danger && !k.occupants.has(tile) &&
      !k.enemies.some(e => distance(e, c) <= 4);
    const village = scoutPost && k.cities.some(v => v.owner === null && distance(v, c) <= 5 &&
      !k.occupants.has(v.y * s.options.size + v.x));
    const scoreUnit = competitive ? localRecruitment(s, k, c, units, armySize, danger, urgent) : undefined;
    for (const type of competitive ? specialistTraining : regularTraining) {
      const tech = UNITS[type].tech;
      if (tech && !p.technologies.includes(tech)) continue;
      const rounds = getTrainingRounds(s, c, type);
      if (urgent && rounds > 0) continue;
      if (s.options.mode === "score" && s.round + rounds > s.options.maxRounds) continue;
      const cost = getTrainingCost(s, p.id, type);
      const upkeep = getUnitUpkeep(s, { type });
      if (upkeep > 0 && upkeep > recurringRoom) continue;
      if (!danger && upkeep && recurringRoom - upkeep < reserve &&
        available - cost < Math.max(5, cities.length * 2)) continue;
      const simple = (armySize < 2 ? 72 : 29) + Math.min(38, danger * 3) +
        (type === "rider" && !danger ? 12 : type === "swordsman" ? 13 :
          type === "defender" ? -15 : type === "archer" ? 10 : 0);
      let score = (scoreUnit ? scoreUnit(type, rounds) : simple + (urgent ? 75 : 0))
        - recruitmentRisk(s, k, threats, tile, type, rounds);
      if (score <= 0) continue;
      if (scoutPost && type === "warrior" && rounds <= 1) {
        // A cheap unit moves next turn. Reserve enough to pay its first
        // upkeep even if the only alternative is a one-turn wait.
        score = Math.max(score, (armySize < 2 ? 119 : 83) + (village ? 18 : 0));
      }
      if (!danger && armySize > cities.length && cost > available * .7) score -= 8;
      if (competitive && remaining <= 2 && !danger) score *= .4;
      offer({ type: "TRAIN", cityId: c.id, unitType: type }, score - upkeep * 2, cost,
        competitive && (type !== "warrior" || scoutPost) && cost <= fundsByTurn[1]);
    }
  }
  let hasStarfish = false;
  for (const id of k.visible) {
    const t = s.tiles[id];
    if (getVisibleResource(s, t, p.id) !== "starfish") continue;
    hasStarfish = true;
    offer({ type: "HARVEST", tileId: id }, 110);
  }
  const timedCampaign = !!s.story && s.options.mode === "score";
  // A secure interior can mature temples while another province is at
  // war. First field at least one regular unit per city on average.
  const investInScore = timedCampaign && armySize >= cities.length && remaining <= s.options.maxRounds / 2;
  const availableBuildings = Object.values(BUILDINGS).map(b =>
    s.tides ? { ...b, cost: getBuildingCost(k.view, p.id, b.id) } : b).filter((b) =>
    (!b.tech || p.technologies.includes(b.tech)) && b.cost <= available + futureStars);
  const timberProfit = loggingProfit(horizon, getBuildingCost(k.view, p.id, "lumberHut"));
  const reclamationCost = 3 + getBuildingCost(k.view, p.id, "farm");
  const reclamation = competitive && available >= reclamationCost && remaining >= 2 &&
    p.technologies.includes("construction") && p.technologies.includes("farming");
  // Connect a worked district to its customers. Count only extra income
  // below the cap, and only neighbours the player has surveyed.
  const supplyBonus = (level: number, adjacent: typeof tiles) =>
    adjacent.filter(t => t.building === "town").reduce((bonus, t) =>
      bonus + Math.min(level, Math.max(0, 8 - observableTownIncome(s, k, t))), 0) * horizon;
  for (const t of empty) {
    const c = cityByTile.get(t.id);
    if (!c) continue;
    const localPressure = threats.cityPressure.get(c.id) ?? 0;
    const underPressure = timedCampaign ? localPressure > 3 : pressure > 10;
    const resource = getVisibleResource(s, t, p.id);
    if (resource === "fruit" || resource === "fish" || resource === "animal")
      offer({ type: "HARVEST", tileId: t.id }, growthValue(c, 1, 2), 2, competitive);
    const adjacentTiles = neighbors(s.tiles, s.options.size, t);
    const nearby = adjacentTiles.filter(v => k.known.has(v.id));
    const adjacent = nearby.filter(v => v.owner === p.id);
    // Turn empty woods into farmland only for a near upgrade or an
    // existing granary. Always harvest animals before deciding the land use.
    if (reclamation && !localPressure && t.terrain === "forest" && !resource) {
      const boost = adjacent.some(v => v.building === "granary");
      if (boost || c.population + BUILDINGS.farm.population >= populationNeeded(c))
        offer({ type: "BURN_FOREST", tileId: t.id }, growthValue(c, BUILDINGS.farm.population, reclamationCost) +
          (boost ? 12 : 0), reclamationCost);
    }
    for (const b of availableBuildings) {
      if (!b.terrain.includes(t.terrain) || (b.resource && b.resource !== resource)) continue;
      if (b.id === "lumberHut") {
        // Hunt first. Keep cash on hand for a threatened garrison.
        const centre = c.y * s.options.size + c.x;
        if (timberProfit <= 0 || (resource === "animal" && p.technologies.includes("hunting")) ||
          threats.canOccupy.has(centre) || isCityUnderSiege(k.view, c, k.occupants.get(centre) ?? null) ||
          (localPressure > 3 && available - b.cost < 3)) continue;
        const score = 10 + timberProfit * 6 + (competitive ? priorities.timber : 0) - (underPressure ? 12 : 0) - (resource ? 16 : 0);
        offer({ type: "BUILD", tileId: t.id, building: b.id }, score, b.cost, competitive);
        continue;
      }
      const production = isProcessor(b.id) ? b.id : undefined;
      const level = production ? adjacent.filter(v => v.building === PROCESSOR_SOURCES[production]).length : 0;
      const population = production ? processorDevelopment(production, level) : b.population;
      const upgrades = population + c.population >= populationNeeded(c);
      let score = growthValue(c, population, b.cost);
      if (competitive && production && level)
        score += supplyBonus(level, adjacent) + priorities.industry * .25;
      if (competitive && (b.id === "farm" || b.id === "mine")) {
        const customers = adjacent.filter(v => v.building === (b.id === "farm" ? "granary" : "factory"));
        if (customers.length) score += priorities.industry * .25 + 6 * customers.length;
      }
      if (b.monument) score = 100 + population * 3 + (competitive && upgrades ? 10 : 0);
      if (b.id === "town") {
        const income = observableTownIncome(s, k, t);
        if (!income) continue;
        score = income * horizon * 2 + (competitive ? 28 + priorities.network * .3 : 12);
      }
      if (b.id === "port") {
        const cityHasPort = ports.some(port => cityByTile.get(port.id) === c);
        const outlet = nearby.filter(isWater).length;
        const waiting = units.some(u => !UNITS[u.type].skills.includes("water") && distance(u, t) <= 2);
        score = !cityHasPort && coastal ? 40 + outlet * 2 + (waiting ? 9 : 0) : 13;
        if (competitive) {
          if (!ports.length && island) {
            // The first ship needs a usable outlet and a crew. Prefer a
            // launch next to a waiting scout, facing uncharted waters, over
            // a sheltered inlet at the rim or a long walk across the island.
            const distanceToCrew = units.reduce((d,u) => Math.min(d, distance(u,t)), 4);
            const frontier = adjacentTiles.length - nearby.length;
            score += 45 + (distanceToCrew === 1 ? 11 : 0) - distanceToCrew * 3 +
              frontier * 2 - (8 - adjacentTiles.length) * 3;
          }
          if (upgrades) score = Math.max(score, growthValue(c, population, b.cost));
          if ((cityHasPort || !coastal) && !upgrades) continue;
        } else score -= 8;
      }
      if (b.id === "bridge" && coastal && units.some((u) => distance(u, t) <= 1)) score = Math.max(score, 21);
      if (b.id.toLowerCase().includes("temple")) {
        const priority = investInScore && !localPressure ? 45 : 25;
        score = s.options.mode === "score" && remaining >= 2 && units.length >= Math.min(3, armyTarget)
          ? priority + Math.min(8, remaining) : 0;
      }
      // A normal building consumes its tile's resource. Prefer the equally
      // good empty parcel; harvest the produce before reusing a rich site.
      if (competitive && resource && !b.resource) {
        const harvestable = resource === "animal" ? "hunting" : resource === "fruit" ? "organization" :
          resource === "fish" ? "fishing" : undefined;
        if (harvestable && p.technologies.includes(harvestable)) score -= 52;
        else score -= 16;
      }
      if (competitive && underPressure && !b.monument && population + c.population < populationNeeded(c)) score -= 12;
      const investment = competitive && (b.id === "town" || b.id === "port" ||
        (population > 0 && !b.id.toLowerCase().includes("temple") && upgrades));
      offer({ type: "BUILD", tileId: t.id, building: b.id }, score, b.cost, investment);
    }
  }
  const resourceCounts = new Map<Resource, number>();
  for (const t of empty) {
    const resource = getVisibleResource(s, t, p.id);
    if (resource) resourceCounts.set(resource, (resourceCounts.get(resource) ?? 0) + 1);
  }
  const resources = (r: Resource) => resourceCounts.get(r) ?? 0;
  const forests = empty.filter((t) => t.terrain === "forest").length;
  const techValues: Record<string, number> = {
    organization: resources("fruit") ? 42 + Math.min(5, resources("fruit")) * 3 : 9,
    hunting: resources("animal") ? 42 + Math.min(5, resources("animal")) * 3 : forests ? 24 : 8,
    fishing: island ? 122 : resources("fish") ? 48 : coastal ? 43 : 0,
    forestry: forests ? 37 + Math.min(forests, 6) : 8,
    farming: resources("crop") ? 42 + Math.min(resources("crop"), 5) * 3 : 7,
    mining: resources("ore") ? 42 + Math.min(resources("ore"), 5) * 3 : 7,
    climbing: access === "mountain" ? 109 : mountains > 2 ? 32 : mountains ? 21 : 0,
    riding: units.some((u) => u.type === "rider") ? 18 : access === "land" ? 39 : 15,
    strategy: embassyIncome ? 66 : pressure > 3 ? 51 : 14,
    archery: enemyNaval.length ? 57 : k.enemies.length ? 46 : forests ? 27 : 18,
    smithery: k.enemies.length ? 53 : units.length >= 3 ? 40 : 26,
    mathematics: k.enemies.some((u) => UNITS[u.type].defense >= 3) ? 48 : 12,
    chivalry: k.enemies.filter((u) => u.hp <= 10).length >= 3 ? 62 : units.length >= 4 ? 38 : 22,
    roads: cities.length > 1 ? 27 + Math.min(cities.length, 8) : 10,
    trade: tiles.some(t => isProcessor(t.building)) ? 43 : 8,
    sailing: ports.length ? (island ? 92 : 53) : coastal ? 31 : 0,
    ramming: enemyNaval.length ? 55 : naval.length ? 39 : 5,
    blueWaterNavy: naval.length >= 3 ? 47 : naval.length >= 2 ? 33 : 0,
    navigation: naval.length && hasStarfish ? 47 : 0,
    aquatism: naval.length >= 3 ? 34 : 5,
    philosophy: forecast && forecast.known.size < 14 && cities.length >= 3 ? 35 : 10,
    meditation: remaining > 10 && s.options.mode === "score" ? 24 : 7,
    construction: tiles.filter(t => t.building === "farm").length + resources("crop") >= 2 ? 36 : 10,
    spiritualism: s.options.mode === "score" && forests && remaining > 6 ? 30 : 5,
    freeSpirit: s.options.mode === "score" && remaining > 6 ? 25 : 10,
    diplomacy: embassyIncome >= 4 ? 104 : embassyIncome ? 72 : 15,
  };
  if (competitive && !scouting && secure && remaining >= 3) {
    if (cities.some(c => c.capitalOf !== p.id && !c.connected)) techValues.roads += priorities.network;
    if (tiles.some(t => isProcessor(t.building))) techValues.trade += priorities.network;
    if (tiles.some(t => t.building === "farm")) techValues.construction += priorities.industry;
    if (resources("crop")) techValues.farming += priorities.industry * .35;
    if (forests >= 2) techValues.forestry += priorities.timber;
    if (embassyIncome) {
      techValues.strategy += priorities.envoy;
      techValues.diplomacy += priorities.envoy;
    }
    if (naval.length && hasStarfish) techValues.navigation += priorities.coast;
  }
  const research = forecast ? estimateResearch(s, k, threats, cityByTile, empty, budget, techValues, forecast) : undefined;
  for (const tech of ACTIVE_TECHNOLOGIES) {
    if (p.technologies.includes(tech.id)) continue;
    const action = { type: "RESEARCH", techId: tech.id } as const;
    const cost = getTechCost(s, p.id, tech.id);
    let score = research?.get(tech.id) ?? Math.min(techValues[tech.id] ?? 5, 39);
    if (research && !research.has(tech.id)) continue;
    if (!competitive && remaining < 3 && s.options.mode === "score") score = tech.tier * 8;
    if (!competitive && units.length < 2) score -= 18;
    if (!competitive && pressure > 8 && available - cost < 3) score -= 25;
    offer(action, score, cost, competitive);
  }
  if (p.technologies.includes("diplomacy") && !p.embassies.some(id => p.relations?.[id]?.embassyOn === s.round))
    for (const other of partners)
      offer({ type: "EMBASSY", targetPlayer: other.id }, other.score, getEmbassyCost(s, p.id), competitive);
  if (available >= 3 && p.technologies.includes("roads") && cities.length > 1) {
    const link = roadLink(s, k, competitive ? Math.max(available, fundsByTurn[1]) : available);
    if (link) offer({ type: "ROAD", tileId: link.tileId }, competitive ? link.score + priorities.network * .3 : 16, 3);
  }
  if (best && savingForInvestment > bestScore + 5 && best.type !== "CITY_REWARD" &&
    !(best.type === "HARVEST" && s.tiles[best.tileId].resource === "starfish")) return;
  return best && bids ? bids.prepare(best) : best;
}
