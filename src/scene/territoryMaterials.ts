import { createContext, useContext } from "react";
import { type Material, AlwaysDepth, MeshBasicMaterial, Plane, Vector3 } from "three";
import { miniatureMaterial } from "./miniature";

// Draw terrain, then roads, then ordinary structures (order 0). The road
// writes its own depth so a barn, bridge or city still stands in front of it.
export const groundOrder = -2;
export const roadOrder = -1;
const roadMaterials = new WeakMap<Material, Material>();
export function roadOverlay<T extends Material>(base: T) {
  let material = roadMaterials.get(base);
  if (!material) {
    material = base.clone();
    material.depthFunc = AlwaysDepth;
    roadMaterials.set(base, material);
  }
  return material as T;
}

export const OutsideSight = createContext(false);
export const outsideSightBrightness = 0.5;
export function sightBrightness(id: number, sight?: ReadonlySet<number>) {
  return sight && !sight.has(id) ? outsideSightBrightness : 1;
}
const dimmedMaterial = miniatureMaterial.clone();
dimmedMaterial.color.multiplyScalar(outsideSightBrightness);
export const CityUnderSiege = createContext(false);
const besiegedCityMaterial = miniatureMaterial.clone();
besiegedCityMaterial.color.multiplyScalar(0.48);

// Only exchanging models use a clipping plane. The board has three fixed
// elevations per base material.
export const StructureClipHeight = createContext<number | null>(null);
const tileIllustration = new MeshBasicMaterial({ vertexColors:true, toneMapped:false });
const dimmedIllustration = tileIllustration.clone();
dimmedIllustration.color.multiplyScalar(outsideSightBrightness);
const clippedMaterials = new WeakMap<Material, Map<number, Material>>();
export function useTerritoryMaterial() {
  const besieged = useContext(CityUnderSiege);
  const dimmed = useContext(OutsideSight);
  const base = dimmed ? dimmedMaterial : besieged ? besiegedCityMaterial : miniatureMaterial;
  return useClippedMaterial(base);
}

export function useIllustrationMaterial() {
  return useClippedMaterial(useContext(OutsideSight) ? dimmedIllustration : tileIllustration);
}

export function useClippedMaterial<T extends Material>(base: T): T {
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
  return clipped as T;
}
