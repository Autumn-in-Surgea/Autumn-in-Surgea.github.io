import type { Terrain } from "../game/types";
import { DEFAULT_TERRAIN_VARIANT, type NationId } from "./types";

// Shared with the 2D map preview, which does not load the board meshes.
const sea = { shallow: "#41bcca", deep: "#2575b3" };
const colors = {
  imperia:  { ...sea, plain: "#a3c774", forest: "#75af69", mountain: "#9ba5a1" },
  determia: { ...sea, plain: "#a7cbbb", forest: "#79ada4", mountain: "#a6b4c9" },
  nosta:    { ...sea, plain: "#d3cc83", forest: "#a9b164", mountain: "#b3aa94" },
  ida:      { ...sea, plain: "#bdcf71", forest: "#84b768", mountain: "#c0a392" },
  rina:     { ...sea, plain: "#89d09b", forest: "#5db788", mountain: "#86b6ac" },
} satisfies Record<NationId, Record<Terrain, string>>;

export function getTerrainColor(variant: NationId, terrain: Terrain): string {
  return (colors[variant] ?? colors[DEFAULT_TERRAIN_VARIANT])[terrain];
}
