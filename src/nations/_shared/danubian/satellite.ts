import type { BuildingVisualTier } from "../../../scene/buildingVisualTier";
import { Miniature } from "../../../scene/miniature";
import type { NationId } from "../../types";
import { streetHouse } from "./cityBlocks";
import { glazes, Lot, porcelain } from "./cityMasonry";

// A small open square and two streets of shops. Only the parent city has
// a national landmark, ramparts, a capital flag and an administrative label.
export function satellite(country: NationId, color: string, tier: BuildingVisualTier, simple: boolean) {
  const m = new Miniature();
  const p = glazes(country, color);
  const stage = tier + 1;
  const street = "#dfbb86";
  const deck = .031;
  function shop(x: number, z: number, width: number, depth: number, height: number, style: number) {
    streetHouse(new Lot(m, p, x, z, width, depth, height, simple, deck), stage, style);
  }
  // The corner block rises first. The two wings lengthen along the lanes.
  shop(.136, -.14, .316, .292, .238 + tier * .057, 1);
  shop(-.212, -.158, .254, .28, .141 + tier * .041, 3);
  shop(.169, .193, .282, .243, .157 + tier * .032, 4);
  if (tier >= 2) shop(-.266, .105, .163, .193, .134 + tier * .02, 2);
  if (tier >= 3) shop(-.072, .284, .182, .145, .154, 5);

  // The front corner stays open, even when all four sides are occupied.
  m.box(street, 0, .015, 0, .74, .03, .74);
  m.box(porcelain, -.049, .031, 0, .058, .002, .732);
  m.box(porcelain, .15, .031, .04, .393, .002, .049);
  const x = -.122, z = .12;
  m.part("octagon", p.dark, x, .044, z, .134, .026, .134);
  m.part("octagon", "#ffb532", x, .062, z, .119, .012, .119);
  m.part("octagon", "#60cdd5", x, .07, z, .093, .008, .093);
  if (!simple) {
    m.part("octagon", porcelain, x, .09, z, .023, .042, .023);
    m.part("gem", "#ffb532", x, .121, z, .043, .042, .043);
  }
  // Pair of pollarded trees, also marking the entrance at distant zoom.
  for (const [tx,tz] of [[-.29,.294],[.298,-.259]]) {
    m.box(p.dark, tx,.069,tz, .019,.08,.019);
    m.part("gem", "#57953e", tx,.135,tz, .096,.142,.096);
  }
  const footprint = .76 + tier * .061;
  return m.finish().scale(footprint, 1, footprint);
}
