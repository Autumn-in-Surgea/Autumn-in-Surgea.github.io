import { domeProfile, gilt, porcelain, type Lot } from "./cityMasonry";

type Point = [number, number, number];

// Two changes of pitch make room for an inhabited attic. Capped dormers
// break the lower pitch; the roof ridge follows the long side of the lot.
export function mansard(lot: Lot, glaze: string, low: number, high: number, across: boolean) {
  const h = high - low;
  const at = (u: number, y: number, v: number): Point =>
    across ? [u, low + y * h, v] : [-v, low + y * h, u];
  const course = [[.50, 0], [.308, .67], [0, .945], [-.308, .67], [-.50, 0]];
  const end = (u: number) => course.map(([v, y]) => at(u, y, v));
  const a = end(-.5), b = end(.5);
  for (let i = 1; i < a.length; i++) lot.face(glaze, a[i - 1], b[i - 1], b[i], a[i]);
  lot.face(lot.p.stone, ...a);
  lot.face(lot.p.stone, ...b.reverse());
  if (lot.simple) return;
  lot.course(glaze, high - h * .074, high, across ? .99 : .079, across ? .079 : .99);
  const count = (across ? lot.width : lot.depth) > .27 ? 3 : 2;
  for (let i = 0; i < count; i++) {
    const u = (i + .5) / count - .5, w = .466 / count;
    lot.relief(porcelain, !across, .295, u, w, low + h * .136, low + h * .603, .185);
    lot.window(lot.p.dark, !across, .48, u, w * .56, low + h * .199, low + h * .547);
    const l = at(u - w * .64, .603, .502), r = at(u + w * .64, .603, .502);
    const peak = at(u, .815, .502), back = at(u, .815, .175);
    lot.face(porcelain, l, r, peak);
    lot.face(glaze, l, peak, back, at(u - w * .64, .603, .175));
    lot.face(glaze, r, at(u + w * .64, .603, .175), back, peak);
  }
  // Flashed bends catch a single narrow band of light above the windows.
  const size = .012 * Math.min(1, lot.depth / lot.width);
  for (const s of [-1, 1])
    lot.line(glaze, at(-.49, .68, s * .31), at(.49, .68, s * .31), size);
}

// Ribs are fitted to the actual polygonal dome profile, including the
// sharper flare of the northern bulb. Narrow ribs leave the base glaze intact.
export function ribbedDome(lot: Lot, color: string, y: number, rise: number, width: number, onion = false, ribColor = color) {
  lot.dome(color, y, rise, width, 0, 0, onion);
  if (lot.simple) return;
  const profile = domeProfile(onion);
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5;
    const point = ([r, v]: number[]): Point =>
      [width * .5 * r * Math.cos(a), y + v * rise, width * .5 * r * Math.sin(a)];
    for (let j = 1; j < profile.length; j++)
      lot.line(ribColor, point(profile[j - 1]), point(profile[j]), .019 * width);
  }
}

export function cupola(lot: Lot, low: number, top: number, color: string) {
  const rise = top - low;
  lot.course(lot.p.dark, low, low + rise * .23, .81, .81, 0, 0, "octagon");
  lot.course(porcelain, low + rise * .188, low + rise * .269, .96, .96, 0, 0, "octagon");
  lot.dome(color, low + rise * .269, rise * .578, .938);
  lot.course(gilt, low + rise * .8, top, .139, .139, 0, 0, "gem");
}

export function terrace(lot: Lot, offset: number, low: number, top: number, color: string) {
  const w = offset, h = top - low;
  // Tuck the slab inside the parapet so only the parapet owns the outer face.
  lot.course(lot.p.dark, low, low + h * .42, lot.simple ? w : w - .049);
  if (lot.simple) return;
  for (const s of [-1, 1]) {
    lot.course(color, low, top, w, .049, 0, s * (w - .049) / 2);
    lot.course(color, low, top, .049, w - .098, s * (w - .049) / 2, 0);
  }
}

// A platform with an arched glass lantern. The ribs and end walls follow
// the same shallow barrel section so no opaque roof hides underneath.
export function skylight(lot: Lot, y: number, height: number) {
  const at = (i: number, z: number): Point => {
    const a = i * Math.PI / 6;
    return [-.468 * Math.cos(a), y + height * Math.sin(a), z];
  };
  lot.course(lot.p.stone, y - height * .168, y, 1);
  const front: Point[] = [];
  for (let i = 0; i <= 6; i++) {
    front.push(at(i, .48));
    if (i === 6) break;
    lot.face(i < 3 ? lot.p.glass : lot.p.accent, at(i, .48), at(i + 1, .48), at(i + 1, -.48), at(i, -.48));
    for (const z of [-.48, 0, .48]) lot.line(porcelain, at(i, z), at(i + 1, z), .041);
  }
  lot.face(lot.p.glass, ...front.reverse());
}

// Small, broad-flue chimneys and ceramic bonnets cap the street houses.
export function chimney(lot: Lot, x: number, z: number, y: number, top: number, w: number, color: string) {
  lot.course(color, y, top - .018, w, w, x, z);
  lot.course(lot.p.stone, top - .073, top - .031, w * 1.33, w * 1.31, x, z);
  lot.course(lot.p.dark, top - .031, top, w * .81, w * .81, x, z);
}

// Open lantern. Each pier is built outside the drum so light passes all
// the way through the gallery at grazing angles.
export function lantern(lot: Lot, low: number, high: number, width: number,
  column: string, panels: string, count = 8) {
  const h = high - low;
  lot.course(panels, low, high, width * .76, width * .76, 0, 0, "octagon");
  lot.course(column, low, low + h * .117, width, width, 0, 0, "octagon");
  lot.course(column, high - h * .128, high, width, width, 0, 0, "octagon");
  if (lot.simple) return;
  for (let i = 0; i < count; i++) {
    const a = i * 2 * Math.PI / count;
    const x = width * .417 * Math.sin(a), z = width * .417 * Math.cos(a);
    lot.course(column, low + h * .108, high - h * .12, width * .073, width * .071, x, z);
    lot.course(column, high - h * .232, high - h * .103, width * .114, width * .114, x, z);
  }
}

// A lantern or cupola sits on a glazed drum. Each opening follows the
// tangent of the drum, with a tall inset fanlight above a narrow sill.
export function clerestory(lot: Lot, low: number, high: number, span: number, color: string) {
  const h = high - low;
  lot.course(color, low, high, span, span, 0, 0, "drum");
  if (lot.simple) return;
  for (let i = 0; i < 12; i++) {
    const angle = Math.PI * (i + .5) / 6;
    const at = (u: number, v: number, r: number): Point => [
      span * (r * Math.sin(angle) + u * Math.cos(angle)), low + h * v,
      span * (r * Math.cos(angle) - u * Math.sin(angle)),
    ];
    lot.face(lot.p.glass, at(-.073, .14, .487), at(.073, .14, .487),
      at(.073, .602, .487), at(.038, .785, .487), at(-.038, .785, .487), at(-.073, .602, .487));
    lot.line(porcelain, at(-.088, .122, .49), at(.088, .122, .49), span * .029);
    lot.line(porcelain, at(-.129, .022, .485), at(-.129, .96, .485), span * .033);
  }
}
