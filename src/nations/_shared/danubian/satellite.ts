import { seededRandom } from "../../../game/map/random";
import type { BuildingVisualTier } from "../../../scene/buildingVisualTier";
import { Miniature } from "../../../scene/miniature";
import type { NationId } from "../../types";
import { streetHouse } from "./cityBlocks";
import { glazes, Lot, porcelain } from "./cityMasonry";

// Reserve all five lots before the first shop goes up. A higher yield extends
// a street without moving existing shops, the crossroads or the fountain.
export function townPlan(seed: number) {
  const random = seededRandom(`town:${seed}`);
  const between = (a: number, b: number) => a + random() * (b - a);
  const x = between(-.043, .061), z = between(-.061, .034);
  const left = between(-.19, -.156), right = between(.16, .187);
  const peak = Math.floor(random() * 3);
  const cut = between(.61, .79);
  const styles = [1, 2, 3, 4, 5, 7, 8, 9, 10, 11];
  const lot = (a: number, b: number, c: number, d: number, rise: number) => ({
    x: (a+b)/2, z: (c+d)/2, width: b-a, depth: d-c, rise,
    style: styles.splice(Math.floor(random() * styles.length), 1)[0],
  });
  const shops = [
    lot(x+.03, between(.287,.346), between(-.35,-.285), z-.03, peak === 0 ? 1 : cut),
    lot(-.345, x-.03, between(-.346,-.241), z-.03, peak === 1 ? 1 : between(.48,.73)),
    lot(x+.03, between(.253,.348), z+.03, .345, peak === 2 ? 1 : between(.52,.75)),
    lot(-.35, left, z+.022, right-.01, between(.42,.56)),
    lot(left+.019, x+.007, right+.019, .351, between(.38,.51)),
  ];
  if (random() < .5) [shops[3], shops[4]] = [shops[4], shops[3]];
  return { x, z, shops };
}

// Only the parent city has a national landmark, ramparts and a capital flag.
export function satellite(country: NationId, color: string, tier: BuildingVisualTier, simple: boolean, seed = 0) {
  const m = new Miniature(), p = glazes(country, color);
  const plan = townPlan(seed);
  const deck = .031;
  m.box("#dfbb86", 0, .015, 0, .74, .03, .74);
  m.box(porcelain, plan.x, .031, 0, .049, .002, .732);
  m.box(porcelain, 0, .0312, plan.z, .732, .002, .047);
  for (const {x,z,width,depth,rise,style} of plan.shops.slice(0, tier+2)) {
    const height = (.244 + tier*.065) * rise;
    streetHouse(new Lot(m, p, x, z, width, depth, height, simple, deck), tier+1, style);
  }

  const x = -.245, z = .245;
  m.part("octagon", p.dark, x, .044, z, .131, .026, .131);
  m.part("octagon", "#ffb532", x, .062, z, .117, .012, .117);
  m.part("octagon", "#60cdd5", x, .07, z, .094, .008, .094);
  if (!simple) {
    m.part("octagon", porcelain, x, .09, z, .023, .042, .023);
    m.part("gem", "#ffb532", x, .121, z, .043, .042, .043);
  }
  for (const [tx,tz] of [[-.327,.17],[-.177,.324]]) {
    m.box(p.dark, tx,.066,tz, .019,.07,.019);
    m.part("gem", "#57953e", tx,.121,tz, .086,.128,.086);
  }
  const footprint = .76 + tier * .061;
  return m.finish().scale(footprint, 1, footprint);
}
