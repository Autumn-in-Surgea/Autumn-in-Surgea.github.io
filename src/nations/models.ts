import { danubianModels } from "./_shared/danubian";
import { models as imperia, terrain as imperiaTerrain } from "./imperia/models";
import { models as determia, terrain as determiaTerrain } from "./determia/models";
import { models as nosta, terrain as nostaTerrain } from "./nosta/models";
import { models as ida, terrain as idaTerrain } from "./ida/models";
import { models as rina, terrain as rinaTerrain } from "./rina/models";
import type { NationId } from "./registry";
import type { TerrainAssets } from "./terrainAssets";
import { DEFAULT_TERRAIN_VARIANT } from "./types";
import { hashSeed } from "../game/map/random";
import type { Position } from "../game/types";

export interface NationModels {
  unit: typeof danubianModels.unit;
  weaponMuzzles?: typeof danubianModels.weaponMuzzles;
  labelHeight: typeof danubianModels.labelHeight;
  city: (color: string, level: number, capital: boolean, walls: boolean, layoutSeed?: number, simple?: boolean) => ReturnType<typeof danubianModels.city>;
  building: typeof danubianModels.building;
}
export const MODEL_SETS = {
  // Free-mode custom countries borrow the imperial sculpt and paint their own enamel.
  danubian: danubianModels,
  imperia,
  determia,
  nosta,
  ida,
  rina,
} satisfies Record<string, NationModels>;

export type ModelSetId = keyof typeof MODEL_SETS;

// A city's site remains stable through upgrades, ownership changes and reloads.
export function cityLayoutSeed(seed: string, { x, y }: Position) {
  return hashSeed(`${seed}:sculpture:${x}:${y}`);
}

export const TERRAIN_ASSETS: Record<NationId, TerrainAssets> = {
  imperia: imperiaTerrain,
  determia: determiaTerrain,
  nosta: nostaTerrain,
  ida: idaTerrain,
  rina: rinaTerrain,
};
export const representativeTerrain = TERRAIN_ASSETS[DEFAULT_TERRAIN_VARIANT];

export function getTerrainAssets(variant: NationId): TerrainAssets {
  return TERRAIN_ASSETS[variant] ?? representativeTerrain;
}
