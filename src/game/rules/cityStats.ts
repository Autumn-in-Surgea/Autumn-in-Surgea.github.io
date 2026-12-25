import type { City, GameState } from "../types";
import { roadCuts, type RoadCuts } from "../story/roadCuts";
import { cityTax, getCityCapacity, getCityUnitCount, isCityUnderSiege, populationNeeded } from "./cityEconomy";

/** The stored population field is development progress. Occupancy follows the current roster. */
export function getCityStats(s: GameState, city: City, cuts?: RoadCuts) {
  const besieged = isCityUnderSiege(s, city);
  const cut = city.owner !== null ? (cuts ?? roadCuts(s, city.owner)).get(city.id)?.tileId : undefined;
  // A city can report a lost link even when the occupier is out of sight.
  const roadId = cut !== undefined && s.players[0].visible.includes(cut) ? cut : undefined;
  return {
    level: city.level, population: city.population, needed: populationNeeded(city),
    units: getCityUnitCount(s, city), capacity: getCityCapacity(city),
    retained: cityTax(s, city, besieged), besieged, roadId, blockaded: cut !== undefined,
    connected: city.owner !== null && (city.capitalOf === city.owner || (city.connected && cut === undefined)),
  };
}
