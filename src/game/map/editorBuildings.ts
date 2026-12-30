import { BUILDINGS } from "../data/config";
import type { BuildingId, City, GameState, Terrain, Tile } from "../types";
import { bridgeAxes, bridgeBanksAt } from "./bridgeBanks";
import { isSettlementTerrain, isWater, neighbors } from "./generate";

export type EditorBuildingTool = BuildingId | "road" | "removeRoad" | "removeBuilding";

const terrainNames: Record<Terrain, string> = {
  plain: "平原", forest: "森林", mountain: "山地", shallow: "浅水", deep: "深海",
};

function bridgeAxis(s: GameState, tile: Tile) {
  return bridgeAxes.find(axis =>
    bridgeBanksAt(s.tiles, s.options.size, tile, axis).every(bank => bank && !isWater(bank)));
}

// The editor does not spend stars or require technology, a deposit, a supply
// chain or a prior monument unlock. The terrain and physical banks still matter.
function siteError(s: GameState, tile: Tile, building: BuildingId): string | null {
  if (!Object.hasOwn(BUILDINGS, building)) return "请选择有效建筑。";
  const definition = BUILDINGS[building];
  if (!definition.terrain.includes(tile.terrain))
    return `${definition.name}需要${definition.terrain.map(t => terrainNames[t]).join("或")}。`;
  if (building === "bridge" && !bridgeAxis(s, tile)) return "桥梁两端须有相对的陆地。";
  if (building === "port" && !neighbors(s.tiles, s.options.size, tile).some(t => t.owner === tile.owner && !isWater(t)))
    return "港口需要紧邻本国陆地。";
  return null;
}

function placementError(s: GameState, city: City | undefined, tile: Tile | undefined, tool: EditorBuildingTool) {
  if (!city || city.owner === null) return "请先为城市选择所属国家。";
  if (!tile || tile.cityId || tile.lighthouse) return "不能在城市中心或灯塔上编辑设施。";
  if (tool === "road" || tool === "removeRoad") {
    if (tile.owner !== null && tile.owner !== city.owner) return "只能编辑本国或无主土地上的道路。";
    if (!isSettlementTerrain(tile)) return "道路需要平原或森林。";
    return null;
  }
  if (tile.owner !== city.owner || !city.territory.includes(tile.id)) return "请在所选城市的辖区内编辑建筑。";
  return tool === "removeBuilding" ? null : siteError(s, tile, tool);
}

export function getEditorBuildingError(s: GameState, cityId: string, tileId: number, tool: EditorBuildingTool) {
  return placementError(s, s.cities.find(c => c.id === cityId), s.tiles[tileId], tool);
}

export function clearStructure(tile: Tile): Tile {
  const cleared = { ...tile, building: null };
  delete cleared.bridgeAxis;
  delete cleared.bridgeDevelopment;
  delete cleared.builtTurn;
  delete cleared.buildingLevel;
  delete cleared.loggingTurns;
  return cleared;
}

export function editStructures(s: GameState, cityId: string, ids: readonly number[], tool: EditorBuildingTool) {
  const city = s.cities.find(c => c.id === cityId);
  let tiles: Tile[] | undefined;
  for (const id of ids) {
    const t = (tiles ?? s.tiles)[id];
    if (!t || placementError(s, city, t, tool)) continue;
    let next: Tile;
    if (tool === "road" || tool === "removeRoad") {
      if (t.road === (tool === "road")) continue;
      next = { ...t, road: tool === "road" };
    } else {
      if (t.building === (tool === "removeBuilding" ? null : tool)) continue;
      next = clearStructure(t);
      if (tool !== "removeBuilding") {
        next.building = tool;
        next.builtTurn = s.round;
        next.resource = null;
        next.ruin = false;
        if (tool === "lumberHut") next.loggingTurns = 0;
        if (tool === "bridge") next.bridgeAxis = bridgeAxis(s, t);
      }
    }
    tiles ??= s.tiles.slice();
    tiles[id] = next;
  }
  return tiles;
}

// Run against the finished stroke: painting either bank can invalidate a
// neighbouring bridge or port even when the water square itself was untouched.
export function repairStructures(draft: GameState, tiles: Tile[]) {
  const s = { ...draft, tiles };
  for (const t of tiles) {
    if (!t.building && !t.road) continue;
    let result = t;
    if (t.road && !isSettlementTerrain(t)) result = { ...t, road: false };
    if (t.building) {
      if (t.owner === null || siteError(s, t, t.building)) result = clearStructure(result);
      else if (t.building === "bridge") {
        const axis = bridgeAxis(s, t);
        if (axis !== t.bridgeAxis) result = { ...result, bridgeAxis: axis };
      }
    }
    tiles[t.id] = result;
  }
}

export function validDraftSite(s: GameState, tile: Tile) {
  const edge = s.options.size - 1;
  const corner = (tile.x === 0 || tile.x === edge) && (tile.y === 0 || tile.y === edge);
  if (!!tile.lighthouse !== corner) return false;
  if (tile.cityId || tile.lighthouse)
    return !tile.building && !tile.road && !tile.ruin && !tile.resource &&
      tile.terrain === "plain" && (!tile.lighthouse || (!tile.cityId && tile.owner === null));
  if (tile.road && !isSettlementTerrain(tile)) return false;
  if (!tile.building) return tile.builtTurn === undefined && tile.buildingLevel === undefined;
  if (tile.owner === null || tile.ruin || tile.resource || siteError(s, tile, tile.building)) return false;
  return tile.building !== "bridge" || (!!tile.bridgeAxis &&
    bridgeBanksAt(s.tiles, s.options.size, tile, tile.bridgeAxis).every(bank => bank && !isWater(bank)));
}
