import { ACTIVE_TECHNOLOGIES } from "../data/config";
import type { CityRates, Player } from "../types";

export const CITY_RATES: Readonly<CityRates> = { connectionDevelopment: 1, seaRange: 5 };

export function cityRates(player: Pick<Player, "technologies">): Readonly<CityRates> {
  let { connectionDevelopment, seaRange } = CITY_RATES;
  for (const { id, cityEffects } of ACTIVE_TECHNOLOGIES) {
    if (!cityEffects || !player.technologies.includes(id)) continue;
    connectionDevelopment += Math.trunc(cityEffects.connectionDevelopment ?? 0);
    seaRange += Math.trunc(cityEffects.seaRange ?? 0);
  }
  return { connectionDevelopment: Math.max(0, connectionDevelopment), seaRange: Math.max(0, seaRange) };
}
