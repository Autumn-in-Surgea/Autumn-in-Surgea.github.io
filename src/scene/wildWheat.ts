import { Miniature } from "./miniature";

type Point = [number, number, number];

const centres = [-.3, -.1, .1, .3];
export function wheatPositions(farm: boolean) {
  // Tighten the rows to leave room for the barn at the back.
  const rows = farm ? [-.135, .01, .155, .3] : centres;
  return centres.flatMap(x => rows.map((z): Point => [x, 0, z]));
}

// The plain itself remains visible between the ears. One low plant per
// patch, with the same spacing in both detail tiers and a shared wind.
export function wildWheat(simple: boolean, variant = 0, farm = false) {
  const m = new Miniature();
  addWheat(m, simple, variant, farm);
  return m.finish();
}

export function addWheat(m: Miniature, simple: boolean, variant: number, farm: boolean) {
  // Four unbroken furrows sit below the road surface, even at junctions.
  if (farm) for (const [i, x] of centres.entries()) {
    const w = .089;
    m.face(i % 2 ? "#bc7541" : "#cb874b",
      [[x-w,.002,-.2],[x-w,.002,.37],[x+w,.002,.37],[x+w,.002,-.2]]);
  }
  for (const [i, [x, , z]] of wheatPositions(farm).entries()) {
    const phase = i * 4.3 + variant * 1.7;

    const s = .93 + .07 * Math.sin(phase * 1.8);
    const lean = .29 + .12 * Math.cos(phase);
    // Local horizontal axis follows the camera, so paired kernels read
    // as the two sides of an ear even at the usual board zoom.
    function point(y: number, side = 0, front = 0): Point {
      const u = (side + (y - .047) * lean) * s * Math.SQRT1_2;
      return [x + u - front, y * s, z + u + front];
    }
    if (simple) {
      // Short plants keep the same shallow root as full-height stalks.
      m.part("gem", "#eaa137", ...point(.04), .062, .083 * s, .059);
      m.part("gem", "#ffdf77", ...point(.088), .057, .093, .054, .23, 0, -.23);
      continue;
    }
    // A tilted square stem dips by half its diagonal times sin(tilt).
    // Seat that corner just below the soil, keeping the ear in place.
    const stem = .014;
    const dip = stem * Math.SQRT1_2 * lean / Math.hypot(1, lean);
    m.beam("#a56f29", point((dip - .001) / s), point(.09), stem);
    for (const d of [-1, 1]) {
      m.part("gem", d < 0 ? "#c68727" : "#ebb33c", ...point(.031, d * .023),
        .029, .082, .028, d * .59, 0, -d * .59);
      for (let k = 0; k < 2; k++) {
        const y = .059 + k * .027 + d * .003;
        m.part("gem", k ? "#ffc744" : "#e99821", ...point(y, d * .014),
          .034, .06, .035, d * .46 + .13, 0, -d * .46 - .13);
      }
    }
    m.part("gem", "#ffe883", ...point(.109), .033, .056, .034, lean * .7, 0, -lean * .7);
  }
}
