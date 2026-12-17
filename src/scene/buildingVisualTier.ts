// Shared by skyline geometry and the landing point of population tokens.
const roofHeights = [.317, .53, .617, .716, .861, 1.23, 1.56];
export const cityRoofHeight = (level: number) => roofHeights[Math.min(level,6)];

/** Development of the sculpture only. Production and temple age use game rules. */
export type BuildingVisualTier = 1 | 2 | 3;

// Leave room around facilities for terrain, resources and neighbouring pieces.
export const facilityScale = 0.85;

export function buildingVisualTier(cityLevel: number): BuildingVisualTier {
  if (cityLevel >= 5) return 3;
  if (cityLevel >= 3) return 2;
  return 1;
}

// A starter works and a mature works have different footprints. The third
// stage adds a specialised district to the mature footprint.
export function facilityLayoutTier(tier: BuildingVisualTier): 1 | 3 {
  return tier === 1 ? 1 : 3;
}

// The top surfaces meet at these local model heights before fitting the span to its banks.
export const bridgeDeckHeight = 0.162;
export const roadSurfaceHeight = 0.009;

// Port gangways meet the fixed wharf deck. Bridge footings align with the outer stringers.
export const mooringDeck = 0.141;
export const bridgePierOffset = (tier: BuildingVisualTier) => facilityScale * (0.245 + 0.038 * facilityLayoutTier(tier)) / 2 + 0.006;
