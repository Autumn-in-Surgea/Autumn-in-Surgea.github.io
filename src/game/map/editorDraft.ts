import { BUILDINGS, DEFAULT_OPTIONS } from "../data/config";
import { sightByPlayer } from "../rules/sight";
import { createGame } from "../rules/engine";
import { capitalNetwork } from "../rules/waterConnections";
import type { City, GameState, MonumentId, Resource, Terrain } from "../types";
import { deserializeGame, MAX_SAVE_BYTES, serializeGame } from "../../store/save";
import { distance, isWater } from "./generate";
import { STORY_NATIONS, STORY_SIZE } from "./story";
import { STORY_CITIES } from "./storyGeography";
import { clearStructure, editStructures, repairStructures, validDraftSite, type EditorBuildingTool } from "./editorBuildings";
export { getEditorBuildingError, type EditorBuildingTool } from "./editorBuildings";

const draftFormat = "surgea-map-draft-v1";
const maxLevel = 99;

export function serializeDraft(game: GameState) {
  return JSON.stringify({ format: draftFormat, game });
}

export function deserializeDraft(raw: string): GameState {
  if (raw.length > MAX_SAVE_BYTES) throw new Error("地图文件过大。");
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error("地图文件不是有效的 JSON。");
  }
  if (data?.format !== draftFormat) throw new Error("请选择地图编辑器导出的 JSON 文件。");
  // Reuse the reference and geometry checks without reading or writing a live save.
  const game = deserializeGame(serializeGame(data.game));
  if (game.options.scenario !== "story" || game.options.size !== STORY_SIZE || game.story ||
    game.units.length || game.events.length || game.players.length !== STORY_NATIONS.length ||
    game.cities.length !== STORY_CITIES.length || game.tiles.some(tile => !validDraftSite(game, tile)) ||
    game.cities.some(c => !c.name.trim() || c.level > maxLevel || c.training || c.pendingRewards ||
      (c.capitalOf !== null && c.capitalOf !== c.owner)) ||
    game.players.some(p => !p.eliminated && !game.cities.some(c => c.capitalOf === p.id)) ||
    new Set(game.cities.map(c => c.name.trim())).size !== game.cities.length) {
    throw new Error("地图草稿不完整，或包含不符合地形要求的设施。");
  }
  return game;
}

const previewMoves = [
  { name: "孤泉", x: 12, y: 15 },
  { name: "嘉原", x: 18, y: 16 },
  { name: "辽汀", x: 26, y: 11 },
  { name: "丹阳", x: 25, y: 15 },
  { name: "岑阳", x: 16, y: 52 },
  { name: "岚港", x: 25, y: 50 },
] as const;

const resourceTerrain: Record<Resource, Terrain> = {
  fruit: "plain",
  crop: "plain",
  animal: "forest",
  ore: "mountain",
  fish: "shallow",
  starfish: "deep",
};

export function createEditorDraft(template: "preview" | "story" = "preview"): GameState {
  let draft = createGame({ ...DEFAULT_OPTIONS, scenario: "story" }, template === "story" ? "play" : "editor");
  const { size } = draft.options;
  draft.units = [];
  const sight = sightByPlayer(draft);
  for (const player of draft.players) player.visible = sight[player.id];
  draft.events = [];
  if (template === "story") {
    delete draft.story;
    delete draft.tides;
    for (const city of draft.cities) city.population = 0;
    return draft;
  }
  for (const tile of draft.tiles) {
    if (!tile.cityId) tile.owner = null;
  }
  // Capital centers retain their owners so the board can use each nation's model.
  for (const city of draft.cities) {
    if (city.owner !== null) city.territory = [city.y * size + city.x];
  }
  for (const { name, x, y } of previewMoves) {
    const city = draft.cities.find(candidate => candidate.name === name);
    if (city) draft = moveEditorCity(draft, city.y * size + city.x, y * size + x);
  }
  return draft;
}

export function getBrushTiles(size: number, center: number, radius: number): number[] {
  if (!Number.isInteger(size) || size <= 0 ||
      !Number.isInteger(center) || center < 0 || center >= size ** 2 ||
      !Number.isInteger(radius) || radius < 0) return [];
  const centerX = center % size, centerY = Math.floor(center / size);
  const result: number[] = [];
  for (let y = Math.max(0, centerY - radius); y <= Math.min(size - 1, centerY + radius); y++) {
    for (let x = Math.max(0, centerX - radius); x <= Math.min(size - 1, centerX + radius); x++) {
      if ((x - centerX) ** 2 + (y - centerY) ** 2 <= radius ** 2)
        result.push(y * size + x);
    }
  }
  return result;
}

export function paintEditorTiles(draft: GameState, tileIds: readonly number[], terrain: Terrain): GameState {
  let tiles: GameState["tiles"] | undefined;
  for (const id of tileIds) {
    const tile = (tiles ?? draft.tiles)[id];
    if (!tile || tile.terrain === terrain || tile.cityId || tile.lighthouse) continue;
    tiles ??= draft.tiles.slice();
    tiles[id] = {
      ...tile,
      terrain,
      resource: tile.resource && resourceTerrain[tile.resource] === terrain ? tile.resource : null,
      ruin: tile.ruin && (terrain === "plain" || terrain === "forest"),
    };
  }
  if (!tiles) return draft;
  repairStructures(draft, tiles);
  return refreshDraft({ ...draft, tiles });
}

function centerId(s: GameState, c: City) {
  return c.y * s.options.size + c.x;
}

export function getEditorCityAt(s: GameState, tileId: number): City | undefined {
  const tile = s.tiles[tileId];
  if (!tile) return undefined;
  return tile.cityId ? s.cities.find(c => c.id === tile.cityId)
    : s.cities.find(c => c.territory.includes(tileId));
}

// Keep derived metadata fit for the shared renderer and save validator. When a
// country loses its capital, its largest remaining city takes over (stable ties).
// The draft itself never plays a turn, so no rewards or population are granted.
function refreshDraft(s: GameState): GameState {
  const capitals = s.players.map(p => {
    const cities = s.cities.filter(c => c.owner === p.id);
    return cities.find(c => c.capitalOf === p.id) ?? cities.sort((a, b) => b.level - a.level)[0];
  });
  const networks = capitals.map((capital, id) => capital && capitalNetwork(s, s.players[id], capital));
  const cities = s.cities.map(c => {
    const capitalOf = c.owner !== null && capitals[c.owner] === c ? c.owner : null;
    const connected = c.owner !== null && capitalOf === null && networks[c.owner].has(centerId(s, c));
    const borderExpanded = c.territory.some(i => distance(s.tiles[i], c) > 1);
    return c.capitalOf === capitalOf && c.connected === connected &&
      c.borderExpanded === borderExpanded ? c : { ...c, capitalOf, connected, borderExpanded };
  });
  const monuments = s.players.map(() => new Set<MonumentId>());
  for (const tile of s.tiles) if (tile.owner !== null && tile.building && BUILDINGS[tile.building].monument)
    monuments[tile.owner].add(tile.building as MonumentId);
  const sight = sightByPlayer({ ...s, cities });
  const players = s.players.map(p => {
    const visible = sight[p.id];
    const eliminated = !capitals[p.id], builtMonuments = [...monuments[p.id]];
    if (visible.length === p.visible.length && visible.every((id, i) => id === p.visible[i]) &&
      eliminated === p.eliminated && builtMonuments.length === p.builtMonuments.length &&
      builtMonuments.every((m, i) => m === p.builtMonuments[i])) return p;
    return { ...p, eliminated, builtMonuments, visible };
  });
  // A map with no player-zero cities is editable, but cannot represent a
  // playing match in the shared GameState schema. Reassigning a city revives it.
  return {
    ...s,
    players: players.every((p, i) => p === s.players[i]) ? s.players : players,
    cities: cities.every((c, i) => c === s.cities[i]) ? s.cities : cities,
    currentPlayer: 0, status: players[0].eliminated ? "finished" : "playing", winner: null,
  };
}

// Single ownership transaction for relocation, transfer, brushes and radius.
// The centre stays reserved even for neutral cities, which have no territory.
function replaceDistrict(s: GameState, previous: City, next: City, requested: Iterable<number>): GameState {
  const oldCenter = centerId(s, previous), center = centerId(s, next);
  const area = new Set<number>();
  if (next.owner !== null) {
    area.add(center);
    for (const id of requested) {
      const tile = s.tiles[id];
      if (tile && !tile.lighthouse && (!tile.cityId || tile.cityId === next.id)) area.add(id);
    }
  }
  if (oldCenter === center && next.owner === previous.owner && area.size === previous.territory.length &&
    previous.territory.every(id => area.has(id))) return s;

  const tiles = s.tiles.slice();
  if (oldCenter !== center) tiles[oldCenter] = { ...tiles[oldCenter], cityId: null, owner: null };
  for (const id of previous.territory) if (!area.has(id)) {
    tiles[id] = { ...clearStructure(tiles[id]), owner: null };
  }
  for (const id of area) if (tiles[id].owner !== next.owner)
    tiles[id] = { ...tiles[id], owner: next.owner };
  tiles[center] = {
    ...clearStructure(tiles[center]), cityId: next.id, owner: next.owner,
    terrain: "plain", ruin: false, road: false, resource: null,
  };

  const cities = s.cities.map(c => {
    if (c.id === next.id) return { ...next, territory: [...area] };
    const territory = c.territory.filter(id => id !== center && !area.has(id));
    return c.territory.length === territory.length ? c : { ...c, territory };
  });
  repairStructures(s, tiles);
  return refreshDraft({ ...s, cities, tiles });
}

export function setEditorCityOwner(s: GameState, cityId: string, owner: number | null): GameState {
  const city = s.cities.find(c => c.id === cityId);
  if (!city || city.owner === owner || (owner !== null && (!Number.isInteger(owner) || !s.players[owner]))) return s;
  return replaceDistrict(s, city, { ...city, owner, capitalOf: null }, city.territory);
}

export function setEditorCityLevel(s: GameState, cityId: string, level: number): GameState {
  const city = s.cities.find(c => c.id === cityId);
  if (!city || !Number.isInteger(level) || level < 1 || level > maxLevel || city.level === level) return s;
  return { ...s, cities: s.cities.map(c => c === city ? { ...c, level } : c) };
}

export function setEditorCityRadius(s: GameState, cityId: string, radius: number): GameState {
  const city = s.cities.find(c => c.id === cityId);
  if (!city || city.owner === null || !Number.isInteger(radius) || radius < 0 || radius >= s.options.size) return s;
  return replaceDistrict(s, city, city, s.tiles.filter(t => distance(city, t) <= radius).map(t => t.id));
}

export function paintEditorTerritory(s: GameState, cityId: string, ids: readonly number[], claim: boolean): GameState {
  const city = s.cities.find(c => c.id === cityId);
  if (!city || city.owner === null) return s;
  const area = new Set(city.territory);
  for (const id of ids) {
    if (claim) area.add(id);
    else area.delete(id);
  }
  return replaceDistrict(s, city, city, area);
}

export function paintEditorBuildings(
  s: GameState, cityId: string, tileIds: readonly number[], tool: EditorBuildingTool,
): GameState {
  const tiles = editStructures(s, cityId, tileIds, tool);
  return tiles ? refreshDraft({ ...s, tiles }) : s;
}

export function moveEditorCity(s: GameState, from: number, to: number): GameState {
  const source = s.tiles[from], destination = s.tiles[to];
  if (!source?.cityId || !destination || destination.cityId || destination.lighthouse || isWater(destination)) return s;
  const city = s.cities.find(c => c.id === source.cityId);
  if (!city) return s;
  const { size } = s.options;
  const translated: number[] = [];
  for (const id of city.territory) {
    const x = destination.x + s.tiles[id].x - city.x, y = destination.y + s.tiles[id].y - city.y;
    if (x >= 0 && x < size && y >= 0 && y < size) translated.push(y * size + x);
  }
  return replaceDistrict(s, city, { ...city, x: destination.x, y: destination.y }, translated);
}

export function renameEditorCity(draft: GameState, cityId: string, name: string): GameState {
  const title = name.trim();
  if (!title || draft.cities.some(city => city.name === title)) return draft;
  const index = draft.cities.findIndex(city => city.id === cityId);
  if (index < 0) return draft;
  const cities = draft.cities.slice();
  cities[index] = { ...cities[index], name: title };
  return { ...draft, cities };
}
