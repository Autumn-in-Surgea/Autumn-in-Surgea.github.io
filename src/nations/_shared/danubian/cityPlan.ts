import { seededRandom } from "../../../game/map/random";

interface Plot {
  kind: "house" | "office" | "bank" | "arcade";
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
export function cityPlan(seed: number, stage: number): Plot[] {
  const random = seededRandom(`district:${seed}:${stage}`);
  const range = (a: number, b: number) => a + random() * (b - a);
  const plots: Plot[] = [];
  if (stage < 5) {
    // Two perpendicular streets around the landmark. The same street retains
    // the corner as the town grows. Early settlements can leave it open.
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

  // Twelve parcels frame the civic centre. Deal each roof type once per
  // block of four, with a separate order for the heights and street widths.
  const towers = stage === 6;
  const heights = towers ? [.655, .784, .94, 1.104] : [.342, .437, .524, .629];
  const front = towers ? [.484, .546, .62, .681] : [.3, .346, .379, .42];
  for (let block = 0; block < 3; block++) {
    const styles = shuffle([0, 1, 2, 3], random);
    const tiers = shuffle([0, 1, 2, 3], random);
    const narrow = Math.floor(random() * 4);
    for (let j = 0; j < 4; j++) {
      const i = plots.length, side = Math.floor(i / 3);
      const u = (i % 3) * .25 - .375;
      const [x, z] = [[-.375, u], [u, .375], [.375, -u], [-u, -.375]][side];
      const width = j === narrow ? range(.21, .217) : range(.221, .235);
      const depth = range(.218, .234);
      // Leave a lower shoulder behind the crown and step down towards the camera.
      const h = (x < 0 && z > 0 ? front : heights)[tiers[j]];
      const height = i === 9 ? Math.min(h, towers ? .939 : .562) : h;
      plots.push({ kind: "office", x, z, width, depth, height, style: block * 4 + styles[j] });
    }
  }
  // The bank and two arcades line the central crossroads.
  const center = shuffle([0, 1, 2, 3], random);
  plots.push({ kind: "bank", x: .147, z: -.08, width: .158, depth: .275, height: towers ? 1.063 : .765, style: center[0] });
  for (const side of [-1, 1]) plots.push({
    kind: "arcade", x: side * .119, z: .148, width: .208, depth: .16, height: (towers ? .829 : .625) - .05 * side,
    style: center[side < 0 ? 1 : 2],
  });
  return plots;
}
