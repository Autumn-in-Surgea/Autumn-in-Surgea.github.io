import { TECHNOLOGIES } from "../data/config";
import type { CityRates, Player } from "../types";

export const CITY_RATES: Readonly<CityRates> = {
  control: 80, unconnected: 70, recovery: 10, combinedRecovery: 15, blockaded: 20, interception: 50,
  connectionPopulation: 1, taxPerLevel: 1, seaRange: 5,
};
export const FRONTIER_CONTROL = 20;
export const WEAK_CONTROL = 30;
export const STABLE_CONTROL = 60;

// Derive modifiers from learned technologies. Saves never store computed bonuses.
export function cityRates(player: Pick<Player, "technologies">): Readonly<CityRates> {
  let rates: CityRates | undefined;
  for (const tech of TECHNOLOGIES) {
    const effects = tech.cityEffects;
    if (!effects || !player.technologies.includes(tech.id)) continue;
    rates ??= { ...CITY_RATES };
    for (const key of Object.keys(effects) as (keyof CityRates)[]) {
      rates[key] += Math.trunc(effects[key] ?? 0);
    }
  }
  if (!rates) return CITY_RATES;
  rates.control = Math.max(0, Math.min(100, rates.control));
  rates.unconnected = Math.max(0, Math.min(rates.control, rates.unconnected));
  rates.blockaded = Math.max(0, Math.min(rates.unconnected, WEAK_CONTROL - 1, rates.blockaded));
  rates.interception = Math.max(0, Math.min(100 - rates.blockaded, rates.interception));
  rates.taxPerLevel = Math.max(0, rates.taxPerLevel);
  rates.connectionPopulation = Math.max(0, rates.connectionPopulation);
  rates.recovery = Math.max(0, rates.recovery);
  rates.combinedRecovery = Math.max(rates.recovery, rates.combinedRecovery);
  rates.seaRange = Math.max(0, rates.seaRange);
  return rates;
}
