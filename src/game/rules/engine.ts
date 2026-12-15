import {
  BUILDINGS,
  DEFAULT_OPTIONS,
  DEFAULT_MAP_SETTINGS,
  NAVAL_UPGRADES,
  NEUTRAL_NAMES,
  OPENING_PROFILES,
  opponentLimit,
  PLAYER_COLORS,
  TECHNOLOGIES,
  UNITS,
  VETERAN_KILLS_REQUIRED,
} from "../data/config";
import { bridgeAxes, bridgeBanksAt } from "../map/bridgeBanks";
import { distance, generateMap, isWater, neighbors } from "../map/generate";
import { openingNations } from "../map/openingNations";
import { hashSeed, seededRandom } from "../map/random";
import { capitalNetwork } from "./waterConnections";
import { isUnitVisible, sightByPlayer } from "./sight";
import { advanceRelations, initializeContacts, recordHostility, remember } from "./relations";
export { getUnitVision, isUnitVisible } from "./sight";
import { roadOccupier } from "./roadAccess";
import { cityTax, getCityIncome, getBuildingLevel, getCityCapacity, getCityUnitCount, populationNeeded } from "./cityEconomy";
import { cityRates } from "./cityRates";
export { getCityCapacity, getCityUnitCount, populationNeeded } from "./cityEconomy";
export { getCityStats } from "./cityStats";
export { cityRates, CITY_RATES } from "./cityRates";
export { getBuildingLevel, getCityIncome, isCityUnderSiege } from "./cityEconomy";
import { blockedRoads } from "../story/roadCuts";
import { advanceCampaign, applyCampaignChoice, createCampaign, getCampaignIncome, validateCampaignChoice } from "../story/campaign";
import { getHeroDiscount, getHeroIncome, getHeroUnitName, heroDefense, heroMoveBonus, restoreAllies } from "../story/heroes";
import { settleStory } from "../story/opening";
import { STORY_SIZE } from "../map/story";
import { getNation, type NationOpening } from "../../nations/registry";
import type {
  Action,
  ActionResult,
  BuildingId,
  City,
  CombatPreview,
  GameEvent,
  GameOptions,
  GameState,
  MonumentId,
  NavalUpgradeType,
  Player,
  PopulationGain,
  PopulationSource,
  Position,
  Reward,
  Tile,
  Unit,
  UnitSkill,
  UnitType,
} from "../types";
export const tileAt = (s: GameState, p: Position): Tile =>
  s.tiles[p.y * s.options.size + p.x];
export const unitAt = (s: GameState, p: Position): Unit | undefined =>
  s.units.find((u) => u.x === p.x && u.y === p.y);
export const cityAt = (s: GameState, p: Position): City | undefined =>
  s.cities.find((c) => c.x === p.x && c.y === p.y);
export const hasTech = (p: Player, id: string): boolean =>
  p.technologies.includes(id);
const skill = (u: Pick<Unit, "type">, id: UnitSkill): boolean =>
  UNITS[u.type].skills.includes(id);
export const getPlayerColor = (s: GameState, id: number): string =>
  s.players[id]?.color ?? "#aaa";
export const getTrainingCost = (
  _s: GameState,
  _id: number,
  type: UnitType,
): number => UNITS[type].cost;

const techTiers = new Map(TECHNOLOGIES.map(({ id, tier }) => [id, tier]));
type SpeedRules = { options: Pick<GameOptions, "quickMode"> };

function unitProductionTier(type: UnitType): number {
  const unit = UNITS[type];
  return unit.tech && (unit.trainable || NAVAL_UPGRADES.some((navy) => navy === type))
    ? techTiers.get(unit.tech) ?? 0 : 0;
}

export function getUnitTrainingRounds(s: SpeedRules, type: UnitType): number {
  return s.options.quickMode === false ? unitProductionTier(type) : 0;
}

export const getTrainingRounds = (
  s: GameState,
  _city: City,
  type: UnitType,
): number => getUnitTrainingRounds(s, type);

export function canCancelTraining(s: GameState, city: City): boolean {
  return s.options.quickMode === false && s.status === "playing" && city.owner === s.currentPlayer &&
    !!city.training;
}

export function canEditTraining(s: GameState, city: City): boolean {
  const order = city.training;
  // Legacy delayed orders took one round and did not store their placement round.
  return !!order && canCancelTraining(s, city) && (order.orderedRound ?? order.readyRound - 1) === s.round;
}

function proratedTrainingRefund(
  round: number,
  order: { readyRound: number; orderedRound?: number },
  paidStars: number,
): number {
  const duration = Math.max(1, order.readyRound - (order.orderedRound ?? order.readyRound - 1));
  const remaining = Math.max(0, Math.min(duration, order.readyRound - round));
  return Math.floor(paidStars * remaining / duration);
}

export function getTrainingRefund(s: GameState, city: City): number {
  const order = city.training;
  if (!order || city.owner === null) return 0;
  return proratedTrainingRefund(s.round, order, order.paidStars ?? getTrainingCost(s, city.owner, order.unitType));
}

export function getTrainingOrderCost(s: GameState, city: City, type: UnitType): number {
  const refund = canEditTraining(s, city) ? getTrainingRefund(s, city) : 0;
  return getTrainingCost(s, city.owner ?? s.currentPlayer, type) - refund;
}

export function canCancelNavalUpgrade(s: GameState, unit: Unit): boolean {
  return s.options.quickMode === false && s.status === "playing" && unit.owner === s.currentPlayer &&
    unit.type === "raft" && !unit.upkeep && !!unit.navalTraining;
}

export function canEditNavalUpgrade(s: GameState, unit: Unit): boolean {
  return canCancelNavalUpgrade(s, unit) && unit.navalTraining?.orderedRound === s.round;
}

export function getNavalUpgradeRefund(s: GameState, unit: Unit): number {
  const order = unit.navalTraining;
  return order ? proratedTrainingRefund(s.round, order, order.paidStars) : 0;
}

export function getNavalUpgradeOrderCost(s: GameState, unit: Unit, type: NavalUpgradeType): number {
  return UNITS[type].cost - (canEditNavalUpgrade(s, unit) ? getNavalUpgradeRefund(s, unit) : 0);
}

export function getUnitUpkeep(
  s: SpeedRules,
  unit: Pick<Unit, "type" | "heroId">,
): number {
  if (unit.heroId || s.options.quickMode !== false) return 0;
  // Research tier already determines the wait. Fielding a specialist in
  // place of a militia unit should not multiply the recurring expense.
  return UNITS[unit.type].trainable || NAVAL_UPGRADES.some(type => unit.type === type) ? 1 : 0;
}

/** Increase in the recurring bill once all existing orders have arrived.
 * This is a forecast, never a second deduction from spendable stars. */
export function getPendingUpkeep(s: GameState, playerId: number): number {
  if (s.options.quickMode !== false) return 0;
  let extra = 0;
  for (const city of s.cities) {
    if (city.owner === playerId && city.training)
      extra += getUnitUpkeep(s, { type: city.training.unitType });
  }
  for (const unit of s.units) {
    if (unit.owner === playerId && unit.navalTraining)
      extra += getUnitUpkeep(s, { type: unit.navalTraining.unitType }) - getUnitUpkeep(s, unit);
  }
  return extra;
}

export function getActiveUpkeep(s: GameState, playerId: number): number {
  if (s.options.quickMode !== false) return 0;
  return s.units.reduce((total, unit) =>
    unit.owner === playerId && !unit.upkeep ? total + getUnitUpkeep(s, unit) : total, 0);
}

export function getSpendableStars(s: GameState, playerId: number): number {
  const player = s.players[playerId];
  if (!player) return 0;
  return player.allowOverspend ? player.resources : Math.max(0, player.resources - getActiveUpkeep(s, playerId));
}

function cashRestriction(s: GameState, player: Player, cost: number, addedUpkeep = 0): string | null {
  if (cost <= 0 && addedUpkeep <= 0) return null;
  if (player.resources < cost) return "星星不足。";
  if (s.options.quickMode === false && !player.allowOverspend &&
    player.resources - cost < getActiveUpkeep(s, player.id) + addedUpkeep)
    return "可支配星星不足，需预留维护费。";
  return null;
}

export const getEmbassyCost = (_s: GameState, _id: number): number => 5;
export const getUnitMaxHp = (u: Unit): number => u.maxHp;
export const isAtPeace = (s: GameState, a: number, b: number): boolean =>
  s.players[a].peaceWith.includes(b);
export const getPendingUpgradeCity = (s: GameState, playerId = s.currentPlayer): City | undefined =>
  s.cities.find((city) => city.owner === playerId && city.pendingRewardLevels.length > 0);
export const getUpgradeRewards = (city: City): Reward[] => {
  const level = city.pendingRewardLevels[0];
  return !level
    ? []
    : level === 2
      ? ["income", "explore"]
      : level === 3
        ? ["resources", "defense"]
        : level === 4
          ? ["population", "territory"]
          : ["park", "giant"];
};
const event = (s: GameState, data: Omit<GameEvent, "id">): void => {
  s.events.push({ ...data, id: s.nextId++ });
  if (s.events.length > 80) s.events.shift();
};
function area(s: GameState, at: Position, radius: number): Tile[] {
  const result: Tile[] = [];
  for (
    let y = Math.max(0, at.y - radius);
    y <= Math.min(s.options.size - 1, at.y + radius);
    y++
  )
    for (
      let x = Math.max(0, at.x - radius);
      x <= Math.min(s.options.size - 1, at.x + radius);
      x++
    )
      result.push(s.tiles[y * s.options.size + x]);
  return result;
}
export function getVisibleResource(
  s: GameState,
  tile: Tile,
  viewer: number,
): Tile["resource"] {
  const r = tile.resource,
    p = s.players[viewer];
  return (r === "crop" && !hasTech(p, "organization")) ||
    (r === "ore" && !hasTech(p, "climbing")) ||
    (r === "starfish" && !hasTech(p, "fishing"))
    ? null
    : r;
}
function buildingPopulation(s: GameState, tile: Tile): number {
  if (!tile.building) return 0;
  const id = tile.building;
  return ["windmill", "sawmill", "forge"].includes(id)
    ? getBuildingLevel(s, tile) * (id === "forge" ? 2 : 1)
    : BUILDINGS[id].population;
}
export function getIncomeBreakdown(s: GameState, id: number) {
  const cities = s.cities
    .filter((c) => c.owner === id)
    .reduce((a, c) => a + cityTax(s, c), 0);
  let diplomacy = 0;
  for (const p of s.players)
    if (p.embassies.includes(id) || p.id === id) {
      const partners = p.id === id ? p.embassies : [p.id];
      for (const other of partners)
        if (!s.players[other].eliminated) diplomacy += isAtPeace(s, id, other) ? 4 : 2;
    }
  const campaign = getCampaignIncome(s, id), heroes = getHeroIncome(s, id);
  const total = Math.max(0, cities + diplomacy + campaign + heroes);
  return { cities, diplomacy, campaign, heroes, total };
}
export function getIncome(s: GameState, id: number): number {
  return getIncomeBreakdown(s, id).total;
}
export function getTechCost(s: GameState, id: number, techId: string): number {
  const t = TECHNOLOGIES.find((t) => t.id === techId);
  if (!t) return Infinity;
  const cost = t.tier * s.cities.filter(c => c.owner === id).length + 4;
  const full = hasTech(s.players[id], "philosophy") ? Math.ceil((cost * 2) / 3) : cost;
  return Math.max(1, full - getHeroDiscount(s, id, t.tier));
}
export function getScore(s: GameState, id: number): number {
  const p = s.players[id];
  let n =
    p.bonusScore +
    p.explored.length * 5 +
    p.technologies.reduce(
      (v, t) => v + (TECHNOLOGIES.find((d) => d.id === t)?.tier ?? 0) * 100,
      0,
    );
  for (const c of s.cities.filter((c) => c.owner === id))
    n += 100 + (c.level - 1) * 50 + c.population * 5 + c.parks * 250;
  for (const u of s.units.filter((u) => u.owner === id))
    n += UNITS[u.carried?.type ?? u.type].cost * 5;
  for (const t of s.tiles)
    if (t.owner === id) {
      n += 20;
      if (t.building && BUILDINGS[t.building].monument) n += 400;
      else if (t.building?.toLowerCase().includes("temple"))
        n += 100 * getBuildingLevel(s, t);
    }
  return n;
}
function claimTerritory(s: GameState, c: City, radius: number): void {
  if (c.owner === null) return;
  for (const t of area(s, c, radius)) {
    if (
      (t.owner !== null && t.owner !== c.owner) ||
      (t.cityId && t.cityId !== c.id) ||
      s.cities.some(
        (other) => other.id !== c.id && other.territory.includes(t.id),
      )
    )
      continue;
    t.owner = c.owner;
    if (!c.territory.includes(t.id)) c.territory.push(t.id);
  }
}
function addPopulation(s: GameState, c: City, amount: number): void {
  c.population += amount;
  while (c.population >= populationNeeded(c)) {
    c.population -= populationNeeded(c);
    c.level++;
    c.pendingRewards++;
    c.pendingRewardLevels.push(c.level);
    event(s, {
      type: "upgrade",
      player: c.owner!,
      at: { x: c.x, y: c.y },
      message: `${c.name}升至 ${c.level} 级，请选择奖励。`,
    });
  }
}
type AwardPopulation = (city: City, amount: number, source: PopulationSource) => void;

function populationAward(s: GameState, gains?: PopulationGain[]): AwardPopulation {
  return (city, amount, source) => {
    if (amount > 0 && city.owner !== null)
      gains?.push({ cityId: city.id, cityTileId: tileAt(s, city).id, amount, source });
    addPopulation(s, city, amount);
  };
}
function reveal(
  s: GameState,
  set: Set<number>,
  at: Position,
  radius: number,
): void {
  for (const t of area(s, at, radius)) set.add(t.id);
}
export function updateVisibility(s: GameState): void {
  const sight = sightByPlayer(s);
  for (const p of s.players) {
    p.visible = sight[p.id];
    if (p.explored.length === s.tiles.length) {
      p.stats.explored = s.tiles.length;
      continue;
    }
    const explored = new Set(p.explored);
    for (const id of p.visible) explored.add(id);
    // Expansion and diplomatic contact chart extra terrain only.
    for (const c of s.cities)
      if (c.owner === p.id && c.borderExpanded) reveal(s, explored, c, 2);
    if (hasTech(p, "diplomacy"))
      for (const c of s.cities)
        if (c.capitalOf !== null && p.metPlayers.includes(c.capitalOf))
          explored.add(tileAt(s, c).id);
    p.explored = [...explored].sort((a, b) => a - b);
    p.stats.explored = p.explored.length;
  }
}
function discover(s: GameState, before: GameState, award = populationAward(s)): void {
  for (const p of s.players) {
    const capital = s.cities.find(
      (c) => c.owner === p.id && c.capitalOf === p.id,
    );
    const previouslyExplored = before.players[p.id]?.explored ?? [];
    if (capital && p.explored.length > previouslyExplored.length) {
      const previous = new Set(previouslyExplored);
      for (const id of p.explored)
        if (s.tiles[id].lighthouse && !previous.has(id))
          award(capital, 1, { kind: "lighthouse", tileId: id });
    }
    for (const other of s.players) {
      if (
        other.id === p.id ||
        p.metPlayers.includes(other.id) ||
        other.eliminated
      )
        continue;
      if (
        p.peaceOffers.includes(other.id) || other.embassies.includes(p.id) ||
        s.units.some(
          (u) => u.owner === other.id && isUnitVisible(s, u, p.id),
        ) ||
        s.cities.some(
          (c) => c.owner === other.id && p.explored.includes(tileAt(s, c).id),
        )
      ) {
        p.metPlayers.push(other.id);
        remember(s, p.id, other.id);
        const gift = Math.min(
          12,
          3 * Math.max(1, Math.ceil(getScore(s, other.id) / 1000)),
        );
        p.resources += gift;
        const message = `初次接触${other.name}，获得 ${gift} 星。`;
        const nation = getNation(other.civilization);
        event(s, {
          type: "info",
          player: p.id,
          message,
          notice: {
            title: nation?.notices.firstContact.title ?? "初次接触",
            message: nation ? `${nation.notices.firstContact.message}\n\n${message}` : message,
            ...(nation && { nationId: nation.id }),
          },
        });
      }
    }
  }
}
function freshUnit(
  s: GameState,
  owner: number,
  type: UnitType,
  at: Position,
  homeCityId: string,
  ready = false,
): Unit {
  return {
    id: `unit-${s.nextId++}`,
    owner,
    type,
    x: at.x,
    y: at.y,
    hp: UNITS[type].hp,
    maxHp: UNITS[type].hp,
    kills: 0,
    veteran: false,
    moved: !ready,
    attacked: !ready,
    homeCityId,
    capturedTurn:
      tileAt(s, at).cityId && cityAt(s, at)?.owner !== owner ? s.round : null,
    escapeUsed: !ready,
    hidden: false,
    hiddenAtTurnStart: false,
    ...(type === "pirate"
      ? {
          carried: {
            type: "dagger" as const,
            maxHp: 10,
            veteran: false,
            kills: 0,
          },
        }
      : {}),
  };
}
// Anonymous fair configurations also back old deterministic seeds and test fixtures.
const anonymousFairDeposits: Record<string, NationOpening["fairDeposit"]> = {
  organization: { count: 2, terrain: "plain", resource: "fruit" },
  hunting: { count: 2, terrain: "forest", resource: "animal" },
  fishing: { count: 2, terrain: "shallow", resource: "fish" },
  farming: { count: 1, terrain: "plain", resource: "crop" },
};

export function createGame(input: GameOptions, setup: "play" | "editor" = "play"): GameState {
  const options: GameOptions = {
    ...DEFAULT_OPTIONS,
    ...input,
    mapSettings: { ...DEFAULT_MAP_SETTINGS, ...input.mapSettings },
    factionNames: input.factionNames ?? [],
    startingProfiles: input.startingProfiles ?? [],
    seed: input.seed?.trim() || "2026",
  };
  const roster = openingNations(options);
  const selectedNation = roster.at(0);
  options.civilization = selectedNation?.id ?? "neutral";
  const maxOpponents = selectedNation ? opponentLimit(options.scenario) : 10;
  options.aiCount =
    options.scenario === "story"
      ? maxOpponents
      : Math.min(maxOpponents, Math.max(1, Math.floor(options.aiCount)));
  options.size =
    options.scenario === "story"
      ? STORY_SIZE
      : Math.min(64, Math.max(12, Math.floor(options.size)));
  const customizableOpenings = options.scenario === "free" || !selectedNation;
  options.factionNames = customizableOpenings ? Array.from({ length: options.aiCount + 1 }, (_, id) =>
    roster[id] ? "" : (input.factionNames?.[id] ?? "").trim().slice(0, 20),
  ) : [];
  options.startingProfiles = customizableOpenings ? Array.from(
    { length: options.aiCount + 1 },
    (_, id) => {
      const profile = roster[id] ? undefined : input.startingProfiles?.[id];
      return profile !== undefined && OPENING_PROFILES.some((p) => p.id === profile)
        ? profile
        : "random";
    },
  ) : [];
  options.maxRounds =
    options.mode === "score" ? 30 : Math.max(30, options.maxRounds);
  const map = generateMap(options);
  const nations = roster.slice(0, options.aiCount + 1);
  const random = seededRandom(options.seed + ":names"),
    names = [...NEUTRAL_NAMES].sort(() => random() - 0.5);
  const openings = Array.from({ length: options.aiCount + 1 }, (_, id): NationOpening => {
    const nation = nations[id];
    if (nation) return nation.opening;
    const profile = OPENING_PROFILES.find((p) => p.id === options.startingProfiles[id]) ??
      OPENING_PROFILES[hashSeed(`${options.seed}:opening:${id}`) % OPENING_PROFILES.length];
    return {
      stars: profile.stars,
      technologies: profile.technology ? [profile.technology] : [],
      unit: profile.unit,
      cityLevel: profile.cityLevel,
      fairDeposit: anonymousFairDeposits[profile.id],
    };
  });
  const players: Player[] = Array.from(
    { length: options.aiCount + 1 },
    (_, id) => ({
      id,
      civilization: nations[id]?.id ?? "neutral",
      name: nations[id]?.name ?? (options.factionNames[id] || names[id]),
      color: nations[id]?.color ?? PLAYER_COLORS[id],
      isAI: id !== 0,
      resources: openings[id].stars,
      technologies: [...openings[id].technologies],
      explored: [],
      visible: [],
      eliminated: false,
      score: 0,
      peaceWith: [],
      peaceOffers: [],
      embassies: [],
      metPlayers: [],
      lastAttackRound: 0,
      builtMonuments: [],
      bonusScore: 0,
      stats: { kills: 0, citiesCaptured: 0, explored: 0, resourcesEarned: 0 },
    }),
  );
  const s: GameState = {
    version: 2,
    options,
    tiles: map.tiles,
    cities: [],
    units: [],
    players,
    round: 1,
    currentPlayer: 0,
    status: "playing",
    winner: null,
    events: [],
    nextId: 1,
  };
  const makeCity = (
    tileId: number,
    id: string,
    name: string,
    owner: number | null,
  ): City => {
    const tile = s.tiles[tileId];
    const c: City = {
      id,
      name,
      owner,
      capitalOf: owner,
      x: tile.x,
      y: tile.y,
      level: 1,
      population: 0,
      incomeBonus: 0,
      defenseBonus: 0,
      territory: [],
      pendingRewards: 0,
      pendingRewardLevels: [],
      connected: false,
      borderExpanded: false,
      parks: 0,
      infiltratedRound: null,
    };
    tile.cityId = id;
    tile.resource = null;
    tile.ruin = false;
    s.cities.push(c);
    if (owner !== null) claimTerritory(s, c, 1);
    return c;
  };
  map.starts.forEach((tileId, id) => {
    const c = makeCity(
      tileId,
      `capital-${id}`,
      map.storyCities?.find(c => c.tileId === tileId)?.name ?? nations[id]?.capital ?? `城市 ${String(id + 1).padStart(2, "0")}`,
      id,
    );
    const opening = openings[id];
    c.level = opening.cityLevel;
    s.units.push(freshUnit(s, id, opening.unit, c, c.id, true));
    const deposit = opening.fairDeposit;
    if (options.scenario !== "fair" || !deposit) return;
    if (options.mapType === "dryland" && (deposit.terrain === "shallow" || deposit.terrain === "deep")) return;
    const adjacent = neighbors(s.tiles, s.options.size, c).filter((t) => !t.cityId && !t.lighthouse);
    const candidates = [
      ...adjacent.filter((t) => t.terrain === deposit.terrain),
      ...adjacent.filter((t) => t.terrain !== deposit.terrain),
    ];
    for (const tile of candidates.slice(0, deposit.count)) {
      tile.terrain = deposit.terrain;
      tile.resource = deposit.resource;
    }
  });
  map.villages.forEach((tileId, i) => {
    const metadata = map.storyCities?.find((c) => c.tileId === tileId);
    makeCity(
      tileId,
      `village-${i}`,
      options.scenario === "story"
        ? (metadata?.name ?? `城市 ${i + 1}`)
        : `城市 ${String(options.aiCount + i + 2).padStart(2, "0")}`,
      null,
    );
  });
  if (options.scenario === "story") {
    // The factions start with a survey and know each other. This is opening
    // information, so it does not count as a fresh lighthouse or contact.
    const survey = s.tiles.map(tile => tile.id);
    for (const player of players) {
      player.explored = [...survey];
      player.stats.explored = survey.length;
      player.metPlayers = players.filter(other => other.id !== player.id).map(other => other.id);
    }
    if (setup === "play") {
      settleStory(s, claimTerritory, freshUnit);
      updateConnections(s, populationAward(s));
      s.story = createCampaign(s);
      // Equal starting scores make a score victory reward subsequent gains.
      const initial = players.map(p => getScore(s, p.id));
      const high = Math.max(...initial);
      for (const p of players) p.bonusScore = high - initial[p.id];
    }
    updateVisibility(s);
  } else {
    updateVisibility(s);
    for (const p of players) {
      p.explored = p.explored.filter((id) => !s.tiles[id].lighthouse);
      p.visible = p.visible.filter((id) => !s.tiles[id].lighthouse);
      p.stats.explored = p.explored.length;
    }
    const before = structuredClone(s);
    for (const player of before.players) player.explored = [];
    discover(s, before);
  }
  initializeContacts(s);
  players.forEach((p) => {
    p.score = getScore(s, p.id);
  });
  event(s, {
    type: "info",
    player: 0,
    message: "对局开始。",
  });
  return s;
}
export function getMovement(s: GameState, u: Unit): number {
  return UNITS[u.type].movement + heroMoveBonus(s, u, skill(u, "water"));
}

const roadTile = (t: Tile) => t.road || !!t.cityId || t.building === "bridge";

// Ground troops travel on the bridge deck. Ships stay in the channel.
function travelsByWater(unit: Unit, tile: Tile) {
  return isWater(tile) &&
    !(tile.owner !== null && tile.building === "bridge" && !skill(unit, "water"));
}

function hasRoadAccess(
  s: GameState,
  owner: number,
  from: Tile,
  to: Tile,
  occupancy?: ReadonlyMap<number, Unit>,
): boolean {
  if (!roadTile(from) || !roadTile(to)) return false;
  if (to.owner === null) return true;
  let controller = to.owner;
  if (!to.cityId) {
    // A held road grants both entry and the step off it. The destination's
    // actual garrison wins when both endpoints are held by different forces.
    controller = roadOccupier(s, to, owner, occupancy) ?? roadOccupier(s, from, owner, occupancy) ?? to.owner;
  }
  return controller === owner || isAtPeace(s, owner, controller);
}

export function movementCost(
  s: GameState,
  u: Unit,
  from: Tile,
  to: Tile,
  occupancy?: ReadonlyMap<number, Unit>,
): number {
  const p = s.players[u.owner];
  if (to.terrain === "mountain" && !hasTech(p, "climbing")) return Infinity;
  const targetCity = to.cityId
    ? s.cities.find((c) => c.id === to.cityId)
    : undefined;
  if (
    targetCity?.owner !== null &&
    targetCity?.owner !== undefined &&
    targetCity.owner !== u.owner &&
    (isAtPeace(s, u.owner, targetCity.owner) || skill(u, "infiltrate"))
  )
    return Infinity;
  if (skill(u, "water")) {
    if (!isWater(to) && to.building !== "bridge")
      return u.carried ? getMovement(s, u) : Infinity;
    if (to.terrain === "deep" && !hasTech(p, "sailing")) return Infinity;
    return 1;
  }
  if (isWater(to) && to.building !== "bridge") {
    if (
      to.building !== "port" ||
      (to.owner !== u.owner && !p.peaceWith.includes(to.owner ?? -1)) ||
      !hasTech(p, "fishing")
    )
      return Infinity;
    return getMovement(s, u);
  }
  if (skill(u, "creep")) return 1;
  if (hasRoadAccess(s, u.owner, from, to, occupancy)) return 0.5;
  return to.terrain === "forest" || to.terrain === "mountain"
    ? getMovement(s, u)
    : 1;
}
interface MovementSearch {
  start: number | null;
  reachable: number[];
  previous: Map<number, number>;
}

function movementIndex(s: GameState, player: Player) {
  return {
    known: player.explored.length === s.tiles.length ? undefined : new Set(player.explored),
    occupancy: new Map(s.units.map((unit) => [tileAt(s, unit).id, unit])),
  };
}

export function hasMovementAllowance(unit: Unit): boolean {
  return !unit.upkeep && !unit.navalTraining && (
    (!unit.moved && !unit.attacked) ||
    (unit.attacked && skill(unit, "escape") && !unit.escapeUsed)
  );
}

/** Shared weighted search for movement highlighting and animation routes. */
function searchMovement(
  s: GameState,
  u: Unit | undefined,
  enforceHidden: boolean,
  firstOnly = false,
  index?: ReturnType<typeof movementIndex>,
): MovementSearch {
  const previous = new Map<number, number>();
  const empty: MovementSearch = { start: null, reachable: [], previous };
  if (!u || u.owner !== s.currentPlayer || s.status !== "playing") return empty;
  if (!hasMovementAllowance(u)) return empty;
  const { known, occupancy } = index ?? movementIndex(s, s.players[u.owner]);
  const origin = tileAt(s, u);
  const afloat = travelsByWater(u, origin);
  const budget = getMovement(s, u),
    start = origin.id,
    costs = new Map([[start, 0]]),
    queue = [start],
    result = new Set<number>();
  while (queue.length) {
    queue.sort((a, b) => costs.get(a)! - costs.get(b)!);
    const id = queue.shift()!,
      from = s.tiles[id],
      spent = costs.get(id)!;
    if (
      id !== start &&
      (travelsByWater(u, from) !== afloat ||
        (!skill(u, "creep") &&
          neighbors(s.tiles, s.options.size, from).some((t) => {
            const e = occupancy.get(t.id);
            return (
              e &&
              e.owner !== u.owner &&
              !isAtPeace(s, u.owner, e.owner) &&
              (enforceHidden || isUnitVisible(s, e, u.owner))
            );
          })))
    )
      continue;
    for (const to of neighbors(s.tiles, s.options.size, from)) {
      if (known && !known.has(to.id)) continue;
      const occupant = occupancy.get(to.id);
      const friendly = occupant?.owner === u.owner;
      const occupied = occupant && (enforceHidden || isUnitVisible(s, occupant, u.owner));
      if (occupied && !friendly && !skill(u, "creep")) {
        // Treaty partners may pass a held road, never swap with its guard.
        if (skill(u, "water") || !roadTile(from) || !isAtPeace(s, u.owner, occupant.owner) ||
            roadOccupier(s, to, u.owner, occupancy) !== occupant.owner) continue;
      }
      const step = movementCost(s, u, from, to, occupancy);
      let cost = spent + step;
      if (
        Number.isFinite(step) &&
        spent < budget &&
        (to.terrain === "forest" ||
          to.terrain === "mountain" ||
          afloat !== travelsByWater(u, to)) &&
        step >= budget
      )
        cost = budget;
      if (cost > budget || cost >= (costs.get(to.id) ?? Infinity)) continue;
      costs.set(to.id, cost);
      previous.set(to.id, id);
      queue.push(to.id);
      // Occupancy does not stop a route through a friendly unit. Ending there
      // is a swap only if both participants can make the direct step.
      const canSwap = friendly && id === start && hasMovementAllowance(occupant) &&
        movementCost(s, occupant, to, origin, occupancy) <= getMovement(s, occupant);
      if (!occupied || canSwap) {
        if (firstOnly) return { start, reachable: [to.id], previous };
        result.add(to.id);
      }
    }
  }
  result.delete(start);
  return { start, reachable: [...result], previous };
}
export function getReachableTiles(
  s: GameState,
  unitId: string,
  enforceHidden = false,
): number[] {
  return searchMovement(s, s.units.find((u) => u.id === unitId), enforceHidden).reachable;
}
/** Lowest-cost legal route, including both endpoints. A same-tile move,
 * unreachable destination or unavailable unit has no route. Hidden obstacles
 * follow the same visibility convention as getReachableTiles. */
export function getMovementPath(
  s: GameState,
  unitId: string,
  to: number,
  enforceHidden = false,
): number[] {
  if (!Number.isInteger(to) || !s.tiles[to]) return [];
  const unit = s.units.find((u) => u.id === unitId);
  const { start, reachable, previous } = searchMovement(s, unit, enforceHidden);
  if (start === null || !reachable.includes(to)) return [];
  // A cheaper detour may reach this tile on the way elsewhere; a swap still
  // uses the direct step from the actual starting position.
  if (unitAt(s, s.tiles[to])?.owner === unit?.owner) return [start, to];
  const path = [to];
  let current = to;
  while (current !== start) {
    const parent = previous.get(current);
    if (parent === undefined) return [];
    path.push(parent);
    current = parent;
  }
  return path.reverse();
}
function hasTerrainDefense(p: Player, t: Tile): boolean {
  return (
    (t.terrain === "mountain" && hasTech(p, "climbing")) ||
    (t.terrain === "forest" && hasTech(p, "archery")) ||
    (isWater(t) && hasTech(p, "aquatism"))
  );
}
export function getTerrainDefense(s: GameState, u: Position & Pick<Unit, "type" | "owner">): number {
  const t = tileAt(s, u),
    p = s.players[u.owner],
    c = cityAt(s, u);
  const terrain = c?.owner === u.owner && skill(u, "fortify")
    ? (c.defenseBonus ? 4 : 1.5) : (hasTerrainDefense(p, t) ? 1.5 : 1);
  return terrain * heroDefense(s, u);
}
export function getAttackTargets(s: GameState, id: string): Unit[] {
  const u = s.units.find((u) => u.id === id);
  if (
    !u ||
    u.owner !== s.currentPlayer ||
    u.upkeep ||
    u.navalTraining ||
    u.attacked ||
    (u.moved && !skill(u, "dash")) ||
    UNITS[u.type].attack === 0 ||
    skill(u, "infiltrate") ||
    s.status !== "playing"
  )
    return [];
  return s.units.filter(
    (t) =>
      t.owner !== u.owner &&
      !isAtPeace(s, u.owner, t.owner) &&
      distance(u, t) <= UNITS[u.type].range &&
      isUnitVisible(s, t, u.owner),
  );
}
type Combatant = Pick<Unit, "type" | "hp" | "maxHp">;

/** The same integer rounding applies to real hits and hypothetical defenders.
 * A counter still requires range, sight, a surviving defender and the right skills. */
export function combatDamage(a: Combatant, d: Combatant, multiplier: number) {
  const ad = UNITS[a.type],
    dd = UNITS[d.type];
  // Cancel the common max-HP denominator before division so a true 3.5
  // cannot become 3.4999999999999996 before rounding a wounded unit's hit.
  const attack = ad.attack * a.hp * d.maxHp,
    defense = dd.defense * d.hp * a.maxHp * multiplier,
    total = attack + defense;
  return {
    damage: total ? Math.round((attack * ad.attack * 4.5) / total) : 0,
    counter: total ? Math.round((defense * dd.defense * 4.5) / total) : 0,
  };
}
function combat(
  s: GameState,
  a: Unit,
  d: Unit,
): { damage: number; retaliation: number } {
  const { damage, counter } = combatDamage(a, d, getTerrainDefense(s, d));
  const retaliation =
    d.hp > damage &&
    !d.upkeep &&
    distance(a, d) <= UNITS[d.type].range &&
    !skill(d, "stiff") &&
    !skill(a, "surprise") &&
    isUnitVisible(s, a, d.owner)
      ? counter
      : 0;
  return { damage, retaliation };
}
function applyDamage(target: Unit, damage: number): number {
  const lostHp = Math.min(target.hp, damage);
  target.hp -= lostHp;
  return lostHp;
}
export function previewCombat(
  s: GameState,
  id: string,
  targetId: string,
): CombatPreview {
  const a = s.units.find((u) => u.id === id),
    d = s.units.find((u) => u.id === targetId);
  if (!a || !d || !getAttackTargets(s, id).some((u) => u.id === targetId))
    return { damage: 0, retaliation: 0, canAttack: false };
  const result = combat(s, a, d);
  return {
    damage: Math.min(d.hp, result.damage),
    retaliation: Math.min(a.hp, result.retaliation),
    canAttack: true,
  };
}
function monumentReady(s: GameState, p: Player, id: MonumentId): boolean {
  if (p.builtMonuments.includes(id)) return false;
  if (p.unlockedMonuments?.includes(id)) return true;
  switch (id) {
    case "altarOfPeace":
      return hasTech(p, "meditation") && s.round - p.lastAttackRound >= 5;
    case "emperorTomb":
      return hasTech(p, "trade") && p.resources >= 100;
    case "eyeOfGod":
      return (
        s.tiles.some((t) => t.lighthouse) &&
        s.tiles
          .filter((t) => t.lighthouse)
          .every((t) => p.explored.includes(t.id))
      );
    case "gateOfPower":
      return p.stats.kills >= 10;
    case "grandBazaar":
      return (
        s.cities.filter((c) => c.owner === p.id && c.connected).length >= 5
      );
    case "parkOfFortune":
      return s.cities.some((c) => c.owner === p.id && c.level >= 5);
    case "towerOfWisdom":
      return p.technologies.length === TECHNOLOGIES.length;
  }
}
function cityOfTile(s: GameState, id: number): City | undefined {
  return s.cities.find((c) => c.territory.includes(id));
}
function bridgeConstructionAxis(s: GameState, tile: Tile, player: Player) {
  return bridgeAxes.find((axis) => bridgeBanksAt(s.tiles, s.options.size, tile, axis)
    .every((bank) => bank && !isWater(bank) && player.explored.includes(bank.id)));
}
function canPlaceBuilding(
  s: GameState,
  t: Tile | undefined,
  id: BuildingId,
  p: Player,
  preview = false,
): boolean {
  const d = BUILDINGS[id];
  if (
    !t ||
    !d ||
    t.owner !== p.id ||
    t.cityId ||
    t.ruin ||
    t.building ||
    !p.explored.includes(t.id) ||
    (d.tech && !hasTech(p, d.tech)) ||
    !d.terrain.includes(t.terrain)
  )
    return false;
  const occupant = unitAt(s, t);
  if (occupant && occupant.owner !== p.id && (!preview || isUnitVisible(s, occupant, p.id))) return false;
  if (d.resource && d.resource !== t.resource) return false;
  const c = cityOfTile(s, t.id);
  if (!c) return false;
  if (d.unique && c.territory.some((i) => s.tiles[i].building === id))
    return false;
  if (d.monument && !monumentReady(s, p, id as MonumentId)) return false;
  const adjacent = neighbors(s.tiles, s.options.size, t).filter(
    (n) => n.owner === p.id,
  );
  if (id === "port" && !adjacent.some((n) => !isWater(n))) return false;
  if (id === "bridge" && !bridgeConstructionAxis(s, t, p)) return false;
  const need =
    id === "windmill"
      ? "farm"
      : id === "sawmill"
        ? "lumberHut"
        : id === "forge"
          ? "mine"
          : null;
  if (need && !adjacent.some((t) => t.building === need)) return false;
  if (
    id === "market" &&
    !adjacent.some((t) =>
      ["windmill", "sawmill", "forge"].includes(t.building ?? ""),
    )
  )
    return false;
  return true;
}

function buildRestriction(s: GameState, tileId: number, id: BuildingId): string | null {
  const p = s.players[s.currentPlayer];
  const cost = BUILDINGS[id]?.cost;
  if (cost === undefined || !canPlaceBuilding(s, s.tiles[tileId], id, p))
    return "不符合建筑地形、相邻建筑、科技或任务要求。";
  return cashRestriction(s, p, cost);
}

export const canBuild = (s: GameState, tileId: number, id: BuildingId): boolean =>
  buildRestriction(s, tileId, id) === null;

const harvestRequirements = "采集需要对应科技、2 星与己方领土。";

function harvestRestriction(s: GameState, tile: Tile | undefined, player: Player, preview = false): string | null {
  if (!tile || !player.explored.includes(tile.id) || !tile.resource || tile.building)
    return "这里没有可采集资源。";
  if (tile.resource === "starfish") {
    const unit = unitAt(s, tile);
    return hasTech(player, "navigation") &&
      unit?.owner === player.id &&
      !unit.upkeep &&
      !unit.navalTraining &&
      skill(unit, "water") &&
      !unit.moved &&
      !unit.attacked
      ? null
      : "海星需要导航科技，海军驻守至下一回合。";
  }
  const tech =
    tile.resource === "fruit"
      ? "organization"
      : tile.resource === "animal"
        ? "hunting"
        : tile.resource === "fish"
          ? "fishing"
          : null;
  if (tile.owner !== player.id || !tech || !hasTech(player, tech)) return harvestRequirements;
  const unit = unitAt(s, tile);
  return !unit || unit.owner === player.id || (preview && !isUnitVisible(s, unit, player.id)) ? null : harvestRequirements;
}

export function isTerritoryResourceHarvestable(s: GameState, tile: Tile, playerId: number): boolean {
  return tile.owner === playerId && !tile.cityId &&
    harvestRestriction(s, tile, s.players[playerId], true) === null;
}

export function isTerritoryResourceAvailable(s: GameState, tile: Tile, playerId: number): boolean {
  if (tile.owner !== playerId) return false;
  const resource = getVisibleResource(s, tile, playerId);
  if (resource === "crop" || resource === "ore") {
    const building = resource === "crop" ? "farm" : "mine";
    return canPlaceBuilding(s, tile, building, s.players[playerId], true);
  }
  return resource !== null && isTerritoryResourceHarvestable(s, tile, playerId);
}

export function validateAction(s: GameState, a: Action): string | null {
  if (s.status !== "playing") return "对局已结束。";
  const p = s.players[s.currentPlayer];
  if (!p || p.eliminated) return "当前势力不能行动。";
  if ("unitId" in a) {
    const u = s.units.find((u) => u.id === a.unitId);
    if (!u || u.owner !== p.id) return "请选择己方部队。";
    if (u.heroId && (a.type === "DISBAND" || a.type === "PROMOTE" || a.type === "UPGRADE_NAVAL"))
      return "故事人物不可解散、晋升或改装。";
    if (a.type === "REACTIVATE") {
      const fee = getUnitUpkeep(s, u);
      if (u.upkeep !== "reactivation" || fee === 0) return "该单位当前无法重新激活。";
      return cashRestriction(s, p, fee, fee);
    }
    if (u.upkeep) return "单位因欠费已停用。";
    if (a.type === "CANCEL_NAVAL_UPGRADE")
      return canCancelNavalUpgrade(s, u) ? null : "此单位没有可取消的改装计划。";
    if (u.navalTraining && a.type !== "UPGRADE_NAVAL") return "舰船正在改装。";
    if (a.type === "MOVE")
      return Number.isInteger(a.to) &&
        s.tiles[a.to] &&
        getReachableTiles(s, u.id, true).includes(a.to)
        ? null
        : "目标不可达、被占据，或本回合不能移动。";
    if (a.type === "ATTACK")
      return getAttackTargets(s, u.id).some((t) => t.id === a.targetId)
        ? null
        : "目标不可攻击。移动后攻击需要突进技能。";
    if (a.type === "HEAL")
      return canRecover(u) ? null : "休整需要完整行动与受伤状态。";
    if (a.type === "PROMOTE")
      return !u.veteran && u.kills >= VETERAN_KILLS_REQUIRED && !skill(u, "static")
        ? null
        : `晋升需要 ${VETERAN_KILLS_REQUIRED} 次击杀，且不能拥有固定技能。`;
    if (a.type === "DISBAND")
      return hasTech(p, "freeSpirit") && !u.moved && !u.attacked
        ? null
        : "需要军籍管理科技与完整行动。";
    if (a.type === "EXAMINE")
      return tileAt(s, u).ruin && !u.moved && !u.attacked
        ? null
        : "在遗迹停留至下一回合后探索。";
    if (a.type === "HEAL_OTHERS")
      return skill(u, "heal") &&
        !u.moved &&
        !u.attacked &&
        s.units.some(
          (t) =>
            t.owner === u.owner &&
            t.id !== u.id &&
            distance(t, u) <= 1 &&
            t.hp < t.maxHp,
        )
        ? null
        : "需要完整行动与相邻受伤友军。";
    if (a.type === "CONVERT") {
      const target = s.units.find((t) => t.id === a.targetId);
      if (target?.heroId) return "故事人物不会接受劝降。";
      return skill(u, "convert") &&
        !u.moved &&
        !u.attacked &&
        target &&
        target.owner !== u.owner &&
        !isAtPeace(s, u.owner, target.owner) &&
        distance(u, target) <= 1 &&
        isUnitVisible(s, target, u.owner)
        ? null
        : "战地军医需要完整行动与相邻可见敌军。";
    }
    if (a.type === "INFILTRATE") {
      const c = s.cities.find((c) => c.id === a.cityId);
      return skill(u, "infiltrate") &&
        !u.attacked &&
        (!u.moved || u.hiddenAtTurnStart) &&
        c &&
        c.owner !== null &&
        c.owner !== p.id &&
        !isAtPeace(s, p.id, c.owner) &&
        distance(c, u) <= 1 &&
        c.infiltratedRound === null &&
        (!unitAt(s, c) || unitAt(s, c)!.owner === c.owner)
        ? null
        : "无法渗透：需相邻敌城、可用行动，城市不能已被渗透或围攻。";
    }
    if (a.type === "UPGRADE_NAVAL") {
      const def = UNITS[a.unitType], t = tileAt(s, u);
      if (u.type !== "raft" || !NAVAL_UPGRADES.includes(a.unitType) || !def.tech || !hasTech(p, def.tech) ||
        (t.owner !== p.id && (t.owner === null || !isAtPeace(s, p.id, t.owner)))) {
        return "木筏需位于己方或盟友领土，并拥有对应科技。";
      }
      if (u.navalTraining && (!canEditNavalUpgrade(s, u) || u.navalTraining.unitType === a.unitType)) {
        return "该改装计划不能更改。";
      }
      return cashRestriction(s, p, getNavalUpgradeOrderCost(s, u, a.unitType));
    }
    if (a.type === "CAPTURE") {
      const c = cityAt(s, u);
      if (
        !c ||
        c.owner === p.id ||
        skill(u, "water") ||
        (skill(u, "infiltrate") && c.owner !== null) ||
        (c.owner !== null && isAtPeace(s, p.id, c.owner))
      )
        return "这里没有可占领的城市。";
      return !u.moved &&
        !u.attacked &&
        u.capturedTurn !== null &&
        u.capturedTurn < s.round
        ? null
        : "驻守到下一己方回合，再用完整行动占领。";
    }
  }
  switch (a.type) {
    case "STORY_CHOICE":
      return validateCampaignChoice(s, a.choiceId, getSpendableStars(s, p.id));
    case "TRAIN": {
      const c = s.cities.find((c) => c.id === a.cityId),
        d = UNITS[a.unitType];
      if (!c || c.owner !== p.id || !d?.trainable) return "无法训练该兵种。";
      if (c.training) {
        if (!canEditTraining(s, c)) return "训练已经开始。";
        if (c.training.unitType === a.unitType) return "训练计划已包含该兵种。";
      }
      if (d.tech && !hasTech(p, d.tech)) return "需要对应科技。";
      const rounds = getTrainingRounds(s, c, a.unitType);
      const restriction = cashRestriction(s, p, getTrainingOrderCost(s, c, a.unitType),
        rounds === 0 ? getUnitUpkeep(s, { type: a.unitType }) : 0);
      if (restriction) return restriction;
      const occupant = unitAt(s, c);
      if (occupant && (rounds === 0 || occupant.owner !== p.id))
        return "请先腾出城市中心。";
      return getCityUnitCount(s, c) < getCityCapacity(c)
        ? null
        : "人口已达上限。";
    }
    case "CANCEL_TRAINING": {
      const city = s.cities.find((c) => c.id === a.cityId);
      return city && canCancelTraining(s, city) ? null : "此城市没有可取消的训练计划。";
    }
    case "RESEARCH": {
      const t = TECHNOLOGIES.find((t) => t.id === a.techId);
      if (!t || hasTech(p, t.id)) return "科技不存在或已研究。";
      const connected =
        t.tier === 1 ||
        t.prerequisites.some((id) => hasTech(p, id)) ||
        TECHNOLOGIES.some(
          (child) => child.prerequisites.includes(t.id) && hasTech(p, child.id),
        );
      return connected ? cashRestriction(s, p, getTechCost(s, p.id, t.id)) : "缺少相邻前置科技。";
    }
    case "BUILD":
      return buildRestriction(s, a.tileId, a.building);
    case "ROAD": {
      const t = s.tiles[a.tileId],
        occupant = t && unitAt(s, t);
      return t &&
        p.explored.includes(t.id) &&
        hasTech(p, "roads") &&
        !t.road &&
        !t.cityId &&
        !isWater(t) &&
        t.terrain !== "mountain" &&
        (t.owner === null || t.owner === p.id) &&
        (!occupant || occupant.owner === p.id)
        ? cashRestriction(s, p, 3)
        : "道路需要道路科技及平原或森林。";
    }
    case "HARVEST": {
      const tile = s.tiles[a.tileId];
      const restriction = harvestRestriction(s, tile, p);
      if (restriction || tile.resource === "starfish") return restriction;
      return cashRestriction(s, p, 2);
    }
    case "CLEAR_FOREST":
    case "BURN_FOREST":
    case "GROW_FOREST":
    case "DESTROY": {
      const t = s.tiles[a.tileId];
      if (
        !t ||
        t.owner !== p.id ||
        !p.explored.includes(t.id) ||
        t.cityId ||
        (unitAt(s, t) && unitAt(s, t)!.owner !== p.id)
      )
        return "需要可见的己方土地。";
      if (a.type === "DESTROY")
        return hasTech(p, "chivalry") &&
          t.building &&
          !BUILDINGS[t.building].monument
          ? null
          : "需要重骑战术科技及可拆除建筑。";
      if (t.building || t.ruin) return "请先清理该地块的建筑或遗迹。";
      if (a.type === "CLEAR_FOREST")
        return t.terrain === "forest" && hasTech(p, "forestry")
          ? null
          : "需要林业及森林。";
      if (a.type === "BURN_FOREST")
        return t.terrain === "forest" &&
          hasTech(p, "construction")
          ? cashRestriction(s, p, 3)
          : "需要建筑科技与森林。";
      return t.terrain === "plain" &&
        !t.resource &&
        hasTech(p, "spiritualism")
        ? cashRestriction(s, p, 5)
        : "需要唯灵论与空平原。";
    }
    case "CITY_REWARD": {
      const c = s.cities.find((c) => c.id === a.cityId);
      return c && c.owner === p.id && getUpgradeRewards(c).includes(a.reward)
        ? null
        : "该奖励不属于城市当前升级等级。";
    }
    case "PEACE":
    case "DECLINE_PEACE":
    case "BREAK_PEACE":
    case "EMBASSY": {
      const other = s.players[a.targetPlayer];
      if (
        !other ||
        other.id === p.id ||
        other.eliminated ||
        !p.metPlayers.includes(other.id)
      )
        return "尚未接触该势力。";
      if (a.type === "DECLINE_PEACE")
        return p.peaceOffers.includes(other.id) ? null : "没有待回复的和平提议。";
      if (a.type === "PEACE")
        return !isAtPeace(s, p.id, other.id) &&
          (hasTech(p, "strategy") || p.peaceOffers.includes(other.id)) &&
          !other.peaceOffers.includes(p.id)
          ? null
          : "需要筑垒战术科技，且不能重复提议。";
      if (a.type === "BREAK_PEACE")
        return isAtPeace(s, p.id, other.id) ? null : "当前没有和平协议。";
      return hasTech(p, "diplomacy") &&
        !p.embassies.includes(other.id) &&
        s.cities.some((c) => c.owner === other.id && c.capitalOf === other.id)
        ? cashRestriction(s, p, getEmbassyCost(s, p.id))
        : "大使馆需要外交情报科技，且每势力只能一处。";
    }
    case "SET_OVERSPEND":
      return s.options.quickMode === false && typeof a.enabled === "boolean" ? null : "此对局没有维护费预留。";
    case "END_TURN":
      return getPendingUpgradeCity(s) ? "请先选完城市升级奖励。" : null;
    case "RESIGN":
      return null;
    default:
      return "未知行动。";
  }
}
export const canApplyAction = (s: GameState, a: Action): boolean =>
  validateAction(s, a) === null;
export function updateConnections(s: GameState, award = populationAward(s), source?: PopulationSource, before?: GameState): void {
  for (const p of s.players) {
    const bonus = cityRates(p).connectionDevelopment;
    // Apply only the change in development, including on existing links.
    const oldBonus = before ? cityRates(before.players[p.id]).connectionDevelopment : bonus;
    const capital = s.cities.find(
      (c) => c.owner === p.id && c.capitalOf === p.id,
    );
    if (!capital) {
      for (const c of s.cities) if (c.owner === p.id && c.connected) {
        c.connected = false;
        award(c, -oldBonus, { kind: "road", tileId: tileAt(s, c).id });
      }
      continue;
    }
    const network = capitalNetwork(s, p, capital, blockedRoads(s, p));
    const changes: { city: City; amount: number }[] = [];
    for (const c of s.cities) {
      if (c.owner !== p.id || c === capital) continue;
      const connected = network.has(tileAt(s, c).id);
      const amount = (connected ? bonus : 0) - (c.connected ? oldBonus : 0);
      c.connected = connected;
      if (amount) changes.push({ city: c, amount });
    }
    // One move can reopen a link and cut another. Apply losses first so
    // the capital cannot level up on a temporary intermediate value.
    for (const { city, amount } of changes.sort((a, b) => a.amount - b.amount)) {
      award(city, amount, source ?? { kind: "road", tileId: tileAt(s, capital).id });
      award(capital, amount, source ?? { kind: "road", tileId: tileAt(s, city).id });
    }
  }
}
function checkVictory(s: GameState): void {
  for (const p of s.players) {
    p.unlockedMonuments ??= [];
    for (const b of Object.values(BUILDINGS))
      if (
        b.monument &&
        monumentReady(s, p, b.id as MonumentId) &&
        !p.unlockedMonuments.includes(b.id as MonumentId)
      )
        p.unlockedMonuments.push(b.id as MonumentId);
    if (!s.cities.some((c) => c.owner === p.id)) {
      if (!p.eliminated || p.peaceOffers.length) {
        p.peaceOffers = [];
        for (const other of s.players) other.peaceOffers = other.peaceOffers.filter(id => id !== p.id);
      }
      p.eliminated = true;
      s.units = s.units.filter((u) => u.owner !== p.id);
    }
    p.score = getScore(s, p.id);
  }
  const alive = s.players.filter((p) => !p.eliminated);
  if (
    s.players[0].eliminated ||
    (s.options.mode === "conquest" && alive.length <= 1)
  ) {
    s.status = "finished";
    s.winner = alive.sort((a, b) => b.score - a.score)[0]?.id ?? null;
  }
}
function deliverReadyTraining(s: GameState, city: City): void {
  const order = city.training;
  if (
    !order || city.owner !== s.currentPlayer || order.readyRound > s.round || unitAt(s, city) ||
    getCityUnitCount(s, city) >= getCityCapacity(city)
  ) return;
  s.units.push(freshUnit(s, city.owner, order.unitType, city, city.id, true));
  delete city.training;
}
function nextTurn(s: GameState): void {
  checkVictory(s);
  if (s.status === "finished") return;
  let next = s.currentPlayer;
  do {
    next = (next + 1) % s.players.length;
    if (next === 0) {
      s.round++;
      if (s.options.mode === "score" && s.round > s.options.maxRounds) {
        s.round = s.options.maxRounds;
        s.status = "finished";
        s.winner = [...s.players].sort(
          (a, b) => getScore(s, b.id) - getScore(s, a.id) || a.id - b.id,
        )[0].id;
        return;
      }
      // Close the previous round using its survey, before new troops arrive.
      advanceRelations(s);
    }
  } while (s.players[next].eliminated);
  s.currentPlayer = next;
  if (s.story) {
    advanceCampaign(s);
    restoreAllies(s);
  }
  const p = s.players[next];
  const income = s.round > 1 ? getIncome(s, next) : 0;
  p.resources += income;
  p.stats.resourcesEarned += income;
  for (const u of s.units)
    if (u.owner === next) {
      if (u.navalTraining && u.navalTraining.readyRound <= s.round) {
        u.type = u.navalTraining.unitType;
        delete u.navalTraining;
      }
      u.moved = false;
      u.attacked = false;
      u.escapeUsed = false;
      u.hiddenAtTurnStart = u.hidden;
    }
  event(s, {
    type: "turn",
    player: next,
    message: `第 ${s.round} 回合 · ${p.name}，收入 +${income} 星。`,
  });
  for (const c of s.cities) {
    if (c.owner !== next) continue;
    c.infiltratedRound = null;
    deliverReadyTraining(s, c);
  }
}
function exhaust(u: Unit): void {
  u.moved = true;
  u.attacked = true;
  u.escapeUsed = true;
}
function canRecover(u: Unit): boolean {
  return !u.upkeep && !u.navalTraining && !u.moved && !u.attacked && u.hp < u.maxHp;
}
function recover(s: GameState, u: Unit): void {
  u.hp = Math.min(u.maxHp, u.hp + (tileAt(s, u).owner === u.owner ? 4 : 2));
  exhaust(u);
}
function recruitmentSequence(unit: Unit): number {
  const sequence = Number(/^unit-(\d+)$/.exec(unit.id)?.[1]);
  // Legacy custom IDs stay in roster order, ahead of later generated units.
  return Number.isSafeInteger(sequence) ? sequence : 0;
}
function finishTurn(s: GameState, player: Player, award: AwardPopulation): void {
  const roster = s.units.filter((unit) => unit.owner === player.id);
  const slow = s.options.quickMode === false;
  if (slow) roster.sort((a, b) => recruitmentSequence(a) - recruitmentSequence(b));
  const disbanded = new Set<string>();
  for (const unit of roster) {
    if (canRecover(unit)) recover(s, unit);
    if (!slow) continue;
    if (unit.upkeep === "reactivation") {
      disbanded.add(unit.id);
    } else if (unit.upkeep === "suspended") {
      if (unit.upkeepTransferRound === s.round) continue;
      unit.upkeep = "reactivation";
      delete unit.upkeepTransferRound;
    } else {
      const fee = getUnitUpkeep(s, unit);
      if (fee === 0) continue;
      if (player.resources >= fee) player.resources -= fee;
      else unit.upkeep = "suspended";
    }
  }
  if (disbanded.size) s.units = s.units.filter((unit) => !disbanded.has(unit.id));
  // Upkeep can release a road before the next country receives income.
  updateConnections(s, award);
  nextTurn(s);
}
function removeDead(s: GameState, killer: Unit | undefined): void {
  for (const u of s.units.filter((u) => u.hp <= 0)) {
    if (killer && u.owner !== killer.owner) {
      killer.kills++;
      s.players[killer.owner].stats.kills++;
    }
    event(s, {
      type: "death",
      player: u.owner,
      unitId: u.id,
      at: { x: u.x, y: u.y },
      message: `${getHeroUnitName(u)}被击溃。`,
    });
  }
  s.units = s.units.filter((u) => u.hp > 0);
}
function explore(s: GameState, p: Player, start: Position): void {
  const random = seededRandom(`${s.options.seed}:explorer:${s.nextId}`),
    seen = new Set(p.explored);
  let pos = start;
  const visited: number[] = [];
  const passable = (t: Tile) =>
    t.terrain !== "mountain" || hasTech(p, "climbing");
  const allowed = (t: Tile) =>
    passable(t) &&
    (t.terrain !== "shallow" || hasTech(p, "fishing")) &&
    (t.terrain !== "deep" || hasTech(p, "sailing"));
  for (let step = 0; step < 15; step++) {
    const choices = neighbors(s.tiles, s.options.size, pos).filter(allowed);
    if (!choices.length) break;
    const score = (candidate: Tile) => {
      let best = 1000;
      const queue: [Tile, number][] = [[candidate, 0]],
        searched = new Set<number>();
      let cursor = 0;
      while (cursor < queue.length) {
        const [t, depth] = queue[cursor++];
        if (searched.has(t.id)) continue;
        searched.add(t.id);
        const fog = area(s, t, 1).filter((n) => !seen.has(n.id));
        if (fog.length)
          best = Math.min(
            best,
            depth * 100 +
              180 -
              Math.min(4, fog.length) * 10 -
              (fog.some((n) => n.lighthouse) ? 40 : 0),
          );
        if (depth < 3)
          for (const next of neighbors(s.tiles, s.options.size, t))
            if (allowed(next) && !searched.has(next.id))
              queue.push([next, depth + 1]);
      }
      return best + (visited.includes(candidate.id) ? 1 : 0);
    };
    const values = choices.map((t) => ({ tile: t, value: score(t) })),
      minimum = Math.min(...values.map((v) => v.value)),
      ties = values.filter((v) => v.value === minimum);
    pos = ties[Math.floor(random() * ties.length)].tile;
    visited.push(tileAt(s, pos).id);
    reveal(s, seen, pos, tileAt(s, pos).terrain === "mountain" ? 2 : 1);
  }
  p.explored = [...seen].sort((a, b) => a - b);
}
function board(s: GameState, u: Unit, from: Tile, to: Tile): void {
  if (
    !travelsByWater(u, from) &&
    isWater(to) &&
    to.building === "port" &&
    !skill(u, "water")
  ) {
    u.carried = {
      type: u.type,
      maxHp: u.maxHp,
      veteran: u.veteran,
      kills: u.kills,
    };
    u.type =
      u.type === "giant"
        ? "juggernaut"
        : u.type === "cloak"
          ? "dinghy"
          : u.type === "dagger"
            ? "pirate"
            : "raft";
    u.attacked = true;
  } else if (skill(u, "water") && !isWater(to) && u.carried) {
    const carried = u.carried;
    u.type = carried.type;
    u.maxHp = carried.maxHp;
    u.veteran = carried.veteran;
    u.kills = carried.kills;
    delete u.carried;
    u.attacked = true;
  }
  if (u.upkeep && !getUnitUpkeep(s, u)) {
    delete u.upkeep;
    delete u.upkeepTransferRound;
  }
}
function moveUnit(s: GameState, unit: Unit, from: Tile, to: Tile): UnitType {
  const previousType = unit.type;
  unit.x = to.x;
  unit.y = to.y;
  unit.moved = true;
  if (unit.attacked) unit.escapeUsed = true;
  board(s, unit, from, to);
  unit.capturedTurn = to.cityId && cityAt(s, to)?.owner !== unit.owner ? s.round : null;
  if (skill(unit, "hide")) unit.hidden = true;
  event(s, {
    type: "move",
    player: unit.owner,
    unitId: unit.id,
    from: { x: from.x, y: from.y },
    at: { x: to.x, y: to.y },
    message: `${getHeroUnitName(unit)}完成移动。`,
  });
  return previousType;
}
/** Capture the observer's knowledge at impact, before deaths, advances or the next AI order. */
function recordStrike(
  s: GameState, attacker: Unit, defender: Unit, damage: number,
  kind: NonNullable<GameEvent["combat"]>["kind"], message: string, volleyId?: number,
) {
  if (kind !== "counter" && (kind === "strike" || damage > 0))
    recordHostility(s, attacker.owner, defender.owner);
  event(s, {
    type: "attack",
    player: attacker.owner,
    unitId: attacker.id,
    from: { x: attacker.x, y: attacker.y },
    at: { x: defender.x, y: defender.y },
    damage,
    combat: {
      kind, weapon: attacker.type, targetId: defender.id, volleyId,
      originVisible: isUnitVisible(s, attacker, 0),
      targetVisible: isUnitVisible(s, defender, 0),
      lethal: defender.hp <= 0,
    },
    message,
  });
}
function stompAfterMove(s: GameState, u: Unit, previousType: UnitType): void {
  if (u.upkeep || (previousType !== "juggernaut" && u.type !== "juggernaut")) return;
  // Movement can bring a previously unseen victim into sight at impact.
  if (u.owner === 0) s.players[0].visible = sightByPlayer(s)[0];
  // A landing giant still uses its ship's attack for this impact.
  const ship = { ...u, type: "juggernaut" as const };
  for (const target of s.units) {
    if (
      target.hp <= 0 ||
      target.owner === u.owner ||
      isAtPeace(s, u.owner, target.owner) ||
      distance(u, target) > 1
    )
      continue;
    const damage = applyDamage(
      target,
      Math.floor(combat(s, ship, target).damage / 2),
    );
    recordStrike(s, ship, target, damage, "stomp", "践踏伤害。");
  }
  removeDead(s, u);
}
function spawnGiant(s: GameState, c: City): void {
  const old = unitAt(s, c);
  if (old) {
    const destination = neighbors(s.tiles, s.options.size, c).find(
      (t) =>
        !unitAt(s, t) &&
        Number.isFinite(movementCost(s, old, tileAt(s, old), t)),
    );
    if (destination) {
      const from = tileAt(s, old);
      old.x = destination.x;
      old.y = destination.y;
      old.moved = true;
      old.capturedTurn = null;
      board(s, old, from, destination);
    } else s.units = s.units.filter((u) => u.id !== old.id);
  }
  s.units.push(freshUnit(s, c.owner!, "giant", c, c.id));
}
function updateAdjacentPopulation(
  s: GameState,
  before: Map<number, number>,
  award: AwardPopulation,
  builtAt?: number,
): void {
  for (const [id, old] of before) {
    const t = s.tiles[id],
      delta = buildingPopulation(s, t) - old,
      c = cityOfTile(s, id);
    if (!delta || !c || c.owner === null) continue;
    if (t.building) award(c, delta, {
      kind: "building", building: t.building, tileId: id, ...(id === builtAt ? { built: true } : {}),
    });
    else addPopulation(s, c, delta);
  }
}
// Cloning a fully surveyed 64×64 world through structuredClone for every
// candidate move serializes over 40,000 visibility indexes. The tile fields
// and the index arrays are flat. Keep every snapshot independently writable.
function copyForAction(source: GameState): GameState {
  if (!source.story) return structuredClone(source);
  const { tiles, players, ...rest } = source;
  return {
    ...structuredClone(rest),
    tiles: tiles.map(t => ({ ...t })),
    players: players.map(({ explored, visible, ...player }) => ({
      ...structuredClone(player), explored: explored.slice(), visible: visible.slice(),
    })),
  };
}

export function applyAction(source: GameState, a: Action): ActionResult {
  if (a.type === "MOVE") {
    const moving = source.units.find((u) => u.id === a.unitId),
      target = source.tiles[a.to] && unitAt(source, source.tiles[a.to]);
    if (
      moving &&
      moving.owner === source.currentPlayer &&
      target &&
      target.owner !== moving.owner &&
      target.hidden &&
      source.players[moving.owner].visible.includes(a.to) &&
      getReachableTiles(source, moving.id).includes(a.to)
    ) {
      const revealed = copyForAction(source);
      revealed.units.find((u) => u.id === target.id)!.hidden = false;
      event(revealed, {
        type: "info",
        player: moving.owner,
        at: target,
        message: "发现隐藏部队，可重新行动。",
      });
      updateConnections(revealed, populationAward(revealed));
      updateVisibility(revealed);
      return { state: revealed, ok: true };
    }
  }
  const error = validateAction(source, a);
  if (error) return { state: source, ok: false, error };
  const s = copyForAction(source),
    p = s.players[s.currentPlayer],
    u = "unitId" in a ? s.units.find((u) => u.id === a.unitId)! : null;
  const populationGains: PopulationGain[] = [];
  const award = populationAward(s, populationGains);
  switch (a.type) {
    case "STORY_CHOICE":
      applyCampaignChoice(s, a.choiceId);
      break;
    case "MOVE": {
      const mover = u!, to = s.tiles[a.to], from = tileAt(s, mover);
      const teammate = unitAt(s, to);
      const oldType = moveUnit(s, mover, from, to);
      const teammateType = teammate && moveUnit(s, teammate, to, from);
      stompAfterMove(s, mover, oldType);
      if (teammate && teammateType) stompAfterMove(s, teammate, teammateType);
      break;
    }
    case "ATTACK": {
      const target = s.units.find((t) => t.id === a.targetId)!,
        result = combat(
          source,
          source.units.find((t) => t.id === u!.id)!,
          source.units.find((t) => t.id === target.id)!,
        );
      u!.attacked = true;
      u!.moved = true;
      u!.hidden = false;
      p.lastAttackRound = s.round;
      const damage = applyDamage(target, result.damage);
      const retaliation = applyDamage(u!, result.retaliation);
      const volleyId = s.nextId;
      recordStrike(s, u!, target, damage, "strike", `造成 ${damage} 伤害，反击 ${retaliation}。`);
      if (retaliation)
        recordStrike(s, target, u!, retaliation, "counter", "反击。");
      if (skill(u!, "splash"))
        for (const secondary of s.units.filter(
          (t) =>
            t.id !== target.id &&
            t.owner !== p.id &&
            !isAtPeace(s, p.id, t.owner) &&
            distance(t, target) <= 1,
        )) {
          const original = source.units.find((t) => t.id === secondary.id)!;
          const splash = Math.floor(
            combat(source, source.units.find((t) => t.id === u!.id)!, original)
              .damage / 2,
          );
          const damage = applyDamage(secondary, splash);
          recordStrike(s, u!, secondary, damage, "splash", "溅射伤害。", volleyId);
        }
      if (target.hp <= 0 && u!.hp > 0) {
        if (skill(u!, "persist")) u!.attacked = false;
        if (
          UNITS[u!.type].range === 1 &&
          Number.isFinite(movementCost(s, u!, tileAt(s, u!), tileAt(s, target)))
        ) {
          const from = tileAt(s, u!);
          const previousType = u!.type;
          u!.x = target.x;
          u!.y = target.y;
          board(s, u!, from, tileAt(s, u!));
          u!.capturedTurn =
            cityAt(s, u!) && cityAt(s, u!)!.owner !== p.id ? s.round : null;
          stompAfterMove(s, u!, previousType);
        }
      }
      if (u!.hp <= 0) {
        s.players[target.owner].stats.kills++;
        target.kills++;
      }
      removeDead(s, u!);
      break;
    }
    case "HEAL":
      recover(s, u!);
      break;
    case "REACTIVATE":
      p.resources -= getUnitUpkeep(s, u!);
      delete u!.upkeep;
      break;
    case "HEAL_OTHERS":
      for (const target of s.units)
        if (
          target.id !== u!.id &&
          target.owner === p.id &&
          distance(u!, target) <= 1
        )
          target.hp = Math.min(target.maxHp, target.hp + (u!.heroId === "eugene" ? 8 : 4));
      exhaust(u!);
      break;
    case "PROMOTE":
      u!.veteran = true;
      u!.maxHp += 5;
      u!.hp = u!.maxHp;
      event(s, {
        type: "promotion",
        player: p.id,
        at: u!,
        unitId: u!.id,
        message: "晋升老兵，生命上限 +5 并完全恢复。",
      });
      break;
    case "DISBAND":
      p.resources += Math.floor(UNITS[u!.carried?.type ?? u!.type].cost / 2);
      s.units = s.units.filter((t) => t.id !== u!.id);
      break;
    case "CONVERT": {
      const t = s.units.find((t) => t.id === a.targetId)!;
      recordHostility(s, p.id, t.owner);
      t.owner = p.id;
      if (t.upkeep === "suspended") t.upkeepTransferRound = s.round;
      delete t.navalTraining;
      t.homeCityId = u!.homeCityId;
      t.independent = false;
      t.capturedTurn =
        cityAt(s, t) && cityAt(s, t)!.owner !== p.id ? s.round : null;
      t.hidden = false;
      exhaust(t);
      exhaust(u!);
      p.lastAttackRound = s.round;
      event(s, {
        type: "info",
        player: p.id,
        at: t,
        message: "敌军已被转换。",
      });
      break;
    }
    case "CAPTURE": {
      const c = cityAt(s, u!)!,
        old = c.owner,
        productionBefore = new Map(
          s.tiles
            .filter((t) =>
              ["windmill", "sawmill", "forge"].includes(t.building ?? ""),
            )
            .map((t) => [t.id, buildingPopulation(s, t)]),
        );
      if (old !== null) {
        recordHostility(s, p.id, old, true);
        const linkPopulation = cityRates(s.players[old]).connectionDevelopment;
        const oldCapital = s.cities.find(
          (city) => city.owner === old && city.capitalOf === old,
        );
        if (c.connected) {
          addPopulation(s, c, -linkPopulation);
          if (oldCapital) addPopulation(s, oldCapital, -linkPopulation);
        }
        if (c.capitalOf === old) {
          for (const other of s.cities.filter(
            (city) => city.owner === old && city.id !== c.id && city.connected,
          )) {
            addPopulation(s, other, -linkPopulation);
            other.connected = false;
            addPopulation(s, c, -linkPopulation);
          }
        }
      }
      c.owner = p.id;
      // The last city's capture releases any roads held by its former troops.
      if (old !== null && !s.cities.some(other => other.owner === old))
        s.units = s.units.filter(unit => unit.owner !== old);
      delete c.training;
      c.connected = false;
      c.infiltratedRound = null;
      if (c.capitalOf !== null)
        for (const player of s.players)
          player.embassies = player.embassies.filter(
            (id) => id !== c.capitalOf,
          );
      for (const t of s.units)
        if (t.homeCityId === c.id && t.owner === old) t.homeCityId = "";
      for (const id of c.territory) s.tiles[id].owner = p.id;
      claimTerritory(s, c, c.borderExpanded ? 2 : 1);
      updateAdjacentPopulation(s, productionBefore, award);
      exhaust(u!);
      u!.hidden = false;
      u!.capturedTurn = null;
      // A completed order may have been waiting on the captor's slot since turn start.
      const home = s.cities.find(city => city.id === u!.homeCityId && city.owner === p.id);
      const wasFull = home?.training && getCityUnitCount(s, home) === getCityCapacity(home);
      u!.homeCityId = c.id;
      if (wasFull) deliverReadyTraining(s, home);
      p.stats.citiesCaptured++;
      event(s, {
        type: "capture",
        player: p.id,
        at: c,
        message: `占领${c.name}。`,
      });
      break;
    }
    case "TRAIN": {
      const c = s.cities.find((c) => c.id === a.cityId)!,
        rounds = getTrainingRounds(s, c, a.unitType);
      p.resources -= getTrainingOrderCost(s, c, a.unitType);
      if (rounds > 0) {
        c.training = {
          unitType: a.unitType, readyRound: s.round + rounds, orderedRound: s.round,
          paidStars: getTrainingCost(s, p.id, a.unitType),
        };
      } else {
        delete c.training;
        s.units.push(freshUnit(s, p.id, a.unitType, c, c.id));
      }
      break;
    }
    case "CANCEL_TRAINING": {
      const city = s.cities.find((c) => c.id === a.cityId)!;
      p.resources += getTrainingRefund(s, city);
      delete city.training;
      break;
    }
    case "UPGRADE_NAVAL": {
      const ship = u!;
      const rounds = getUnitTrainingRounds(s, a.unitType);
      p.resources -= getNavalUpgradeOrderCost(s, ship, a.unitType);
      if (rounds > 0) {
        ship.navalTraining = {
          unitType: a.unitType, readyRound: s.round + rounds, orderedRound: s.round,
          paidStars: UNITS[a.unitType].cost,
        };
      } else {
        ship.type = a.unitType;
        exhaust(ship);
      }
      break;
    }
    case "CANCEL_NAVAL_UPGRADE":
      p.resources += getNavalUpgradeRefund(s, u!);
      delete u!.navalTraining;
      break;
    case "EXAMINE": {
      const t = tileAt(s, u!);
      t.ruin = false;
      exhaust(u!);
      u!.hidden = false;
      const available = TECHNOLOGIES.filter(
        (d) =>
          !hasTech(p, d.id) &&
          (d.tier === 1 ||
            d.prerequisites.some((id) => hasTech(p, id)) ||
            TECHNOLOGIES.some(
              (child) =>
                child.prerequisites.includes(d.id) && hasTech(p, child.id),
            )),
      );
      const capital =
        s.cities.find((c) => c.owner === p.id && c.capitalOf === p.id) ??
        s.cities
          .filter((c) => c.owner === p.id && c.capitalOf !== null)
          .sort((a, b) => b.level - a.level)[0];
      const rewards: ("stars" | "unit" | "tech" | "population" | "explorer")[] = ["stars", "unit"];
      if (available.length) rewards.push("tech");
      if (capital) rewards.push("population");
      if (area(s, t, 2).some((tile) => !p.explored.includes(tile.id)))
        rewards.push("explorer");
      const reward =
        rewards[hashSeed(`${s.options.seed}:ruin:${t.id}`) % rewards.length];
      let message: string;
      switch (reward) {
        case "stars":
          p.resources += 10;
          message = "遗迹中发现 10 星。";
          break;
        case "population":
          award(capital!, 3, { kind: "ruin", tileId: t.id });
          message = `${capital!.name}发展度 +3。`;
          break;
        case "tech": {
          const tech = available[hashSeed(s.options.seed + t.id) % available.length];
          p.technologies.push(tech.id);
          message = `获得科技「${tech.name}」。`;
          break;
        }
        case "explorer": {
          const explored = p.explored.length;
          explore(s, p, t);
          const revealed = p.explored.length - explored;
          message = revealed
            ? `探索者揭开了 ${revealed} 格地图。`
            : "探索者勘察了遗迹周边。";
          break;
        }
        case "unit": {
          const home = u!.homeCityId,
            water = isWater(t),
            destination = neighbors(s.tiles, s.options.size, t).find(
              (next) =>
                !unitAt(s, next) && Number.isFinite(movementCost(s, u!, t, next)),
            );
          if (destination) {
            u!.x = destination.x;
            u!.y = destination.y;
            board(s, u!, t, destination);
          } else s.units = s.units.filter((other) => other.id !== u!.id);
          const friend = freshUnit(
            s,
            p.id,
            water ? "rammer" : "swordsman",
            t,
            home,
          );
          friend.independent = true;
          friend.veteran = true;
          friend.maxHp = water ? 15 : 20;
          friend.hp = friend.maxHp;
          if (water)
            friend.carried = {
              type: "warrior",
              maxHp: 15,
              kills: 0,
              veteran: true,
            };
          s.units.push(friend);
          message = "遗迹中发现一支老兵部队。";
          break;
        }
      }
      if (u!.heroId === "linling") {
        p.resources += 4;
        p.stats.resourcesEarned += 4;
        message += "林霖铃独立调查，额外获得 4 星。";
      }
      event(s, {
        type: "info",
        player: p.id,
        at: { x: t.x, y: t.y },
        message,
        notice: { title: "遗迹奖励", message },
      });
      break;
    }
    case "RESEARCH":
      p.resources -= getTechCost(s, p.id, a.techId);
      p.technologies.push(a.techId);
      if (a.techId === "meditation") p.lastAttackRound = s.round;
      event(s, {
        type: "research",
        player: p.id,
        message: `研究完成：${TECHNOLOGIES.find((t) => t.id === a.techId)!.name}。`,
      });
      break;
    case "HARVEST": {
      const t = s.tiles[a.tileId];
      if (t.resource === "starfish") {
        p.resources += 8;
        exhaust(unitAt(s, t)!);
      } else {
        p.resources -= 2;
        award(cityOfTile(s, t.id)!, 1, { kind: "resource", resource: t.resource!, tileId: t.id });
      }
      t.resource = null;
      break;
    }
    case "BUILD":
    case "DESTROY": {
      const t = s.tiles[a.tileId],
        affected = area(s, t, 1),
        before = new Map(affected.map((t) => [t.id, buildingPopulation(s, t)]));
      if (a.type === "BUILD") {
        p.resources -= BUILDINGS[a.building].cost;
        t.building = a.building;
        if (a.building === "bridge") t.bridgeAxis = bridgeConstructionAxis(s, t, p);
        t.builtTurn = s.round;
        t.resource = null;
        if (BUILDINGS[a.building].monument)
          p.builtMonuments.push(a.building as MonumentId);
      } else {
        t.building = null;
        delete t.bridgeAxis;
        delete t.builtTurn;
      }
      updateAdjacentPopulation(s, before, award, a.type === "BUILD" ? t.id : undefined);
      break;
    }
    case "CLEAR_FOREST": {
      const t = s.tiles[a.tileId];
      t.terrain = "plain";
      t.resource = null;
      p.resources++;
      break;
    }
    case "BURN_FOREST": {
      const t = s.tiles[a.tileId];
      t.terrain = "plain";
      t.resource = "crop";
      p.resources -= 3;
      break;
    }
    case "GROW_FOREST":
      s.tiles[a.tileId].terrain = "forest";
      p.resources -= 5;
      break;
    case "ROAD":
      s.tiles[a.tileId].road = true;
      p.resources -= 3;
      break;
    case "CITY_REWARD": {
      const c = s.cities.find((c) => c.id === a.cityId)!;
      c.pendingRewards--;
      c.pendingRewardLevels.shift();
      if (a.reward === "income") c.incomeBonus++;
      if (a.reward === "resources") p.resources += 5;
      if (a.reward === "defense") c.defenseBonus = 1;
      if (a.reward === "population") award(c, 3, { kind: "reward", tileId: tileAt(s, c).id });
      if (a.reward === "territory") {
        c.borderExpanded = true;
        claimTerritory(s, c, 2);
      }
      if (a.reward === "explore") explore(s, p, c);
      if (a.reward === "park") c.parks++;
      if (a.reward === "giant") spawnGiant(s, c);
      break;
    }
    case "INFILTRATE": {
      const c = s.cities.find((c) => c.id === a.cityId)!;
      recordHostility(s, p.id, c.owner!);
      p.resources += getCityIncome(s, c.id);
      c.infiltratedRound = s.round;
      const target = unitAt(s, c);
      if (target) {
        const attacker = { ...u!, hp: 5, maxHp: 5 };
        applyDamage(target, combat(s, attacker, target).damage);
        removeDead(s, u!);
      }
      s.units = s.units.filter((t) => t.id !== u!.id);
      const spawnPriority = (tile: Tile) =>
        tile.cityId === c.id ? 2 : Number(hasTerrainDefense(p, tile));
      const tiles = c.territory
        .map((id) => s.tiles[id])
        .filter((t) => !unitAt(s, t))
        .sort((a, b) => spawnPriority(b) - spawnPriority(a));
      for (const tile of tiles.slice(0, Math.min(5, c.level)))
        s.units.push(
          freshUnit(s, p.id, isWater(tile) ? "pirate" : "dagger", tile, ""),
        );
      event(s, {
        type: "info",
        player: p.id,
        at: c,
        message: `渗透${c.name}，夺取收入并召集部队。`,
      });
      break;
    }
    case "PEACE": {
      const target = s.players[a.targetPlayer];
      const memory = remember(s, p.id, target.id);
      if (p.peaceOffers.includes(target.id)) {
        const partner = remember(s, target.id, p.id);
        memory.signedOn = partner.signedOn = s.round;
        p.peaceWith.push(target.id);
        target.peaceWith.push(p.id);
        p.peaceOffers = p.peaceOffers.filter((id) => id !== target.id);
        event(s, { type: "info", player: target.id, message: `${p.name}接受了和平提议。` });
      } else {
        memory.offeredOn = s.round;
        target.peaceOffers.push(p.id);
        event(s, { type: "info", player: target.id, message: `${p.name}提议缔结和约。` });
      }
      break;
    }
    case "DECLINE_PEACE": {
      remember(s, p.id, a.targetPlayer).declinedOn = s.round;
      p.peaceOffers = p.peaceOffers.filter(id => id !== a.targetPlayer);
      event(s, { type: "info", player: a.targetPlayer, message: `${p.name}婉拒了和平提议。` });
      break;
    }
    case "BREAK_PEACE": {
      const target = s.players[a.targetPlayer];
      remember(s, p.id, target.id).brokeOn = s.round;
      remember(s, target.id, p.id);
      p.peaceWith = p.peaceWith.filter((id) => id !== target.id);
      target.peaceWith = target.peaceWith.filter((id) => id !== p.id);
      event(s, { type: "info", player: target.id, message: `${p.name}解除了和约。` });
      s.units = s.units.filter(
        (u) => u.owner !== p.id || tileAt(s, u).owner !== target.id,
      );
      s.units.filter((u) => u.owner === p.id).forEach(exhaust);
      break;
    }
    case "EMBASSY":
      p.resources -= getEmbassyCost(s, p.id);
      p.embassies.push(a.targetPlayer);
      remember(s, p.id, a.targetPlayer).embassyOn = s.round;
      event(s, { type: "info", player: a.targetPlayer, message: `${p.name}在我国首都设立大使馆。` });
      break;
    case "SET_OVERSPEND":
      p.allowOverspend = a.enabled;
      return { state: s, ok: true };
    case "END_TURN":
      finishTurn(s, p, award);
      break;
    case "RESIGN": {
      const capital = s.cities.find(c => c.owner === p.id && c.capitalOf === p.id);
      const bonus = cityRates(p).connectionDevelopment;
      for (const c of s.cities.filter((c) => c.owner === p.id)) {
        if (c.connected) {
          c.population -= bonus;
          if (capital) capital.population -= bonus;
        }
        c.owner = null;
        c.connected = false;
        delete c.training;
        c.territory.forEach((id) => {
          s.tiles[id].owner = null;
        });
        c.territory = [];
      }
      s.units = s.units.filter((u) => u.owner !== p.id);
      updateConnections(s, award);
      checkVictory(s);
      if (s.status === "playing") nextTurn(s);
      break;
    }
  }
  const connectionSource: PopulationSource | undefined =
    a.type === "ROAD" ? { kind: "road", tileId: a.tileId } :
    a.type === "BUILD" && (a.building === "bridge" || a.building === "port")
      ? { kind: "building", building: a.building, tileId: a.tileId, built: true }
      : undefined;
  if (a.type !== "END_TURN" && a.type !== "RESIGN")
    updateConnections(s, award, connectionSource, source);
  updateVisibility(s);
  discover(s, source, award);
  checkVictory(s);
  return populationGains.length ? { state: s, ok: true, populationGains } : { state: s, ok: true };
}

function* unitSpecialActions(
  s: GameState,
  unit: Unit,
  visible?: ReadonlySet<number>,
): Iterable<Action> {
  const unitId = unit.id;
  if (unit.upkeep) {
    if (unit.upkeep === "reactivation") yield { type: "REACTIVATE", unitId };
    return;
  }
  if (canCancelNavalUpgrade(s, unit)) yield { type: "CANCEL_NAVAL_UPGRADE", unitId };
  if (unit.type === "raft" && (!unit.navalTraining || canEditNavalUpgrade(s, unit))) {
    for (const unitType of NAVAL_UPGRADES) yield { type: "UPGRADE_NAVAL", unitId, unitType };
  }
  if (unit.navalTraining) return;
  for (const type of [
    "CAPTURE",
    "HEAL",
    "PROMOTE",
    "DISBAND",
    "HEAL_OTHERS",
    "EXAMINE",
  ] as const)
    yield { type, unitId };
  if (skill(unit, "convert"))
    for (const target of s.units)
      if (target.owner !== unit.owner && distance(target, unit) <= 1)
        yield { type: "CONVERT", unitId, targetId: target.id };
  if (skill(unit, "infiltrate"))
    for (const city of s.cities)
      if (distance(city, unit) <= 1 && (!visible || visible.has(tileAt(s, city).id)))
        yield { type: "INFILTRATE", unitId, cityId: city.id };
}

/** Player-facing readiness uses only options that the active player can see. */
export function getUnitsWithAvailableActions(
  s: GameState,
  units: readonly Unit[] = s.units,
): Set<string> {
  const ready = new Set<string>();
  const player = s.players[s.currentPlayer];
  if (s.status !== "playing" || !player || player.eliminated) return ready;
  const visible = new Set(player.visible);
  let index: ReturnType<typeof movementIndex> | undefined;
  for (const unit of units) {
    if (unit.owner !== player.id) continue;
    const canMove = hasMovementAllowance(unit) &&
      searchMovement(s, unit, false, true, index ??= movementIndex(s, player)).reachable.length > 0;
    const tile = tileAt(s, unit);
    const canHarvest = tile.resource === "starfish" && skill(unit, "water") &&
      canApplyAction(s, { type: "HARVEST", tileId: tile.id });
    if (canMove || canHarvest || getAttackTargets(s, unit.id).length > 0) {
      ready.add(unit.id);
      continue;
    }
    for (const action of unitSpecialActions(s, unit, visible)) {
      if (canApplyAction(s, action)) {
        ready.add(unit.id);
        break;
      }
    }
  }
  return ready;
}

export function getAvailableActions(
  s: GameState,
  id = s.currentPlayer,
): Action[] {
  if (s.status !== "playing" || id !== s.currentPlayer) return [];
  const actions: Action[] = [],
    offer = (a: Action) => {
      if (canApplyAction(s, a)) actions.push(a);
    };
  const p = s.players[id];
  for (const u of s.units.filter((u) => u.owner === id)) {
    getReachableTiles(s, u.id, true).forEach((to) =>
      actions.push({ type: "MOVE", unitId: u.id, to }),
    );
    getAttackTargets(s, u.id).forEach((t) =>
      actions.push({ type: "ATTACK", unitId: u.id, targetId: t.id }),
    );
    for (const action of unitSpecialActions(s, u)) offer(action);
  }
  for (const c of s.cities.filter((c) => c.owner === id)) {
    if (c.training) offer({ type: "CANCEL_TRAINING", cityId: c.id });
    for (const d of Object.values(UNITS).filter((d) => d.trainable))
      offer({ type: "TRAIN", cityId: c.id, unitType: d.id });
    for (const reward of getUpgradeRewards(c))
      offer({ type: "CITY_REWARD", cityId: c.id, reward });
  }
  for (const t of TECHNOLOGIES) offer({ type: "RESEARCH", techId: t.id });
  const spendable = getSpendableStars(s, id);
  const buildable = Object.values(BUILDINGS).filter(
    (b) => (!b.tech || hasTech(p, b.tech)) && b.cost <= spendable,
  );
  for (const tileId of p.explored) {
    const t = s.tiles[tileId];
    if (t.resource) offer({ type: "HARVEST", tileId });
    if (t.owner === id) {
      if (!t.building)
        for (const b of buildable)
          if (b.terrain.includes(t.terrain))
            offer({ type: "BUILD", tileId, building: b.id });
      for (const type of [
        "CLEAR_FOREST",
        "BURN_FOREST",
        "GROW_FOREST",
        "DESTROY",
      ] as const)
        offer({ type, tileId });
    }
    if (t.owner === null || t.owner === id) offer({ type: "ROAD", tileId });
  }
  for (const targetPlayer of p.metPlayers)
    for (const type of ["PEACE", "DECLINE_PEACE", "BREAK_PEACE", "EMBASSY"] as const)
      offer({ type, targetPlayer });
  offer({ type: "END_TURN" });
  return actions;
}
