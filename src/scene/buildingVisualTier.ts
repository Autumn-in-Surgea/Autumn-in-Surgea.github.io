// Shared by skyline geometry and the landing point of population tokens.
const roofHeights = [.317, .53, .617, .716, .861, 1.23, 1.56, 1.69, 1.83];
export const cityStage = (level: number) => Math.min(level, roofHeights.length - 1);
export const cityRoofHeight = (level: number) => roofHeights[cityStage(level)];

/** Detail of the model only. The underlying level comes from the rules. */
export type BuildingVisualTier = 1 | 2 | 3;
export type RoadVisualTier = BuildingVisualTier | 4;

// Keep small silhouettes legible in all three tiers. Occupancy only affects position.
export const BOARD_FACILITY_SCALE = .92;
export const scaleOf = (tier: number) => BOARD_FACILITY_SCALE * (.73 + tier * .066);

// Leave room around facilities for terrain, resources and neighbouring pieces.
export const facilitySize = (tier: BuildingVisualTier) => .85 * (.65 + .087 * tier);

export function buildingVisualTier(cityLevel: number): BuildingVisualTier {
  if (cityLevel >= 5) return 3;
  if (cityLevel >= 3) return 2;
  return 1;
}

/** The paving changes every two skyline stages, independently of local industry. */
export function roadVisualTier(cityLevel: number): RoadVisualTier {
  const stage = cityStage(cityLevel);
  return stage >= 7 ? 4 : buildingVisualTier(stage);
}

/** Only streets advance beyond the third tier of ordinary facilities. */
export function facilityTier(cityTier: number, industryLevel: number | undefined): BuildingVisualTier {
  if (industryLevel === undefined) return cityTier >= 3 ? 3 : cityTier === 2 ? 2 : 1;
  return industryLevel >= 6 ? 3 : industryLevel >= 3 ? 2 : 1;
}

// The top surfaces meet at these local model heights before fitting the span to its banks.
export const bridgeDeckHeight = 0.162;
export const roadSurfaceHeight = 0.009;

// Port gangways meet the fixed wharf deck. Bridge footings align with the outer stringers.
export const mooringDeck = 0.06;
export const bridgePierOffset = (tier: BuildingVisualTier) => tier === 1 ? .108 : .134;
