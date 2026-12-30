import { LOGGING_YIELDS, UNITS, VETERAN_KILLS_REQUIRED } from "../game/data/config";
import {
  getLoggingYield, getVisibleResource,
  isUnitVisible, loggingHorizon, validateAction,
} from "../game/rules/engine";
import { getHeroUnitName } from "../game/story/heroes";
import type { GameState, Tile, Unit } from "../game/types";
import { cityLotOffset } from "../nations/_shared/danubian/cities";
import { cityLayoutSeed } from "../nations/models";
import { factionForOwner } from "../nations/registry";
import { occupiedLayout, pawnOffset } from "./boardStyle";
import { BOARD_FACILITY_SCALE, cityRoofHeight } from "./buildingVisualTier";
import { MODEL_SETS } from "./factionModels";
import { terrainHeight } from "./terrainElevation";
import { BOARD_UNIT_SCALE } from "./unitMetrics";

export type BadgeAction = "upgrade" | "promote" | "capture" | "examine" | "harvest" | "logging" | "training" | "refitting";
export type OpenBadge = (tileId: number, action: BadgeAction, unitId?: string) => void;

type Anchor = [number, number, number];
export interface MapBadge {
  tileId: number;
  action: BadgeAction;
  position: Anchor;
  unitId?: string;
  unitName?: string;
  cityName?: string;
  column?: number;
  /** Fraction of the order still to run. */
  remaining?: number;
}

function timeLeft(round: number, order: { readyRound: number; orderedRound?: number }, duration: number) {
  const span = order.orderedRound === undefined ? duration : order.readyRound - order.orderedRound;
  return Math.min(1, Math.max(0, order.readyRound - round) / Math.max(1, span));
}

export function getMapBadges(game: GameState, showActions = true): MapBadge[] {
  const player = game.players[0];
  if (game.status !== "playing" || player.eliminated) return [];
  const canAct = showActions && game.currentPlayer === 0;
  const size = game.options.size, offset = (size - 1) / 2;
  const visible = new Set(player.visible);
  const occupants = new Map(game.units.filter(u => isUnitVisible(game, u, 0, visible))
    .map(u => [u.y * size + u.x, u]));
  const ready: MapBadge[] = [], pending: MapBadge[] = [];
  const horizon = loggingHorizon(game, 0);

  function unitAnchor(tile: Tile, unit: Unit): Anchor {
    const shift = pawnOffset(game, tile);
    const model = MODEL_SETS[factionForOwner(game.players, unit.owner).modelSet];
    const height = model.labelHeight(unit.type, unit.heroId, unit.companionId) * BOARD_UNIT_SCALE;
    return [tile.x - offset + shift, terrainHeight(tile) + height + .17, tile.y - offset + shift];
  }

  for (const city of game.cities) {
    const tileId = city.y * size + city.x;
    if (city.owner !== 0 || !visible.has(tileId)) continue;
    const reward = canAct && city.pendingRewardLevels.length > 0;
    const order = city.training;
    if (!reward && !order) continue;
    const tile = game.tiles[tileId], unit = occupants.get(tileId);
    const top = cityRoofHeight(city.level) * BOARD_FACILITY_SCALE + .13;
    const shift = unit ? occupiedLayout(tile).x : 0;
    const lot = city.level >= 5
      ? cityLotOffset(cityLayoutSeed(game.options.seed, city), city.level, city.defenseBonus > 0)
      : { x: 0, z: 0 };
    const position: Anchor = [
      city.x - offset + shift + lot.x * BOARD_FACILITY_SCALE, terrainHeight(tile) + top,
      city.y - offset + shift + lot.z * BOARD_FACILITY_SCALE,
    ];
    const site = { tileId, cityName: city.name, position };
    if (reward) ready.push({ ...site, action: "upgrade", column: order ? -1 : undefined });
    if (order) pending.push({ ...site, action: "training", column: reward ? 1 : undefined,
      remaining: timeLeft(game.round, order, UNITS[order.unitType].trainingRounds) });
  }

  for (const tileId of visible) {
    const tile = game.tiles[tileId];
    if (!tile) continue;
    const unit = occupants.get(tileId);
    if (unit?.owner === 0) {
      // Unit orders stay above the actor, even when the target shares its tile.
      const unitId = unit.id;
      const order = unit.navalTraining;
      const mark = (action: BadgeAction, remaining?: number) => {
        (remaining === undefined ? ready : pending).push({
          tileId, action, unitId, unitName: getHeroUnitName(unit), remaining,
          position: unitAnchor(tile, unit),
        });
      };
      if (order) {
        mark("refitting", timeLeft(game.round, order, UNITS[order.unitType].trainingRounds));
      } else if (canAct) {
        const start = ready.length;
        if (tile.cityId && !validateAction(game, { type: "CAPTURE", unitId })) mark("capture");
        if (unit.kills >= VETERAN_KILLS_REQUIRED && !unit.veteran &&
            !validateAction(game, { type: "PROMOTE", unitId })) mark("promote");
        if (tile.ruin && !validateAction(game, { type: "EXAMINE", unitId })) mark("examine");
        // Ordinary goods keep their resource outline. Only a ship that can
        // collect a sea star right now has a collection order on the map.
        if (tile.resource === "starfish" && getVisibleResource(game, tile, 0) &&
            !validateAction(game, { type: "HARVEST", tileId })) mark("harvest");
        const count = ready.length - start;
        if (count > 1) {
          for (let i = 0; i < count; i++) ready[start + i].column = 2 * i - (count - 1);
        }
      }
    }
    if (tile.cityId) continue;
    if (horizon && tile.owner === 0 && getLoggingYield(tile)) {
      const shift = unit ? occupiedLayout(tile) : { x: 0, z: 0 };
      pending.push({ tileId, action: "logging", remaining: 1 - (tile.loggingTurns ?? 0) / LOGGING_YIELDS.length,
        position: [tile.x - offset + shift.x, terrainHeight(tile) + .34, tile.y - offset + shift.z] });
    }
  }
  return ready.concat(pending);
}
