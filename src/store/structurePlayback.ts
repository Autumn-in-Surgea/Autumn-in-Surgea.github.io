import { getVisibleResource } from "../game/rules/engine";
import { getIndustryLevel } from "../game/rules/cityEconomy";
import type { City, GameState, Tile } from "../game/types";
import { cityStage, roadVisualTier, facilityTier, type BuildingVisualTier, type RoadVisualTier } from "../scene/buildingVisualTier";

export function buildTileTiers(cities: readonly City[], tileCount: number): Uint8Array {
  const tiers = new Uint8Array(tileCount).fill(1);
  for (const city of cities) {
    const tier = roadVisualTier(city.level);
    for (const id of city.territory) tiers[id] = tier;
  }
  return tiers;
}

export const hasRoadModel = (tile: Tile) => !!(tile.road || tile.cityId || tile.building === "port" || tile.building === "bridge");
const hasStructure = (tile: Tile) => !!(tile.cityId || tile.building);

export type ModelExchange = "rise" | "sink" | "replace";
export interface StructureChange {
  scenery: ModelExchange | null;
  road: ModelExchange | null;
  previousGame: GameState;
  previousCity?: City;
  previousTier: BuildingVisualTier;
  previousRoadTier: RoadVisualTier;
  previousExplored: ReadonlySet<number>;
  delay: number;
}

// Seconds on the board clock. Lowering and raising never overlap.
export const sinkSeconds = 0.36;
export const riseSeconds = 0.54;
export const exchangePause = 0.065;
export const roadPlaybackRate = 2.2;
export function exchangeDuration(exchange: ModelExchange | null) {
  if (exchange === "replace") return sinkSeconds + exchangePause + riseSeconds;
  if (exchange === "rise") return riseSeconds;
  if (exchange === "sink") return sinkSeconds;
  return 0;
}

function exchange(before: boolean, after: boolean): ModelExchange | null {
  if (before) return after ? "replace" : "sink";
  return after ? "rise" : null;
}

function hasScenery(game: GameState, tile: Tile) {
  return hasStructure(tile) || tile.ruin || tile.terrain === "forest" ||
    tile.terrain === "mountain" || !!getVisibleResource(game, tile, 0);
}

function sameCityModel(a: City | undefined, b: City | undefined) {
  return a?.id === b?.id && a?.owner === b?.owner && cityStage(a?.level ?? 0) === cityStage(b?.level ?? 0) &&
    a?.capitalOf === b?.capitalOf && !!a?.defenseBonus === !!b?.defenseBonus;
}

/** Diff only the structures the viewer could witness. Reading a save has no action step. */
export function planStructurePlayback(before: GameState, after: GameState) {
  const structures = new Map<number, StructureChange>();
  let structureDuration = 0;
  if (before === after) return { structures, structureDuration };
  const wasVisible = new Set(before.players[0].visible);
  const chart = before.players[0].explored;
  // A fully surveyed board only needs its full set for an actual animation.
  let explored: Set<number> | undefined;
  const previousExplored = () => explored ??= new Set(chart);
  const wasKnown = (id: number) => chart.length === before.tiles.length || previousExplored().has(id);
  // Returning to a surveyed tile must not replay an unseen construction.
  // A local demolition can contract the issuing unit's own reachable area.
  const observed = new Set(after.players[0].visible.filter(id => wasVisible.has(id) || !wasKnown(id)));
  if (before.currentPlayer === 0 && after.currentPlayer === 0) {
    for (const id of wasVisible) {
      const tile = before.tiles[id];
      if (tile.owner === 0 || (tile.owner === null && tile.road)) observed.add(id);
    }
  }
  const oldTiers = buildTileTiers(before.cities, before.tiles.length);
  const newTiers = buildTileTiers(after.cities, after.tiles.length);
  const oldCities = new Map(before.cities.map(city => [city.id, city]));
  const newCities = new Map(after.cities.map(city => [city.id, city]));

  // Each road draws half of every visible connection. Adding or losing a node
  // also changes the silhouette of roads on the eight neighbouring squares.
  const changedConnections = new Set<number>();
  const size = after.options.size;
  for (const id of observed) {
    const tile = after.tiles[id];
    if ((wasKnown(id) && hasRoadModel(before.tiles[id])) === hasRoadModel(tile)) continue;
    for (let y = Math.max(0, tile.y - 1); y <= Math.min(size - 1, tile.y + 1); y++)
      for (let x = Math.max(0, tile.x - 1); x <= Math.min(size - 1, tile.x + 1); x++)
        changedConnections.add(y * size + x);
  }

  for (const id of observed) {
    const old = before.tiles[id], tile = after.tiles[id];
    const discovered = !wasKnown(id);
    if (!hasRoadModel(tile) && !hasRoadModel(old) && !tile.building && !old.building) continue;
    const oldCity = old.cityId ? oldCities.get(old.cityId) : undefined;
    const newCity = tile.cityId ? newCities.get(tile.cityId) : undefined;
    const previousTier = facilityTier(oldTiers[id], getIndustryLevel(before, old));
    const tierChanged = previousTier !== facilityTier(newTiers[id], getIndustryLevel(after, tile));
    const sceneryChanged = discovered ? hasStructure(tile) : old.building !== tile.building ||
      !sameCityModel(oldCity, newCity) || (!!tile.building && tierChanged);
    const roadChanged = discovered ? hasRoadModel(tile) : hasRoadModel(old) !== hasRoadModel(tile) ||
      (hasRoadModel(tile) && (oldTiers[id] !== newTiers[id] || changedConnections.has(id)));
    if (!sceneryChanged && !roadChanged) continue;

    const scenery = sceneryChanged ? exchange(!discovered && hasScenery(before, old), !!hasScenery(after, tile)) : null;
    const road = roadChanged ? exchange(!discovered && hasRoadModel(old), hasRoadModel(tile)) : null;
    // Let the revealing fog start to lift before a newly discovered skyline comes up.
    const delay = discovered ? 0.19 : 0;
    structures.set(id, { scenery, road, previousGame: before, previousCity: oldCity,
      previousTier, previousRoadTier: oldTiers[id] as RoadVisualTier, previousExplored: previousExplored(), delay });
    structureDuration = Math.max(structureDuration,
      delay + Math.max(exchangeDuration(scenery), exchangeDuration(road) / roadPlaybackRate));
  }
  return { structures, structureDuration };
}
