import type { Terrain } from "../game/types";
import { DEFAULT_TERRAIN_VARIANT, type NationId } from "./types";

// Shared with the 2D map preview, which does not load the board meshes.
// Keep the contrast of coast, elevation and national flora, with a quieter
// value range on the large empty surfaces between them.
const land = {
  imperia: ["#bbce8f", "#97bc83", "#b9b4b1"],
  determia: ["#c0d7be", "#97c3b3", "#b4c2cc"],
  nosta: ["#ced19a", "#a9bf88", "#beb7aa"],
  ida: ["#e6c897", "#cab886", "#c9a994"],
  rina: ["#a7d4a0", "#83bf97", "#acbfb8"],
};

// Enamel swatches for fields. Lighting, ownership and vision remain independent.
const fields = {
  imperia: "#b7c762", determia: "#9dca8e", nosta: "#cec76a",
  ida: "#dfb269", rina: "#8ac874",
};

export const terrainSides = {
  plain: "#d2b380", forest: "#b7a77a", mountain: "#989694",
  shallow: "#428fa8", deep: "#3d7198",
};

export function getTerrainColor(variant: NationId, terrain: Terrain, field = false): string {
  const colors = land[variant] ?? land[DEFAULT_TERRAIN_VARIANT];
  switch (terrain) {
    case "plain": return field ? fields[variant] ?? fields[DEFAULT_TERRAIN_VARIANT] : colors[0];
    case "forest": return colors[1];
    case "mountain": return colors[2];
    case "shallow": return "#64bdc3";
    case "deep": return "#4587af";
  }
}
