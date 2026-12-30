import { seededRandom } from "../../../game/map/random";
import { cityRoofHeight } from "../../../scene/buildingVisualTier";

export const districts = ["square", "exchange", "heritage", "gardens", "station"] as const;
export type District = typeof districts[number];
export interface Plot {
  kind: "landmark" | "house" | "heritage" | "exchange" | "hall" | "plaza" | "garden" | "conservatory" | "station" | "tree";
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  style: number;
}

function shuffle(values: number[], random: () => number) {
  for (let i = values.length - 1; i > 0; --i) {
    const j = Math.floor(random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

// Only the site and the architectural stage enter the plan. Detail meshes,
// flags, walls, ownership and paint can change without moving a street.
function earlyPlots(seed: number, stage: number): Plot[] {
  const random = seededRandom(`district:${seed}:${stage}`);
  const range = (a: number, b: number) => a + random() * (b - a);
  const plots: Plot[] = [];
  // Two perpendicular streets around the landmark. The same street retains
  // the corner as the city grows. Early settlements can leave it open.
  const corner = seededRandom(`street:${seed}`)() < .5 ? 0 : 1;
  const sparse = stage < 2 && random() < .35;
  const dense = stage === 4 || (stage === 3 && random() < .43);
  const count = sparse ? 2 : dense ? 4 : 3;
  const divided = random() < .7 ? corner : 1 - corner;
  const peak = [.24, .347, .399, .502, .574][stage];
  const heights = shuffle([.96, .50, .71, .84].slice(0, count), random);
  const styles = shuffle([0, 1, 2, 3], random);
  if (stage === 0 && count === 2) styles[1] = styles[0] ^ 1; // one granary, one house
  for (let side = 0; side < 2; side++) {
    const long = side === corner;
    const split = count === 4 || (count === 3 && side === divided);
    let start = range(-.465, -.399);
    let end = long ? range(.431, .467) : range(.108, .159);
    if (!split) {
      // Leave space for a yard at either end of an unbroken frontage.
      const yard = long ? range(.222, .396) : range(.034, .184);
      if (random() < .5) start += yard;
      else end -= yard;
    }
    const cut = start + (end - start) * range(.43, .57);
    const gap = range(.022, .036);
    const lots = split ? [[start, cut - gap], [cut + gap, end]] : [[start, end]];
    for (const [a, b] of lots) {
      const center = (a + b) / 2;
      const outer = range(.421, .47), inner = range(.205, .238);
      const cross = (outer + inner) / 2;
      // Long two-storey shopfronts need enough rise for their windows and roof.
      const minimum = stage >= 3 ? Math.min(.8, (b - a) * 1.2) : 0;
      const height = peak * Math.max(minimum, heights[plots.length] + range(-.047, .035));
      const style = styles[plots.length] + 4 * Math.floor(random() * 3);
      plots.push({
        kind: "house", height, style,
        x: side === 0 ? cross : center, z: side === 0 ? center : cross,
        width: side === 0 ? outer - inner : b - a, depth: side === 0 ? b - a : outer - inner,
      });
    }
  }
  return plots;
}

export interface CityPlan {
  district?: District;
  landmark: Plot;
  plots: Plot[];
}

// From level five onward the street plan and the identities of the occupied
// parcels belong to the site, not to the level or the present-day owner.
// Mirroring the parcels lets the sculptor keep each facade facing the light.
export function cityPlan(seed: number, stage: number, preview?: District): CityPlan {
  const h = cityRoofHeight(stage);
  if (stage < 5) return {
    landmark: { kind: "landmark", x: -.116, z: -.119, width: .598, depth: .54, height: h, style: stage },
    plots: earlyPlots(seed, stage),
  };

  const random = seededRandom(`boulevard:${seed}`);
  const choice = districts[Math.floor(random() * districts.length)];
  const district = preview ?? choice;
  const mirror = random() < .5;
  const roll = (a: number, b: number) => a + (b - a) * random();
  function parcel(kind: Plot["kind"], x: number, z: number, width: number, depth: number,
    height: number, style = Math.floor(random() * 12)): Plot {
    if (mirror) return { kind, x: -z, z: -x, width: depth, depth: width, height, style };
    return { kind, x, z, width, depth, height, style };
  }
  const plots: Plot[] = [];
  const tree = (x: number, z: number, d = .098) => plots.push(parcel("tree", x, z, d, d, d * 1.62));
  const house = (x: number, z: number, width: number, depth: number, fraction: number) =>
    plots.push(parcel("house", x, z, width, depth, fraction * h));
  let landmark: Plot;
  switch (district) {
    case "square": {
      const back = roll(.106, .155);
      landmark = parcel("landmark", back, -back, .508, .508, h, stage);
      const frontage = .341 + back * .84;
      house(-.35, -.224, .239, frontage, roll(.32, .47));
      house(.244, .349, .863 - frontage, .242, roll(.21, .335));
      plots.push(parcel("plaza", -.317, .317, .316, .316, .18));
      if (random() < .48) house(-.355, .087, .209, .113, roll(.157, .231));
      else tree(-.371, .093, .082);
      tree(-.197, -.412, .058);
      tree(-.066, .382, .102);
      break;
    }
    case "exchange": {
      // A glass gallery connects the only two high points across the street.
      const shift = roll(.151, .209);
      landmark = parcel("landmark", -shift, -.255, .364, .389, h, stage);
      plots.push(parcel("exchange", .284, shift - .009, .31, .336, h * roll(.615, .805)));
      plots.push(parcel("hall", -.183, .305, .522, .263, h * roll(.189, .272)));
      house(-.336, .062, .198, .151, roll(.161, .224));
      tree(-.445, -.319, .07);
      tree(.35, .421, .084);
      break;
    }
    case "heritage": {
      landmark = parcel("landmark", .212, -.208, .433, .448, h, stage);
      const keep = random() < .48 ? 1 : random() < .58 ? 2 : 3;
      plots.push(parcel("heritage", -.249, .23, .423, .448, roll(.406, .487) + keep * .042, keep));
      const cut = roll(-.293, -.202);
      house(-.267, (-.471 + cut) / 2, .364, cut + .471, roll(.392, .591));
      house(-.297, (cut - .015) / 2, .292, -cut - .091, roll(.253, .356));
      house(.303, .257, .289, .4, roll(.286, .47));
      for (const z of [.097, .232, .372]) tree(.084, z, .084);
      tree(-.082, -.132, .094);
      break;
    }
    case "gardens": {
      // A glazed rotunda faces a tree-lined garden. The tower sits at the
      // opposite end of the lawns with one taller flank in the background.
      const shift = roll(-.167, -.085);
      landmark = parcel("landmark", shift, -.218, .451, .46, h, stage);
      house(.327, -.285, .292, .34, roll(.438, .61));
      house(-.396, .183, .153, .262, roll(.177, .243));
      const dome = roll(.362, .416);
      plots.push(parcel("conservatory", .22, .247, dome, dome, h * roll(.28, .365)));
      plots.push(parcel("garden", -.161, .26, .282, .421, .19));
      tree(-.395, .412, .107);
      tree(.373, -.051, .103);
      break;
    }
    case "station": {
      // Occupied terraces descend from the rear tower to two vaulted sheds.
      const cut = roll(-.224, -.139);
      landmark = parcel("landmark", .217, -.222, .438, .441, h, stage);
      house(-.261, -.326, .401, .246, roll(.496, .647));
      house(-.376, -.057, .217, .206, roll(.31, .403));
      house(.335, .266, .297, .39, roll(.341, .483));
      plots.push(parcel("station", (cut + .117) / 2, .251, .117 - cut, .438, h * roll(.171, .243)));
      tree(-.361, .173, .119);
      tree(-.361, .336, .102);
      break;
    }
  }
  return { district, landmark, plots };
}
