import type { NationId } from "../nations/registry";
import type { BridgeAxis } from "./map/bridgeBanks";
import type { TideState, TidePhase } from "./rules/tides";
import type { CampaignState } from "./story/campaign";
import type { HEROES } from "./story/heroes";

export type HeroId = keyof typeof HEROES;

export type CivilizationId = NationId | "neutral";
export type Terrain = "plain" | "forest" | "mountain" | "shallow" | "deep";
export type Resource =
  | "fruit"
  | "animal"
  | "crop"
  | "ore"
  | "fish"
  | "starfish";
export type UnitType =
  | "warrior"
  | "rider"
  | "defender"
  | "archer"
  | "swordsman"
  | "catapult"
  | "knight"
  | "mindBender"
  | "cloak"
  | "dagger"
  | "giant"
  | "raft"
  | "scout"
  | "rammer"
  | "bomber"
  | "juggernaut"
  | "dinghy"
  | "pirate";
export type NavalUpgradeType = "scout" | "rammer" | "bomber";
export type MonumentId =
  | "altarOfPeace"
  | "emperorTomb"
  | "eyeOfGod"
  | "gateOfPower"
  | "grandBazaar"
  | "parkOfFortune"
  | "towerOfWisdom";
export type BuildingId =
  | "farm"
  | "lumberHut"
  | "mine"
  | "granary"
  | "factory"
  | "town"
  | "port"
  | "temple"
  | "forestTemple"
  | "mountainTemple"
  | "waterTemple"
  | "bridge"
  | MonumentId;
export type Reward =
  | "income"
  | "explore"
  | "resources"
  | "defense"
  | "population"
  | "territory"
  | "park"
  | "giant";
export type OneTimeReward = Exclude<Reward, "park" | "giant">;
export type UnitSkill =
  | "dash"
  | "escape"
  | "fortify"
  | "persist"
  | "stiff"
  | "static"
  | "heal"
  | "convert"
  | "hide"
  | "infiltrate"
  | "scout"
  | "creep"
  | "surprise"
  | "independent"
  | "water"
  | "navalOnly"
  | "carry"
  | "splash"
  | "stomp";
export interface Position {
  x: number;
  y: number;
}
export interface MapSettings {
  landRatio: number;
  forestRatio: number;
  mountainRatio: number;
  resourceDensity: number;
  villageDensity: number;
  noiseScale: number;
  spawnMode: "random" | "balanced" | "custom";
  customSpawns: Position[];
}
export interface GameOptions {
  scenario: "story" | "free" | "fair";
  civilization: CivilizationId;
  size: number;
  aiCount: number;
  difficulty: "easy" | "normal" | "hard";
  mapType: "dryland" | "lakes" | "continents" | "archipelago" | "waterworld";
  seed: string;
  mode: "conquest" | "score";
  maxRounds: number;
  quickMode?: boolean;
  factionNames: string[];
  startingProfiles: string[];
  mapSettings: MapSettings;
}
export interface Tile extends Position {
  id: number;
  terrain: Terrain;
  readonly terrainVariant: NationId;
  resource: Resource | null;
  owner: number | null;
  cityId: string | null;
  building: BuildingId | null;
  bridgeAxis?: BridgeAxis;
  /** Older bridges earned no development, so removing one must not deduct it. */
  bridgeDevelopment?: true;
  road: boolean;
  /** Identifies who may remove an unclaimed road. Older and preset roads can lack a builder. */
  roadBuilder?: number;
  ruin: boolean;
  builtTurn?: number;
  buildingLevel?: number;
  /** Payments already made by this logging camp, independent of its owner. */
  loggingTurns?: number;
  lighthouse?: boolean;
}
/** Directed memory. The dates describe this player's actions toward the
 * other country, so retaliation never counts as a second declaration. */
export interface RelationMemory {
  value: number;
  metRound: number;
  attackedOn?: number;
  capturedOn?: number;
  offeredOn?: number;
  declinedOn?: number;
  signedOn?: number;
  brokeOn?: number;
  embassyOn?: number;
  /** Outgoing unit sight only. A treaty alone grants no access. */
  sharesVision?: boolean;
  visionWithdrawnOn?: number;
  /** The host may close its territory to this partner. Old treaties start open. */
  passageClosed?: boolean;
  passageChangedOn?: number;
}
export interface Player {
  id: number;
  civilization: CivilizationId;
  name: string;
  color: string;
  isAI: boolean;
  resources: number;
  allowOverspend?: boolean;
  technologies: string[];
  /** Permanently charted terrain, including cities and diplomatic surveys. */
  explored: number[];
  /** Current sight from units, cities and embassies, rebuilt after each action. */
  visible: number[];
  eliminated: boolean;
  score: number;
  peaceWith: number[];
  peaceOffers: number[];
  embassies: number[];
  metPlayers: number[];
  /** Absent in earlier schema-2 saves. */
  relations?: Record<number, RelationMemory>;
  lastAttackRound: number;
  builtMonuments: MonumentId[];
  unlockedMonuments?: MonumentId[];
  bonusScore: number;
  stats: {
    kills: number;
    citiesCaptured: number;
    explored: number;
    resourcesEarned: number;
  };
}
export interface City extends Position {
  id: string;
  name: string;
  owner: number | null;
  capitalOf: number | null;
  level: number;
  /** Development progress, retained under its original save key. */
  population: number;
  incomeBonus: number;
  defenseBonus: number;
  territory: number[];
  pendingRewards: number;
  pendingRewardLevels: number[];
  /** Consumed choices stay with the city, including after a conquest. */
  claimedRewards: OneTimeReward[];
  connected: boolean;
  borderExpanded: boolean;
  parks: number;
  infiltratedRound: number | null;
  training?: {
    unitType: UnitType;
    readyRound: number;
    orderedRound?: number;
    paidStars?: number;
  };
}
export interface Unit extends Position {
  id: string;
  /** A unique story character keeps their identity when boarding or landing. */
  heroId?: HeroId;
  /** Oriha travels with Myoukin on one tile, sharing health and actions. */
  companionId?: "oriha";
  owner: number;
  type: UnitType;
  hp: number;
  maxHp: number;
  kills: number;
  veteran: boolean;
  moved: boolean;
  attacked: boolean;
  homeCityId: string;
  capturedTurn: number | null;
  escapeUsed: boolean;
  independent?: boolean;
  /** Training, refit or reinforcement delivery. No bill on that turn. */
  deployedRound?: number;
  /** Unpaid upkeep disables this unit through its next turn, then gives one turn to reactivate. */
  upkeep?: "suspended" | "reactivation";
  /** A converted unit's partial turn does not count toward its suspension. */
  upkeepTransferRound?: number;
  navalTraining?: {
    unitType: NavalUpgradeType;
    readyRound: number;
    orderedRound: number;
    paidStars: number;
  };
  hidden: boolean;
  hiddenAtTurnStart: boolean;
  carried?: { type: UnitType; maxHp: number; veteran: boolean; kills: number };
}
export interface CombatWitness {
  kind: "strike" | "counter" | "splash" | "stomp";
  weapon: UnitType;
  volleyId?: number;
  targetId: string;
  originVisible: boolean;
  targetVisible: boolean;
  lethal: boolean;
}
export interface EventNotice {
  title: string;
  message: string;
  nationId?: Exclude<CivilizationId, "neutral">;
}
export interface GameEvent {
  id: number;
  type:
    | "move"
    | "attack"
    | "death"
    | "capture"
    | "upgrade"
    | "promotion"
    | "research"
    | "turn"
    | "info";
  message: string;
  player: number;
  at?: Position;
  from?: Position;
  unitId?: string;
  damage?: number;
  combat?: CombatWitness;
  /** An announcement for the player associated with this event. */
  notice?: EventNotice;
}
export interface GameState {
  version: 2;
  /** Absent from random maps and from story saves predating the campaign. */
  story?: CampaignState;
  /** New national fair games and story campaigns. Older saves keep their original economy. */
  tides?: TideState;
  options: GameOptions;
  tiles: Tile[];
  cities: City[];
  units: Unit[];
  players: Player[];
  round: number;
  currentPlayer: number;
  status: "playing" | "finished";
  winner: number | null;
  events: GameEvent[];
  nextId: number;
}
export type Action =
  | { type: "TIDE_INSULATE" }
  | { type: "TIDE_FORECAST"; phase: TidePhase }
  | { type: "STORY_CHOICE"; choiceId: string }
  | { type: "MOVE"; unitId: string; to: number }
  | { type: "ATTACK"; unitId: string; targetId: string }
  | { type: "REACTIVATE"; unitId: string }
  | {
      type:
        | "HEAL"
        | "CAPTURE"
        | "PROMOTE"
        | "DISBAND"
        | "HEAL_OTHERS"
        | "EXAMINE";
      unitId: string;
    }
  | { type: "CONVERT"; unitId: string; targetId: string }
  | { type: "INFILTRATE"; unitId: string; cityId: string }
  | {
      type: "UPGRADE_NAVAL";
      unitId: string;
      unitType: NavalUpgradeType;
    }
  | { type: "CANCEL_NAVAL_UPGRADE"; unitId: string }
  | { type: "TRAIN"; cityId: string; unitType: UnitType }
  | { type: "CANCEL_TRAINING"; cityId: string }
  | { type: "RESEARCH"; techId: string }
  | { type: "BUILD"; tileId: number; building: BuildingId }
  | {
      type:
        | "ROAD"
        | "REMOVE_ROAD"
        | "HARVEST"
        | "BURN_FOREST"
        | "GROW_FOREST"
        | "DESTROY";
      tileId: number;
    }
  | { type: "CITY_REWARD"; cityId: string; reward: Reward }
  | { type: "PEACE" | "DECLINE_PEACE" | "BREAK_PEACE" | "EMBASSY"; targetPlayer: number }
  | { type: "SET_VISION_SHARING"; targetPlayer: number; enabled: boolean }
  | { type: "SET_PASSAGE"; targetPlayer: number; enabled: boolean }
  | { type: "SET_OVERSPEND"; enabled: boolean }
  | { type: "END_TURN" | "RESIGN" };
export type PopulationSource = { tileId: number } & (
  | { kind: "resource"; resource: Resource }
  | { kind: "building"; building: BuildingId; built?: boolean }
  | { kind: "road" | "ruin" | "lighthouse" | "reward" }
);
export interface PopulationGain {
  cityId: string;
  cityTileId: number;
  amount: number;
  source: PopulationSource;
}
export interface ActionResult {
  state: GameState;
  ok: boolean;
  error?: string;
  /** Presentation details for this action, independent of the saved game. */
  populationGains?: readonly PopulationGain[];
}
export interface UnitDefinition {
  id: UnitType;
  name: string;
  cost: number;
  /** Standard turns to train or refit. Zero delivers immediately. */
  trainingRounds: number;
  /** Stars per active unit at the end of its owner's turn. */
  upkeep: number;
  hp: number;
  attack: number;
  defense: number;
  movement: number;
  range: number;
  vision: number;
  tech: string | null;
  description: string;
  skills: UnitSkill[];
  trainable: boolean;
}
export interface CityRates {
  connectionDevelopment: number;
  seaRange: number;
}
export interface TechDefinition {
  id: string;
  name: string;
  description: string;
  tier: number;
  branch: string;
  prerequisites: string[];
  unlocks: string;
  /** Researchable and saved, without a gameplay effect or progress credit. */
  inactive?: boolean;
  /** Flat bonuses to transport. */
  cityEffects?: Partial<CityRates>;
}
export interface BuildingDefinition {
  id: BuildingId;
  name: string;
  cost: number;
  population: number;
  income: number;
  tech: string;
  terrain: Terrain[];
  resource?: Resource;
  description: string;
  unique?: boolean;
  monument?: boolean;
}
export interface CombatPreview {
  damage: number;
  retaliation: number;
  canAttack: boolean;
}
