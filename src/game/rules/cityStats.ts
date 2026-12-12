import type { City, GameState } from "../types";
import { roadCuts, type RoadCuts } from "../story/roadCuts";
import { cityTaxBase, getCityCapacity, getCityUnitCount, isCityUnderSiege, populationNeeded } from "./cityEconomy";
import { CITY_RATES, cityRates, STABLE_CONTROL, WEAK_CONTROL } from "./cityRates";

export const controlBand = (value: number) => value < WEAK_CONTROL ? "失联" : value < STABLE_CONTROL ? "动摇" : "稳固";
export const retainedTax = (base: number, value: number) => Math.floor(base * value / 100);

/** Only infrastructure changes affect population. A temporary interruption
 * limits present control and pauses recovery, without erasing stored control. */
function cityAccess(s: GameState, city: City, cuts?: RoadCuts) {
  const owner = city.owner;
  const story = !!s.story && owner !== null && !!city.control;
  const rates = owner === null ? CITY_RATES : cityRates(s.players[owner]);
  const guard = s.units.find(u => u.x === city.x && u.y === city.y) ?? null;
  const besieged = isCityUnderSiege(s, city, guard);
  const garrison = !!guard && guard.owner === owner && !guard.hidden && !guard.upkeep && guard.hp > 0;
  const capital = owner !== null && city.capitalOf === owner;
  const cut = story && city.connected && !besieged ? (cuts ?? roadCuts(s, owner)).get(city.id) : undefined;
  const route = besieged ? "besieged" : cut ? "blockaded" : capital || city.connected ? "connected" : "unconnected";
  const limit = !story ? 100 : besieged ? 0 : cut ? rates.blockaded :
    route === "connected" ? rates.control : rates.unconnected;
  const value = story ? Math.min(city.control!.value, limit) : 100;
  const linked = route === "connected";
  const recovery = linked && garrison ? rates.combinedRecovery : linked || garrison ? rates.recovery : 0;
  const delta = !story || cut || besieged ? 0 : Math.min(limit - value, recovery);
  const band = controlBand(value);
  return {
    rates, value, limit, delta, band, weak: value < WEAK_CONTROL, route, garrison,
    besieged, blockaded: !!cut, unconnected: route === "unconnected",
    recipient: cut?.recipient ?? null, roadId: cut?.tileId,
  };
}

export function getControlEffects(s: GameState, city: City, cuts?: RoadCuts) {
  return s.story && city.owner !== null && city.control ? cityAccess(s, city, cuts) : null;
}

// Every payment is rounded once, per city. The remainder always balances.
function taxes(s: GameState, city: City, access: ReturnType<typeof cityAccess>) {
  const base = cityTaxBase(s, city, access.rates.taxPerLevel, access.besieged);
  const retained = retainedTax(base, access.value);
  const tax = access.recipient === null ? 0 : retainedTax(base, access.rates.interception);
  return { base, retained, tax, lost: base - retained - tax };
}

export function cityRevenue(s: GameState, city: City, cuts?: RoadCuts) {
  return taxes(s, city, cityAccess(s, city, cuts));
}

/** One read model for city panels, AI, the ledger and the board. */
export function getCityStats(s: GameState, city: City, cuts?: RoadCuts) {
  const access = cityAccess(s, city, cuts);
  return {
    level: city.level, population: city.population, needed: populationNeeded(city),
    units: getCityUnitCount(s, city), capacity: getCityCapacity(city),
    ...access, ...taxes(s, city, access),
  };
}
