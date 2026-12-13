import { DEFAULT_TERRAIN_VARIANT, NATIONS } from "../../nations/registry";
import type { CivilizationId, Position, Tile } from "../types";
import { STORY_CITIES, STORY_SIZE, storyTerrain } from "./storyGeography";
import { STORY_RESOURCES, STORY_RUINS } from "./storyStock";
import { assignTerrainVariants } from "./terrainVariants";

export { STORY_SIZE } from "./storyGeography";

const tileId = ({ x, y }: Position) => y * STORY_SIZE + x;
const capitals = new Map(STORY_CITIES.flatMap(city => city.capitalOfCivilization
  ? [[city.capitalOfCivilization, tileId(city)] as const] : []));
export const STORY_NATIONS = NATIONS.filter(nation => capitals.has(nation.id));
export const STORY_FACTIONS: CivilizationId[] = STORY_NATIONS.map(nation => nation.id);
const anchors = STORY_NATIONS.map(nation => ({
  tileId: capitals.get(nation.id)!,
  terrainVariant: nation.terrainVariant,
}));

/** The choice of nation changes player order only. Each new board receives
 * fresh tiles, with no ownership, infrastructure or progress from the draft. */
export function createStoryMap(civilization: CivilizationId) {
  const tiles = Array.from({ length: STORY_SIZE ** 2 }, (_, id): Tile => {
    const x = id % STORY_SIZE, y = Math.floor(id / STORY_SIZE);
    return {
      id, x, y, terrain: storyTerrain(x, y),
      terrainVariant: DEFAULT_TERRAIN_VARIANT,
      resource: null, owner: null, cityId: null, building: null, road: false, ruin: false,
    };
  });
  for (const id of [0, STORY_SIZE - 1, tiles.length - STORY_SIZE, tiles.length - 1])
    tiles[id].lighthouse = true;
  for (const [resource, sites] of STORY_RESOURCES)
    for (const id of sites) tiles[id].resource = resource;
  for (const id of STORY_RUINS) tiles[id].ruin = true;

  const selected = STORY_NATIONS.find(nation => nation.id === civilization) ?? STORY_NATIONS[0];
  const order = [selected, ...STORY_NATIONS.filter(nation => nation !== selected)];
  return {
    tiles: assignTerrainVariants(tiles, anchors),
    starts: order.map(nation => capitals.get(nation.id)!),
    villages: STORY_CITIES.filter(city => !city.capitalOfCivilization).map(tileId),
    storyCities: STORY_CITIES.map(city => ({
      tileId: tileId(city), name: city.name, capitalOfCivilization: city.capitalOfCivilization,
    })),
  };
}
