import { HEROES } from "../game/story/heroes";
import { adjustedPrice, tidePhases, tideMaskLimit, tideRadii, worldTide } from "../game/rules/tides";
import { isValidCampaign } from "../game/story/campaign";
import { STORY_OPENINGS } from "../game/story/opening";
import { openingProfile } from "../game/map/openingNations";
import { validClaimedRewards } from "../game/rules/cityRewards";
import { sightByPlayer } from "../game/rules/sight";
import { holdsRoad } from "../game/rules/roadAccess";
import { roadCuts } from "../game/story/roadCuts";
import { bridgeAxes } from "../game/map/bridgeBanks";
import {
  BUILDINGS,
  CIVILIZATIONS,
  LOGGING_YIELDS,
  NAVAL_UPGRADES,
  OPENING_PROFILES,
  TECH_BY_ID,
  UNITS,
} from "../game/data/config";
import { getScore, getUnitUpkeep, isCityUnderSiege, updateConnections } from "../game/rules/engine";
import type { EventNotice, GameOptions, GameState, NavalUpgradeType, Tile, UnitType } from "../game/types";
import { DEFAULT_TERRAIN_VARIANT, getNation } from "../nations/registry";

export const MAX_SAVE_BYTES = 8_000_000;
const civilizationIds = new Set([
  "neutral",
  ...CIVILIZATIONS.map((civilization) => civilization.id),
]);
const terrains = ["plain", "forest", "mountain", "shallow", "deep"];
const resources = ["fruit", "animal", "crop", "ore", "fish", "starfish"];
const eventTypes = [
  "move",
  "attack",
  "death",
  "capture",
  "upgrade",
  "promotion",
  "research",
  "turn",
  "info",
];
function check(condition: unknown, section: string): asserts condition {
  if (!condition) throw new Error(`存档中的${section}数据无效或不完整。`);
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function record(value: unknown, section: string): Record<string, unknown> {
  check(isRecord(value), section);
  return value;
}
function text(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}
function integer(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value);
}
function count(value: unknown, minimum = 0): value is number {
  return integer(value) && value >= minimum;
}
function oneOf(value: unknown, values: readonly string[]): value is string {
  return typeof value === "string" && values.includes(value);
}
function owns(object: object, value: unknown): value is string {
  return typeof value === "string" && Object.hasOwn(object, value);
}
function position(value: unknown, size: number): boolean {
  return (
    isRecord(value) &&
    count(value.x) &&
    value.x < size &&
    count(value.y) &&
    value.y < size
  );
}
function indices(value: unknown, length: number): value is number[] {
  return (
    Array.isArray(value) &&
    value.length <= length &&
    value.every((id) => count(id) && id < length) &&
    new Set(value).size === value.length
  );
}
function validTideOrder(price: number, base: number) {
  // Flat one-star modifiers can still be on an order from an older save.
  return Math.abs(price - base) <= 1 || price === adjustedPrice(base, -1) || price === adjustedPrice(base, 1);
}
function validTides(s: GameState): boolean {
  const { tides, players, round, story, options } = s;
  if (tides === undefined) return true;
  const n = players.length;
  const mask = (v: number) => count(v) && v < tideMaskLimit;
  const pairs = (v: number[]) => indices(v, n * n) && v.every(k => Math.floor(k / n) < k % n);
  const nationalFair = options.scenario === "fair" && options.civilization !== "neutral";
  if ((!story && !nationalFair) || !tides || !Array.isArray(tides.players) || tides.players.length !== n ||
      !mask(tides.pending) || !pairs(tides.embassies) || !pairs(tides.treaties) ||
      (tides.ruptures !== undefined && !pairs(tides.ruptures)) ||
      [tides.lastWonder,tides.lastResearch,tides.lastVillage].some(r=>r!==undefined && (!count(r,1) || r>=round)) ||
      [tides.clashes,tides.previousClashes].some(n=>n!==undefined && !count(n)) ||
      !count(tides.researchers ?? 0) || (tides.researchers ?? 0) >= (1 << n) ||
      !indices(tides.capitals, n) || !isRecord(tides.taken) ||
      !Object.entries(tides.taken).every(([k, owner]) => String(Number(k)) === k &&
        count(Number(k)) && Number(k) < n && (owner === null || (count(owner) && owner < n)))) return false;
  const pages = tides.pages;
  if (!Array.isArray(pages) || pages.length !== Math.min(4, round + 1)) return false;
  for (const [i, page] of pages.entries()) {
    if (!page || page.round !== round + 2 - pages.length + i ||
        !mask(page.main) || !mask(page.echo) || (page.round < 3 && page.main) ||
        (page.round < 4 && page.echo) || (i > 0 && pages[i-1].main !== page.echo)) return false;
    if (page.from === undefined) {
      if (typeof page.breakout !== "boolean" || (page.round < 5 && page.breakout) ||
          (i > 0 && pages[i-1].from) || page.main >= 1024 || page.echo >= 1024) return false;
      continue;
    }
    if (!Array.isArray(page.from) || page.from.length !== 2 || page.breakout !== undefined ||
        page.from.some(v => !Number.isFinite(v) || Math.round(v * 100) / 100 !== v) ||
        Math.hypot(...page.from) > tideRadii.limit + .01) return false;
    if (i > 0) {
      const previous = worldTide(s, page.round - 1 - round);
      if (page.from[0] !== previous.x || page.from[1] !== previous.y) return false;
    } else if (page.round === 1 && page.from.some(v => v !== 0)) return false;
  }
  return tides.players.every((row, i) => {
    const nation = players[i].civilization;
    if (!row || !count(row.positiveUsed) || row.positiveUsed > 4 ||
        !count(row.negativeUsed) || row.negativeUsed > 2 ||
        (row.isolated !== undefined && (nation !== "determia" || !count(row.isolated, 1) ||
          row.isolated > round || (row.isolated === round && (row.positiveUsed || row.negativeUsed)))) ||
        !Array.isArray(row.forecasts) || row.forecasts.length > 3) return false;
    return row.forecasts.every((f, j) => nation === "rina" && f && tidePhases.includes(f.phase) &&
      count(f.round, Math.max(round, 3)) && f.round <= round + 2 &&
      (options.mode !== "score" || f.round <= options.maxRounds) &&
      (!j || row.forecasts[j-1].round < f.round));
  });
}

function ratio(value: unknown): boolean {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 1
  );
}
function booleans(value: Record<string, unknown>, keys: string[]): boolean {
  return keys.every((key) => typeof value[key] === "boolean");
}

export type TurnUndo = GameState | "spent" | null;

// Tiles account for most of a large map. Store only changed cells from the previous move.
function changedTile(before: Tile, after: Tile) {
  if (before === after) return false;
  for (const key in before)
    if (before[key as keyof Tile] !== after[key as keyof Tile]) return true;
  for (const key in after) if (!(key in before)) return true;
  return false;
}

// The main board's cells still hold their pre-migration values at this point.
type UndoSource = Pick<GameState, "currentPlayer" | "round" | "options"> & { tiles: readonly unknown[] };
export function readTurnUndo(game: UndoSource, undo: unknown): TurnUndo {
  if (game.currentPlayer !== 0) return null;
  if (undo === "spent") return undo;
  if (!isRecord(undo) || !Array.isArray(undo.tiles) || undo.tiles.length > game.tiles.length ||
    undo.round !== game.round || undo.currentPlayer !== 0 || undo.status !== "playing" ||
    !isRecord(undo.options) || undo.options.seed !== game.options.seed || undo.options.size !== game.options.size)
    return null;
  const tiles = [...game.tiles];
  for (const tile of undo.tiles) {
    if (!tile || !Number.isInteger(tile.id) || !tiles[tile.id]) return null;
    tiles[tile.id] = tile;
  }
  try {
    return deserializeGame(JSON.stringify({ format: "autumn-v2", game: { ...undo, tiles } }));
  } catch {
    // A damaged optional checkpoint should not prevent loading the current board.
    return null;
  }
}

export function serializeGame(game: GameState, pendingNotices: readonly EventNotice[] = [],
  slot?: { id: string; startedAt: number; updatedAt: number }, undo: TurnUndo = null): string {
  return JSON.stringify({
    format: "autumn-v2",
    ...(slot && { slot }),
    game,
    ...(undo && { undo: undo === "spent" ? undo :
      { ...undo, tiles: undo.tiles.filter((tile, i) => changedTile(tile, game.tiles[i])) } }),
    ...(pendingNotices.length ? { pendingNotices } : {}),
  });
}

export function validateGameOptions(value: unknown): asserts value is GameOptions {
  const options = record(value, "开局设置");
  // Existing story snapshots include the 80-square atlas. Read their saved board as-is.
  const maxSize = options.scenario === "story" ? 80 : 64;
  check(count(options.size, 12) && options.size <= maxSize, "地图大小");
  const size = options.size;
  check(count(options.aiCount, 1) && options.aiCount <= 10, "对手数量");
  check(
    text(options.civilization) && civilizationIds.has(options.civilization),
    "文明",
  );
  check(
    oneOf(options.scenario, ["story", "free", "fair"]) &&
      oneOf(options.difficulty, ["easy", "normal", "hard"]) &&
      oneOf(options.mapType, [
        "dryland",
        "lakes",
        "continents",
        "archipelago",
        "waterworld",
      ]) &&
      oneOf(options.mode, ["conquest", "score"]),
    "开局设置",
  );
  check(text(options.seed) && count(options.maxRounds, 5), "种子或回合上限");
  check(options.quickMode === undefined || typeof options.quickMode === "boolean", "快速模式");
  check(
    Array.isArray(options.factionNames) &&
      options.factionNames.length <= 11 &&
      options.factionNames.every((name) => typeof name === "string"),
    "势力名称",
  );
  check(
    Array.isArray(options.startingProfiles) &&
      options.startingProfiles.length <= 11 &&
      options.startingProfiles.every(
        (id) =>
          id === "random" ||
          OPENING_PROFILES.some((profile) => profile.id === id),
      ),
    "开局配置",
  );
  const settings = record(options.mapSettings, "地图参数");
  check(
    [
      "landRatio",
      "forestRatio",
      "mountainRatio",
      "resourceDensity",
      "villageDensity",
    ].every((key) => ratio(settings[key])),
    "地图比例",
  );
  check(
    typeof settings.noiseScale === "number" &&
      Number.isFinite(settings.noiseScale) &&
      settings.noiseScale > 0 &&
      settings.noiseScale <= 64,
    "地形尺度",
  );
  check(
    oneOf(settings.spawnMode, ["random", "balanced", "custom"]) &&
      Array.isArray(settings.customSpawns) &&
      settings.customSpawns.length <= 11 &&
      settings.customSpawns.every((spawn) => position(spawn, size)),
    "出生点",
  );
  if (options.scenario === "free" && settings.spawnMode === "custom") {
    check(
      settings.customSpawns.length === options.aiCount + 1,
      "自定义出生点数量",
    );
    check(
      new Set(
        settings.customSpawns.map((spawn) => {
          const p = spawn as { x: number; y: number };
          return p.y * size + p.x;
        }),
      ).size === settings.customSpawns.length,
      "自定义出生点重复",
    );
  }
}

export function deserializeGame(raw: string): GameState {
  return deserializeSave(raw, false).game;
}

/** Decode the envelope once. Board-only callers can skip the optional checkpoint. */
export function deserializeSave(raw: string, includeUndo = true) {
  // Each UTF-16 code unit needs at most three UTF-8 bytes, including an
  // unmatched surrogate. Only large inputs need an allocated byte buffer.
  check(
    typeof raw === "string" &&
      raw.length <= MAX_SAVE_BYTES &&
      (raw.length * 3 <= MAX_SAVE_BYTES || new TextEncoder().encode(raw).byteLength <= MAX_SAVE_BYTES),
    "文件大小",
  );
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("存档不是有效的 JSON 文件。");
  }
  const envelope = record(parsed, "文件");
  if (envelope.format === "autumn-v1")
    throw new Error("这是旧版规则存档，无法用于当前标准规则；请开始新对局。");
  check(envelope.format === "autumn-v2", "格式");
  const game = record(envelope.game, "对局");
  check(game.version === 2, "版本");
  validateGameOptions(game.options);
  const { options } = game;
  const size = options.size, tileCount = size * size;
  check(
    count(game.round, 1) &&
      count(game.nextId, 1) &&
      oneOf(game.status, ["playing", "finished"]),
    "回合",
  );
  check(
    Array.isArray(game.players) && game.players.length === options.aiCount + 1,
    "文明列表",
  );
  check(Array.isArray(game.tiles) && game.tiles.length === tileCount, "地图");
  check(
    Array.isArray(game.cities) &&
      game.cities.length > 0 &&
      game.cities.length <= tileCount,
    "城市列表",
  );
  check(
    Array.isArray(game.units) && game.units.length <= tileCount,
    "部队列表",
  );
  check(Array.isArray(game.events) && game.events.length <= 200, "事件列表");
  const playerCount = game.players.length,
    round = game.round;
  const playerIndex = (value: unknown): value is number =>
    count(value) && value < playerCount;
  const owner = (value: unknown): boolean =>
    value === null || playerIndex(value);
  check(
    playerIndex(game.currentPlayer) && owner(game.winner),
    "当前文明或胜者",
  );
  const players = game.players.map((value, id) => {
    const player = record(value, "文明");
    check(
      player.id === id &&
        text(player.civilization) &&
        civilizationIds.has(player.civilization) &&
        text(player.name),
      "文明标识",
    );
    check(
      typeof player.color === "string" && /^#[\da-f]{6}$/i.test(player.color),
      "势力颜色",
    );
    check(
      booleans(player, ["isAI", "eliminated"]) &&
        count(player.resources) &&
        (player.allowOverspend === undefined ||
          (typeof player.allowOverspend === "boolean" && (options.quickMode === false || !player.allowOverspend))) &&
        count(player.score) &&
        count(player.bonusScore),
      "文明状态",
    );
    check(
      Array.isArray(player.technologies) &&
        player.technologies.every(
          (tech) => text(tech) && TECH_BY_ID.has(tech),
        ) &&
        new Set(player.technologies).size === player.technologies.length,
      "科技",
    );
    check(
      indices(player.explored, tileCount) && indices(player.visible, tileCount),
      "视野",
    );
    const explored = new Set(player.explored);
    check(
      player.visible.every((tileId) => explored.has(tileId)),
      "已探索区域",
    );
    for (const field of ["peaceWith", "peaceOffers", "embassies", "metPlayers"])
      check(
        indices(player[field], playerCount) &&
          !(player[field] as number[]).includes(id),
        "外交关系",
      );
    if (player.relations !== undefined) {
      for (const [key, value] of Object.entries(record(player.relations, "外交记忆"))) {
        const other = Number(key);
        const entry = record(value, "外交记忆");
        check(entry.sharesVision === undefined || typeof entry.sharesVision === "boolean", "视野共享");
        check(entry.passageClosed === undefined || typeof entry.passageClosed === "boolean", "通行权");
        check(playerIndex(other) && other !== id && key === String(other) &&
          count(entry.value) && entry.value <= 100 && count(entry.metRound, 1) && entry.metRound <= round,
        "外交记忆");
        for (const field of ["attackedOn", "capturedOn", "offeredOn", "declinedOn", "signedOn", "brokeOn", "embassyOn", "passageChangedOn", "visionWithdrawnOn"]) {
          const date = entry[field];
          check(date === undefined || (count(date, entry.metRound) && date <= round), "外交日期");
        }
      }
    }
    check(
      count(player.lastAttackRound) && player.lastAttackRound <= round,
      "攻击回合",
    );
    check(
      Array.isArray(player.builtMonuments) &&
        new Set(player.builtMonuments).size === player.builtMonuments.length &&
        player.builtMonuments.every(
          (id) =>
            owns(BUILDINGS, id) &&
            BUILDINGS[id as keyof typeof BUILDINGS].monument,
        ),
      "纪念碑",
    );
    check(
      player.unlockedMonuments === undefined ||
        (Array.isArray(player.unlockedMonuments) &&
          new Set(player.unlockedMonuments).size ===
            player.unlockedMonuments.length &&
          player.unlockedMonuments.every(
            (id) =>
              owns(BUILDINGS, id) &&
              BUILDINGS[id as keyof typeof BUILDINGS].monument,
          )),
      "纪念碑任务",
    );
    const stats = record(player.stats, "统计");
    check(
      ["kills", "citiesCaptured", "explored", "resourcesEarned"].every((key) =>
        count(stats[key]),
      ) && stats.explored === player.explored.length,
      "统计",
    );
    return player;
  });
  if (
    options.scenario === "story" ||
    (options.scenario === "fair" && options.civilization !== "neutral")
  )
    check(
      players[0].civilization === options.civilization &&
        new Set(players.map((player) => player.civilization)).size ===
          playerCount &&
        players.every((player) => player.civilization !== "neutral"),
      "国家列表",
    );
  else if (options.scenario === "free")
    check(
      players[0].civilization === options.civilization &&
        players.slice(1).every(player => player.civilization === "neutral"),
      "国家列表",
    );
  else
    check(
      options.civilization === "neutral" && players.every((player) => player.civilization === "neutral"),
      "独立势力",
    );
  check(
    game.status !== "playing" ||
      (game.winner === null &&
        !players[game.currentPlayer].eliminated &&
        !players[0].eliminated),
    "进行中对局",
  );
  check(
    game.status !== "finished" ||
      game.winner === null ||
      !players[game.winner as number].eliminated,
    "胜者",
  );
  // Rebuild shared cells before normalizing retired buildings on the main
  // board. Both snapshots must independently account for the old facilities.
  const undo = includeUndo
    ? readTurnUndo({ currentPlayer: game.currentPlayer, round, options, tiles: game.tiles }, envelope.undo)
    : null;
  const retiredMills = new Set<number>();
  const tiles = game.tiles.map((value, id) => {
    const tile = record(value, "地块");
    check(
      tile.id === id &&
        tile.x === id % size &&
        tile.y === Math.floor(id / size),
      "地块坐标",
    );
    check(
      oneOf(tile.terrain, terrains) &&
        (tile.resource === null || oneOf(tile.resource, resources)),
      "地形或资源",
    );
    // Shared by archived games, editor drafts and the optional undo checkpoint.
    if (tile.building === "market") tile.building = "town";
    if (tile.building === "windmill") tile.building = "granary";
    if (tile.building === "forge") tile.building = "factory";
    // Retire the old mill in place. Roads and past city growth stay intact.
    if (tile.building === "sawmill") {
      check(tile.terrain === "plain" && tile.cityId === null && !tile.lighthouse && !tile.ruin && tile.resource === null, "旧锯木厂");
      retiredMills.add(id);
      tile.building = null;
      delete tile.builtTurn;
      delete tile.buildingLevel;
    }
    if (!Object.hasOwn(tile, "terrainVariant")) tile.terrainVariant = DEFAULT_TERRAIN_VARIANT;
    check(text(tile.terrainVariant) && getNation(tile.terrainVariant), "地块资产变体");
    check(
      owner(tile.owner) &&
        (tile.cityId === null || text(tile.cityId)) &&
        (tile.building === null || owns(BUILDINGS, tile.building)),
      "地块归属或建筑",
    );
    check(
      booleans(tile, ["road", "ruin"]) &&
        (tile.roadBuilder === undefined || (tile.road && playerIndex(tile.roadBuilder))) &&
        (tile.lighthouse === undefined || typeof tile.lighthouse === "boolean"),
      "道路或遗迹",
    );
    check(
      tile.building === "lumberHut"
        ? tile.terrain === "forest" && tile.cityId === null && !tile.lighthouse &&
          !tile.ruin && tile.resource === null &&
          (tile.loggingTurns === undefined || (count(tile.loggingTurns) && tile.loggingTurns < LOGGING_YIELDS.length))
        : tile.loggingTurns === undefined,
      "伐木场",
    );
    check(
      (tile.builtTurn === undefined ||
        (count(tile.builtTurn) && tile.builtTurn <= round)) &&
        (tile.buildingLevel === undefined || count(tile.buildingLevel)) &&
        (tile.bridgeDevelopment === undefined || (tile.building === "bridge" && tile.bridgeDevelopment === true)) &&
        (tile.bridgeAxis === undefined || (tile.building === "bridge" && oneOf(tile.bridgeAxis, bridgeAxes))),
      "建筑状态",
    );
    return tile;
  });
  const citiesById = new Map<string, Record<string, unknown>>(),
    territoryOwners = new Map<number, string>(),
    capitals = new Set<number>();
  const cityCounts = Array<number>(playerCount).fill(0);
  game.cities.forEach((value) => {
    const city = record(value, "城市");
    check(
      text(city.id) &&
        !citiesById.has(city.id) &&
        text(city.name) &&
        position(city, size),
      "城市标识或坐标",
    );
    check(owner(city.owner) && owner(city.capitalOf), "城市归属");
    if (city.training !== undefined) {
      const order = record(city.training, "城市训练");
      check(
        options.quickMode === false && city.owner !== null &&
          owns(UNITS, order.unitType) && UNITS[order.unitType as UnitType].trainable &&
          count(order.readyRound, 2),
        "城市训练",
      );
      check(
        (order.orderedRound === undefined && order.paidStars === undefined && order.readyRound <= round + 1) ||
          (count(order.orderedRound, 1) && order.orderedRound <= round &&
            order.readyRound > order.orderedRound && count(order.paidStars) &&
            (!game.tides || validTideOrder(order.paidStars, UNITS[order.unitType as UnitType].cost))),
        "城市训练",
      );
    }
    check(
      count(city.level, 1) &&
        integer(city.population) &&
        ["incomeBonus", "defenseBonus", "pendingRewards", "parks"].every(
          (key) => count(city[key]),
        ) &&
        booleans(city, ["connected", "borderExpanded"]),
      "城市发展",
    );
    check(
      Array.isArray(city.pendingRewardLevels) &&
        city.pendingRewardLevels.length === city.pendingRewards &&
        city.pendingRewardLevels.every(
          (level, i, queue) => count(level, 2) && level <= (city.level as number) && (!i || level > queue[i - 1]),
        ),
      "城市奖励",
    );
    if (city.claimedRewards !== undefined) {
      const settled = city.pendingRewardLevels.length ? city.pendingRewardLevels[0] - 1 : city.level;
      check(validClaimedRewards(city.claimedRewards, settled), "城市领奖记录");
    }
    check(
      city.infiltratedRound === null ||
        (count(city.infiltratedRound) && city.infiltratedRound <= round),
      "渗透回合",
    );
    check(indices(city.territory, tileCount), "城市领土");
    const center = (city.y as number) * size + (city.x as number);
    check(
      tiles[center].cityId === city.id && tiles[center].owner === city.owner,
      "城市中心",
    );
    check(
      city.owner === null
        ? city.territory.length === 0
        : city.territory.includes(center),
      "城市领土",
    );
    for (const tileId of city.territory) {
      check(
        !territoryOwners.has(tileId) &&
          tiles[tileId].owner === city.owner &&
          (tiles[tileId].cityId === null || tiles[tileId].cityId === city.id),
        "城市领土关联",
      );
      territoryOwners.set(tileId, city.id);
    }
    if (city.capitalOf !== null) {
      check(!capitals.has(city.capitalOf as number), "首都");
      capitals.add(city.capitalOf as number);
    }
    if (city.owner !== null) cityCounts[city.owner as number]++;
    citiesById.set(city.id, city);
  });
  for (const tile of tiles) {
    check(
      tile.cityId === null || citiesById.has(tile.cityId as string),
      "地块城市关联",
    );
    if (tile.cityId !== null) {
      const city = citiesById.get(tile.cityId as string)!;
      check(city.x === tile.x && city.y === tile.y, "城市位置关联");
    }
    check(
      tile.owner === null || territoryOwners.has(tile.id as number),
      "领土归属",
    );
  }
  players.forEach((player, id) =>
    check(player.eliminated === (cityCounts[id] === 0), "文明存续状态"),
  );
  const unitIds = new Set<string>(),
    occupied = new Set<number>();
  for (const value of game.units) {
    const unit = record(value, "部队");
    check(
      text(unit.id) && !unitIds.has(unit.id) && position(unit, size),
      "部队标识或坐标",
    );
    check(
      playerIndex(unit.owner) &&
        !players[unit.owner].eliminated &&
        owns(UNITS, unit.type),
      "部队归属或兵种",
    );
    check(
      count(unit.maxHp, 1) &&
        unit.maxHp <= 100 &&
        count(unit.hp, 1) &&
        unit.hp <= unit.maxHp &&
        count(unit.kills) &&
        booleans(unit, [
          "veteran",
          "moved",
          "attacked",
          "escapeUsed",
          "hidden",
          "hiddenAtTurnStart",
        ]),
      "部队生命或行动",
    );
    check(unit.deployedRound === undefined || (count(unit.deployedRound, 1) && unit.deployedRound <= round), "单位出场回合");
    check(
      unit.upkeep === undefined ||
        (oneOf(unit.upkeep, ["suspended", "reactivation"]) && options.quickMode === false),
      "部队维护状态",
    );
    // Earlier slow-mode saves could suspend special units that now have no upkeep.
    if (unit.upkeep && !getUnitUpkeep({ options: { quickMode: false } }, { type: unit.type as UnitType })) {
      delete unit.upkeep;
      delete unit.upkeepTransferRound;
    }
    check(
      unit.upkeepTransferRound === undefined ||
        (unit.upkeep === "suspended" && count(unit.upkeepTransferRound, 1) && unit.upkeepTransferRound <= round),
      "部队维护状态",
    );
    check(
      unit.independent === undefined || typeof unit.independent === "boolean",
      "独立部队",
    );
    check(
      unit.homeCityId === "" ||
        (text(unit.homeCityId) && citiesById.has(unit.homeCityId)),
      "部队所属城市",
    );
    check(
      unit.capturedTurn === null ||
        (count(unit.capturedTurn) && unit.capturedTurn <= round),
      "围城回合",
    );
    if (unit.carried !== undefined) {
      const carried = record(unit.carried, "运输乘员");
      check(carried.heroId === undefined && carried.companionId === undefined, "故事人物");
      check(
        owns(UNITS, carried.type) &&
          count(carried.maxHp, 1) &&
          carried.maxHp <= 100 &&
          typeof carried.veteran === "boolean" &&
          count(carried.kills),
        "运输乘员",
      );
      check(
        !UNITS[carried.type as keyof typeof UNITS].skills.includes("water"),
        "运输乘员兵种",
      );
    }
    const tileId = (unit.y as number) * size + (unit.x as number);
    if (unit.navalTraining !== undefined) {
      const order = record(unit.navalTraining, "舰船改装");
      check(
        options.quickMode === false && unit.type === "raft" &&
          oneOf(order.unitType, NAVAL_UPGRADES) && count(order.orderedRound, 1) && order.orderedRound <= round &&
          count(order.readyRound, 2) && order.readyRound > order.orderedRound &&
          count(order.paidStars) &&
          (game.tides ? validTideOrder(order.paidStars, UNITS[order.unitType as NavalUpgradeType].cost) :
            order.paidStars <= UNITS[order.unitType as NavalUpgradeType].cost),
        "舰船改装",
      );
    }
    check(!occupied.has(tileId), "部队占位");
    const generatedId = /^unit-(\d+)$/.exec(unit.id);
    check(!generatedId || Number(generatedId[1]) < game.nextId, "部队序号");
    occupied.add(tileId);
    unitIds.add(unit.id);
  }
  const eventIds = new Set<number>();
  for (const value of game.events) {
    const event = record(value, "事件");
    check(
      count(event.id, 1) &&
        event.id < game.nextId &&
        !eventIds.has(event.id) &&
        oneOf(event.type, eventTypes) &&
        text(event.message) &&
        playerIndex(event.player),
      "事件标识",
    );
    check(
      (event.at === undefined || position(event.at, size)) &&
        (event.from === undefined || position(event.from, size)),
      "事件坐标",
    );
    check(
      (event.unitId === undefined || text(event.unitId)) &&
        (event.damage === undefined || count(event.damage)),
      "事件内容",
    );
    if (event.notice !== undefined) {
      const notice = record(event.notice, "事件提示");
      check(
        text(notice.title) && text(notice.message) &&
        (notice.nationId === undefined ||
          (text(notice.nationId) && notice.nationId !== "neutral" && civilizationIds.has(notice.nationId))),
        "事件提示",
      );
    }
    if (event.combat !== undefined) {
      const hit = record(event.combat, "战斗记录");
      check(event.type === "attack" && !!event.at && !!event.from &&
        oneOf(hit.kind, ["strike", "counter", "splash", "stomp"]) &&
        owns(UNITS, hit.weapon) && text(hit.targetId) &&
        (hit.volleyId === undefined || (count(hit.volleyId, 1) && hit.volleyId <= event.id)) &&
        booleans(hit, ["originVisible", "targetVisible", "lethal"]), "战斗记录");
    }
    eventIds.add(event.id);
  }
  const state = game as unknown as GameState;
  check(isValidCampaign(state), "故事进度");
  migrateCityRewards(state);
  // A unilateral contact in an earlier save could deliver an offer without
  // ever making the sender selectable. Restore the channel without a new gift.
  for (const p of state.players) {
    p.peaceOffers = p.peaceOffers.filter(other => !p.eliminated && !state.players[other].eliminated);
    for (const q of state.players) if (!p.metPlayers.includes(q.id) &&
      (p.peaceOffers.includes(q.id) || q.embassies.includes(p.id))) p.metPlayers.push(q.id);
  }
  const characters = new Set<string>();
  for (const unit of state.units) {
    const id = unit.heroId;
    if (unit.companionId !== undefined) {
      check(id === "myoukin" && unit.companionId === "oriha" && !characters.has("oriha"), "故事人物");
      characters.add("oriha");
    }
    if (id === undefined) continue;
    check(state.story && owns(HEROES, id) && !characters.has(id) &&
      HEROES[id].nation === state.players[unit.owner].civilization &&
      unit.independent && !unit.veteran && !unit.upkeep && !unit.navalTraining &&
      !unit.hidden && !unit.hiddenAtTurnStart && unit.maxHp === UNITS[HEROES[id].type].hp &&
      (unit.carried ? unit.type === "raft" && !unit.carried.veteran &&
          unit.carried.maxHp === unit.maxHp && unit.carried.type === HEROES[id].type
        : unit.type === HEROES[id].type), "故事人物");
    characters.add(id);
  }
  check(validTides(state), "潮汐进度");
  migrateCityLinks(state, retiredMills);
  // A chapter may have started with ports only. Preserve the old facility
  // count without changing either the works or the port baseline.
  if (state.story && retiredMills.size) {
    check(state.story.mandates.every(row => row.baseline.retiredMills === undefined), "故事进度");
    for (const id of retiredMills) {
      const { owner } = state.tiles[id];
      if (owner === null) continue;
      const { baseline, decisions } = state.story.mandates[owner];
      if (decisions.length === 1 || decisions.length === 2)
        baseline.retiredMills = (baseline.retiredMills ?? 0) + 1;
    }
  }
  if (state.story) mergeStoryCompanions(state);
  // Old saves used the entire chart as sight. Preserve the exact survey
  // (including unopened lighthouses) and derive contacts from current sources.
  const sight = sightByPlayer(state);
  for (const player of state.players) {
    // Only migrate Nosta's former default. Preserve all custom save colours.
    if (player.civilization === "nosta" && player.color.toLowerCase() === "#ffbc21")
      player.color = getNation("nosta")!.color;
    player.visible = sight[player.id];
    if (player.explored.length === state.tiles.length) continue;
    const known = new Set(player.explored);
    player.visible = player.visible.filter(id => known.has(id));
  }
  return { game: state, pendingNotices: envelope.pendingNotices, undo };
}

// Older saves offered a fixed pair at each level. The permanent choice of
// each pair left a flag, so its absence identifies the consumable reward.
// Skip pre-built levels and levels still waiting for the player's choice.
function migrateCityRewards(state: GameState) {
  for (const city of state.cities) {
    if (city.claimedRewards !== undefined) continue;
    city.claimedRewards = [];
    const settled = city.pendingRewardLevels.length ? city.pendingRewardLevels[0] - 1 : city.level;
    if (settled < 2) continue;
    let start = 1;
    if (state.options.scenario === "story") {
      if (!state.story) continue; // Editor drafts have no upgrade history.
      start = Object.values(STORY_OPENINGS).find(o => Object.hasOwn(o.cities, city.name))?.cities[city.name] ?? 1;
    } else if (city.capitalOf !== null) {
      const origin = state.players[city.capitalOf];
      start = getNation(origin.civilization)?.opening.cityLevel ?? openingProfile(state.options, origin.id).cityLevel;
    }
    if (start < 2 && settled >= 2) city.claimedRewards.push(city.incomeBonus ? "income" : "explore");
    if (start < 3 && settled >= 3) city.claimedRewards.push(city.defenseBonus ? "defense" : "resources");
    if (start < 4 && settled >= 4) city.claimedRewards.push(city.borderExpanded ? "territory" : "population");
  }
}

// The two survivors may have spent different actions or boarded different
// ships. Keep Myoukin's position and transport without resetting either turn.
function mergeStoryCompanions(state: GameState) {
  const primary = state.units.find(u => u.heroId === "myoukin");
  const companion = state.units.find(u => u.heroId === "oriha");
  if (!primary || !companion) return;
  primary.companionId = "oriha";
  primary.hp = Math.min(primary.hp, companion.hp);
  primary.moved ||= companion.moved;
  primary.attacked ||= companion.attacked;
  primary.escapeUsed ||= companion.escapeUsed;
  state.units = state.units.filter(u => u !== companion);

  // Keep the old army's score once, without counting two active units.
  const player = state.players[primary.owner];
  player.bonusScore += UNITS[companion.carried?.type ?? companion.type].cost * 5;
  const tile = state.tiles[companion.y * state.options.size + companion.x];
  if (holdsRoad(state, tile, companion)) updateConnections(state);
  for (const p of state.players) {
    p.score = getScore(state, p.id);
    check(count(p.score) && count(p.bonusScore), "玩家分数");
  }
}

// Earlier campaigns excluded weak districts from the starting totals of a
// mission. Include them on both sides of its progress calculation on import.
function migrateCityLinks(state: GameState, retiredMills: Set<number>) {
  const story = state.story;
  if (story && "controlLog" in story) delete story.controlLog;
  if (story && "roadTax" in story) delete story.roadTax;
  const cuts = roadCuts(state);
  const levels = state.cities.reduce((sum, c) => sum + c.level, 0);
  let changed = false;
  for (const city of state.cities) {
    if ("connectionRewarded" in city) delete city.connectionRewarded;
    const legacy = "control" in city ? city.control : undefined;
    if ("control" in city) delete city.control;
    if (city.owner === null) continue;
    const cut = cuts.has(city.id);
    // Old saves kept the bonus throughout an occupation. Removing the link
    // now makes reloading idempotent, including while the road stays blocked.
    if (city.connected && cut) {
      const capital = state.cities.find(c => c.owner === city.owner && c.capitalOf === city.owner);
      if (capital) capital.population--;
      city.population--;
      city.connected = false;
      changed = true;
    }
    if (!story || !legacy || typeof legacy !== "object" || !("value" in legacy) || typeof legacy.value !== "number") continue;
    if (legacy.value >= 30 && !cut && !isCityUnderSiege(state, city)) continue;
    const { baseline, decisions } = story.mandates[city.owner];
    if (decisions.length !== 1 && decisions.length !== 2) continue;
    baseline.levels = Math.min(levels, baseline.levels + city.level);
    if (city.connected && baseline.links < state.cities.length) baseline.links++;
    for (const id of city.territory) {
      retiredMills.delete(id); // This district did not contribute to the old mission.
      const tile = state.tiles[id];
      if (tile.owner !== city.owner || !tile.building) continue;
      if (baseline.works < state.tiles.length) baseline.works++;
      if (tile.building === "port" && baseline.ports < baseline.works) baseline.ports++;
    }
  }
  if (changed) for (const p of state.players) p.score = getScore(state, p.id);
}
