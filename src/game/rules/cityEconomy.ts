import { neighbors } from "../map/generate";
import type { City, GameState, Tile, Unit } from "../types";
import { UNITS } from "../data/config";

export const populationNeeded = (city: City) => city.level + 1;
// Each development slot supports one home unit, filled or empty.
export const getCityCapacity = populationNeeded;
export const cityBaseTax = (level: number) => level + 1;
export const getCityUnitCount = (s: GameState, city: City) =>
  s.units.filter(u => u.owner === city.owner && u.homeCityId === city.id &&
    !u.independent && !UNITS[u.type].skills.includes("independent")).length;

export function getBuildingLevel(s: GameState, tile: Tile): number {
  const adjacent = neighbors(s.tiles, s.options.size, tile).filter(
    (t) => t.owner === tile.owner,
  );
  if (tile.building === "windmill")
    return adjacent.filter((t) => t.building === "farm").length;
  if (tile.building === "sawmill")
    return adjacent.filter((t) => t.building === "lumberHut").length;
  if (tile.building === "factory")
    return adjacent.filter((t) => t.building === "mine").length;
  if (tile.building === "town")
    return Math.min(
      8,
      adjacent
        .filter((t) =>
          ["windmill", "sawmill", "factory"].includes(t.building ?? ""),
        )
        .reduce((n, t) => n + getBuildingLevel(s, t), 0),
    );
  if (tile.building?.toLowerCase().includes("temple"))
    return Math.min(
      5,
      1 + Math.floor(Math.max(0, s.round - (tile.builtTurn ?? s.round)) / 2),
    );
  return 1;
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
