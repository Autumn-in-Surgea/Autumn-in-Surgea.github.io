import { createContext, useContext } from "react";
import { AlwaysDepth, MeshStandardMaterial, Plane, Vector3 } from "three";
import { miniatureMaterial } from "./miniature";
import { resourceSilhouetteMask, writeSilhouette } from "./silhouetteGlow";

// Draw terrain, then roads, then ordinary structures (order 0). The road
// writes its own depth so a barn, bridge or city still stands in front of it.
export const groundOrder = -2;
export const roadOrder = -1;
const roadMaterials = new WeakMap<MeshStandardMaterial, MeshStandardMaterial>();
export function roadOverlay(base: MeshStandardMaterial) {
  let material = roadMaterials.get(base);
  if (!material) {
    // Prevent the later harvest glow from painting over the paving.
    material = writeSilhouette(base.clone(), resourceSilhouetteMask);
    material.depthFunc = AlwaysDepth;
    roadMaterials.set(base, material);
  }
  return material;
}

export const foreignTerritoryBrightness = 0.82;
export const isForeignTerritory = (owner: number | null) => owner !== null && owner !== 0;
export const ForeignTerritory = createContext(false);
export const OutsideSight = createContext(false);
export const outsideSightBrightness = 0.60;
const dimmedMaterial = miniatureMaterial.clone();
dimmedMaterial.color.multiplyScalar(outsideSightBrightness);
export const foreignTerritoryMaterial = miniatureMaterial.clone();
foreignTerritoryMaterial.color.multiplyScalar(foreignTerritoryBrightness);
export const CityUnderSiege = createContext(false);
const besiegedCityMaterial = miniatureMaterial.clone();
besiegedCityMaterial.color.multiplyScalar(0.48);

// Only exchanging models use a clipping plane. The board has three fixed
// elevations per base material.
export const StructureClipHeight = createContext<number | null>(null);
const clippedMaterials = new Map<MeshStandardMaterial, Map<number, MeshStandardMaterial>>();
export function useTerritoryMaterial() {
  const foreign = useContext(ForeignTerritory);
  const besieged = useContext(CityUnderSiege);
  const dimmed = useContext(OutsideSight);
  const base = dimmed ? dimmedMaterial : besieged ? besiegedCityMaterial : foreign ? foreignTerritoryMaterial : miniatureMaterial;
  const height = useContext(StructureClipHeight);
  if (height === null) return base;
  let byHeight = clippedMaterials.get(base);
  if (!byHeight) {
    byHeight = new Map();
    clippedMaterials.set(base, byHeight);
  }
  let clipped = byHeight.get(height);
  if (!clipped) {
    clipped = base.clone();
    clipped.clippingPlanes = [new Plane(new Vector3(0, 1, 0), -height)];
    clipped.clipShadows = true;
    byHeight.set(height, clipped);
  }
  return clipped;
}
