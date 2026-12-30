import { neighbors } from "../map/generate";
import type { BuildingId, City, GameState, Tile, Unit } from "../types";
import { PROCESSOR_SOURCES, UNITS } from "../data/config";

export const populationNeeded = (city: City) => city.level + 1;
// Each development slot supports one home unit, filled or empty.
export const getCityCapacity = populationNeeded;
export const cityBaseTax = (level: number) => level + 1;
export const getCityUnitCount = (s: GameState, city: City) =>
  s.units.filter(u => u.owner === city.owner && u.homeCityId === city.id &&
    !u.independent && !UNITS[u.type].skills.includes("independent")).length;

export function isProcessor(id: BuildingId | null): id is keyof typeof PROCESSOR_SOURCES {
  return id !== null && Object.hasOwn(PROCESSOR_SOURCES, id);
}

export function isIndustry(id: BuildingId | null): id is keyof typeof PROCESSOR_SOURCES | "town" {
  return id === "town" || isProcessor(id);
}

export const processorDevelopment = (id: keyof typeof PROCESSOR_SOURCES, level: number) =>
  level * (id === "factory" ? 2 : 1);

// An empty supply chain is still a level-zero facility. The optional building
// lets the construction preview quote the same production as the completed site.
export function getIndustryLevel(s: GameState, tile: Tile, building = tile.building): number | undefined {
  if (!isIndustry(building)) return;
  const adjacent = neighbors(s.tiles, s.options.size, tile).filter(
    (t) => t.owner === tile.owner,
  );
  if (isProcessor(building)) {
    const source = PROCESSOR_SOURCES[building];
    return adjacent.filter((t) => t.building === source).length;
  }
  const total = adjacent.reduce((n, t) => isProcessor(t.building) ? n + getBuildingLevel(s, t) : n, 0);
  return Math.min(8, total);
}

export function getBuildingLevel(s: GameState, tile: Tile): number {
  if (tile.building?.toLowerCase().includes("temple"))
    return Math.min(
      5,
      1 + Math.floor(Math.max(0, s.round - (tile.builtTurn ?? s.round)) / 2),
    );
  return getIndustryLevel(s, tile) ?? 1;
}

export function isCityUnderSiege(s: GameState, city: City, occupant: Unit | null = s.units.find(u => u.x === city.x && u.y === city.y) ?? null): boolean {
  return city.owner !== null && !!occupant && occupant.owner !== city.owner &&
    !s.players[city.owner].peaceWith.includes(occupant.owner);
}

export function getCityIncome(s: GameState, cityId: string): number {
  const c = s.cities.find(city => city.id === cityId);
  return c ? cityTax(s, c) : 0;
}

export function cityTax(s: GameState, c: City, besieged = isCityUnderSiege(s, c)) {
  if (c.owner === null || besieged) return 0;
  let base = c.infiltratedRound !== null
    ? 0 : Math.max(0, cityBaseTax(c.level) + Number(c.capitalOf === c.owner) + c.incomeBonus);
  // Hard adds one star to a productive original capital. Keeping this in
  // the income calculation also covers forecasts, replay and worker turns.
  if (base > 0 && s.options.difficulty === "hard" && c.capitalOf === c.owner && s.players[c.owner].isAI)
    base++;
  for (const id of c.territory) {
    const t = s.tiles[id];
    if (t.building === "town" && t.owner === c.owner)
      base += getBuildingLevel(s, t);
  }
  return base;
}
