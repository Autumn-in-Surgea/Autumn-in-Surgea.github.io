import type { Terrain } from "../game/types";
import { DEFAULT_TERRAIN_VARIANT, type NationId } from "./types";

// Shared with the 2D map preview, which does not load the board meshes.
// Keep the contrast of coast, elevation and national flora, with a quieter
// value range on the large empty surfaces between them.
const land = {
  imperia: ["#cbdba0", "#b8d19b", "#c1cfb0"],
  determia: ["#cae1c2", "#b0d1b4", "#c3d5c6"],
  nosta: ["#d9dda6", "#c8d194", "#d2cfae"],
  ida: ["#e9d3a1", "#d9c78e", "#e1c6a3"],
  rina: ["#b5dbac", "#a2cfa8", "#b8cfba"],
};

// Tints for cultivated land. Lighting, ownership and vision remain independent.
const fields = {
  imperia: "#c6d589", determia: "#bcdaaa", nosta: "#d8d68a",
  ida: "#e6c686", rina: "#a6d692",
};

export const terrainSides = {
  plain: "#e7d3a1", forest: "#dccc9b", mountain: "#a5b399",
  shallow: "#7cbfc2", deep: "#609fad",
};

export function getTerrainColor(variant: NationId, terrain: Terrain, field = false): string {
  const colors = land[variant] ?? land[DEFAULT_TERRAIN_VARIANT];
  switch (terrain) {
    case "plain": return field ? fields[variant] ?? fields[DEFAULT_TERRAIN_VARIANT] : colors[0];
    case "forest": return colors[1];
    case "mountain": return colors[2];
    case "shallow": return "#7dcac7";
    case "deep": return "#589cb2";
  }
}
