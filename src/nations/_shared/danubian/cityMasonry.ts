import type { Miniature } from "../../../scene/miniature";
import type { NationId } from "../../types";

export const porcelain = "#fff5db";
export const gilt = "#ffbd36";
export const ink = "#243057";

// The roof glaze takes the owner's colour. The secondary cladding and glass
// stay local, so two custom factions can use the same architect.
const finishes = {
  imperia: { stone: "#ffdc9e", trim: "#de4834", dark: "#34276a", glass: "#285581", accent: "#32b7b0" },
  determia: { stone: "#d7cfc0", trim: "#a19b8a", dark: "#343f4c", glass: "#496779", accent: "#e18a3b" },
  nosta:    { stone: "#ffeac1", trim: "#ad442a", dark: "#522d49", glass: "#335579", accent: "#fffef4" },
  ida:      { stone: "#fff3cc", trim: "#ff9953", dark: "#712c65", glass: "#414790", accent: "#37cbcf" },
  rina:     { stone: "#e9ffe9", trim: "#2095a1", dark: "#0b3f56", glass: "#145279", accent: "#97ffe8" },
};

export function glazes(country: NationId, roof: string) {
  return { ...finishes[country], country, roof };
}

export type Glazes = ReturnType<typeof glazes>;
type Point = [number, number, number];
type Shape = Parameters<Miniature["part"]>[0];

// Shared by both the glazed shell and its raised radial ribs.
export function domeProfile(onion: boolean) {
  return onion
    ? [[.76, 0], [1, .26], [.89, .53], [.36, .81], [.09, 1]]
    : [[1, 0], [.96, .37], [.7, .75], [.38, .95], [.12, 1]];
}

// Plans are drawn on local lots (-½ … ½ across, 0 … 1 high). One assembly
// writes straight into the city's shared indexed mesh, including the trim.
export class Lot {
  constructor(readonly m: Miniature, readonly p: Glazes,
    readonly x: number, readonly z: number,
    readonly width: number, readonly depth: number, readonly height: number, readonly simple = false,
    readonly elevation = 0) { }

  // A quick way of drawing a tower, portal or skylight at the scale of a
  // parent building. Heights share the parent building's floor.
  wing(x: number, z: number, width: number, depth: number) {
    return new Lot(this.m, this.p, this.x + this.width * x, this.z + this.depth * z,
      this.width * width, this.depth * depth, this.height, this.simple, this.elevation);
  }

  at(x: number, y: number, z: number): Point {
    return [this.x + this.width * x, this.elevation + y * this.height, this.z + this.depth * z];
  }

  course(color: string, bottom: number, top: number, w: number, d = w, x = 0, z = 0, shape: Shape = "box") {
    this.m.part(shape, color, ...this.at(x, (bottom + top) / 2, z),
      w * this.width, (top - bottom) * this.height, d * this.depth);
  }

  line(color: string, from: Point, to: Point, size: number) {
    this.m.beam(color, this.at(...from), this.at(...to), size * this.width);
  }

  face(color: string, ...corners: Point[]) {
    this.m.face(color, corners.map(p => this.at(...p)));
  }

  // Positive depth points out of either street frontage. Small projecting
  // courses need only the three light-catching faces visible to the camera.
  wall(side: boolean, u: number, y: number, d: number): Point {
    return side ? [-d, y, u] : [u, y, d];
  }

  relief(color: string, side: boolean, offset: number, center: number, width: number,
    low: number, high: number, projection: number) {
    const a = center - width / 2, b = center + width / 2;
    const front = (u: number, y: number) => this.wall(side, u, y, offset + projection);
    const rear = (u: number, y: number) => this.wall(side, u, y, offset);
    this.face(color, front(a, low), front(b, low), front(b, high), front(a, high));
    this.face(color, front(a, high), front(b, high), rear(b, high), rear(a, high));
    if (side) this.face(color, front(b, low), rear(b, low), rear(b, high), front(b, high));
    else this.face(color, rear(a, low), front(a, low), front(a, high), rear(a, high));
  }

  // The camera sees +Z on the right and -X on the left. Arches and glass
  // are painted as flush quads/polygons on those faces only.
  window(color: string, side: boolean, offset: number, across: number,
    width: number, bottom: number, top: number, arch = false) {
    const window = (u: number, v: number): Point => side
      ? [-offset - .005, v, across + u * width] : [across + u * width, v, offset + .005];
    if (arch) {
      const shoulder = top - (top - bottom) * .24;
      this.face(color, window(-.5, bottom), window(.5, bottom), window(.5, shoulder),
        window(.24, top), window(-.24, top), window(-.5, shoulder));
    } else this.face(color, window(-.5, bottom), window(.5, bottom), window(.5, top), window(-.5, top));
  }

  // Deep sill, upper fanlight and optional divided lights. A group of
  // windows in a tall building shares one belt course across the floor.
  bay(side: boolean, offset: number, center: number, width: number, low: number, high: number,
    arch: boolean, glass = this.p.glass) {
    const h = high - low;
    this.window(glass, side, offset, center, width, low, high, arch);
    if (this.simple) return;
    const frame = this.p.stone;
    const transom = low + h * (arch ? .68 : .61);
    this.relief(porcelain, side, offset, center, width * 1.26, low - .103 * h, low + .025 * h, .032);
    this.relief(frame, side, offset, center, width, transom, transom + h * .097, .016);
    if (width * (side ? this.depth : this.width) > .042)
      this.relief(frame, side, offset, center, width * .095, low + .025 * h, transom, .014);
  }

  facade(color: string, bottom: number, top: number, width: number, depth: number,
    floors: number, bays: number, arch = false) {
    this.course(color, bottom, top, width, depth);
    const h = (top - bottom) / floors;
    for (const side of [true, false]) {
      const span = side ? depth : width;
      const offset = (side ? width : depth) * .5;
      const step = span / bays;
      for (let f = 0; f < floors; f++) {
        const y = bottom + h * f;
        for (let i = 0; i < bays; i++) {
          const glass = (i + f * 2 + Number(side)) % 7 === 2 ? "#ffa52f" : this.p.glass;
          this.bay(side, offset, step * (i + .5) - span * .5,
            step * .54, y + .20 * h, y + .81 * h, arch, glass);
        }
        if (!this.simple && f > 0)
          this.relief(porcelain, side, offset, 0, span, y - h * .047, y + h * .017, .021);
      }
      if (!this.simple) {
        for (const s of [-1, 1])
          this.relief(this.p.stone, side, offset, s * (span * .5 - .039), .073, bottom,
            top, .022);
      }
    }
  }

  // A freestanding gallery. Springing points follow the piers, and each
  // arched opening has a recessed soffit with a face on the spandrel above.
  arcade(side: boolean, offset: number, span: number, bays: number,
    bottom: number, top: number, depth: number, stone = porcelain) {
    const step = span / bays, radius = step * .39;
    const h = top - bottom, spring = bottom + h * .568;
    for (let i = 0; i <= bays; i++) {
      const u = -span / 2 + i * step;
      this.relief(stone, side, offset - depth, u, step * .225, bottom, top, depth);
      this.relief(this.p.stone, side, offset - depth, u, step * .358,
        spring - h * .09, spring, depth + .019);
      this.relief(this.p.stone, side, offset - depth, u, step * .33, bottom, bottom + h * .092, depth + .018);
      if (i === bays) continue;
      const arc = (j: number, d: number) => this.wall(side, u + step / 2 - radius * Math.cos(j * Math.PI / 6),
        spring + h * .333 * Math.sin(j * Math.PI / 6), d);
      for (let j = 0; j < 6; j++) {
        const a = arc(j, offset), b = arc(j + 1, offset);
        this.face(stone, a, b, [b[0], top, b[2]], [a[0], top, a[2]]);
        this.face(this.p.stone, b, a, arc(j, offset - depth), arc(j + 1, offset - depth));
      }
      this.relief(stone, side, offset, u + step / 2, step * .14, top - h * .14, top + h * .022, .017);
    }
  }

  steps(side: boolean, offset: number, center: number, width: number, rise: number, run: number, count = 3) {
    if (this.simple) return;
    for (let i = 0; i < count; i++) {
      this.relief(i === count - 1 ? porcelain : this.p.stone, side, offset, center,
        width * (1 - i * .049), rise * i / count, rise * (i + 1) / count, run * (count - i) / count);
    }
  }

  // Turned roofs share a profile on both axes. The progressively narrower
  // rings give each glazed facet a broad highlight at map scale.
  dome(color: string, y: number, height: number, diameter: number, x = 0, z = 0, onion = false) {
    const radius = diameter / 2;
    const ring = (r: number, v: number) => Array.from({ length: 10 }, (_, i): Point => {
      const a = i * Math.PI / 5;
      return [x + radius * r * Math.cos(a), y + height * v, z + radius * r * Math.sin(a)];
    });
    const rings = domeProfile(onion).map(([r, v]) => ring(r, v));
    for (let j = 1; j < rings.length; j++) {
      const a = rings[j - 1], b = rings[j];
      for (let i = 0; i < a.length; i++) {
        const next = (i + 1) % a.length;
        this.face(color, a[i], b[i], b[next], a[next]);
      }
    }
    this.face(color, ...rings.at(-1)!.reverse());
  }

  gable(color: string, bottom: number, top: number, w = 1, d = 1, wall = this.p.stone) {
    const a = w / 2, b = d / 2;
    const l: Point = [-a, bottom, b], r: Point = [a, bottom, b], tip: Point = [0, top, b];
    const back: Point = [0, top, -b];
    this.face(wall, l, r, tip);
    this.face(color, l, tip, back, [-a, bottom, -b]);
    this.face(color, r, [a, bottom, -b], back, tip);
    this.face(color, [-a, bottom, -b], back, [a, bottom, -b]);
  }

  // A hipped Liao roof has a raised ridge, shallow rakes towards the
  // corners and an upswept lower skirt. The fascia follows the actual eave.
  eaves(color: string, bottom: number, top: number, width = 1, depth = width) {
    const h = top - bottom;
    const ring = (size: number, v: number, lift: number, d: number): Point[] =>
      [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]].map(([u, w]) =>
        [u * width * size / 2, bottom + h * (v + Math.abs(u * w) * lift), w * depth * d / 2]);
    const cornice = ring(1, 0, .21, 1);
    const courses = [cornice, ring(1, .11, .21, 1), ring(.67, .38, .09, .56), ring(.60, 1, 0, .044)];
    for (let j = 1; j < courses.length; j++) {
      const a = courses[j - 1], b = courses[j];
      for (let i = 0; i < a.length; i++) {
        const n = (i + 1) % a.length;
        const glaze = j === 1 ? gilt : color;
        this.face(glaze, a[i], b[i], b[n]);
        this.face(glaze, a[i], b[n], a[n]);
      }
    }
    this.course(gilt, top - h * .08, top, .72 * width, .057 * depth);
    if (this.simple) return;
    // Buff ridges turn into the four descending hips. The prismatic rolls
    // lie on both slopes, so a changing pitch is readable at a distance.
    for (const i of [0, 2, 4, 6]) {
      this.line(this.p.dark, courses[1][i], courses[2][i], .032 * width);
      this.line(this.p.dark, courses[2][i], courses[3][i], .028 * width);
    }
    for (const sign of [-1, 1]) {
      for (const u of [-.78, -.52, -.26, 0, .26, .52, .78]) {
        const t = Math.abs(u);
        const a: Point = [u * width * .414, bottom + h * (.127 + t * .177), sign * depth * .50];
        const b: Point = [u * width * .321, bottom + h * (.396 + t * .085), sign * depth * .28];
        const c: Point = [u * width * .287, top - h * .05, sign * depth * .037];
        this.line(color, a, b, .016 * width);
        this.line(color, b, c, .016 * width);
      }
      for (const x of [-.34, -.17, 0, .17, .34])
        this.course(this.p.dark, bottom - .071 * h, bottom + .045 * h, .036 * width, .142 * depth, x * width, sign * .42 * depth);
    }
  }

  clock(y: number, offset: number, size: number, corner = true) {
    for (const side of corner ? [true, false] : [false]) {
      // A circle in world coordinates even on a narrow tower.
      const diameter = this.width * size;
      const center = this.at(side ? -offset : 0, y, side ? 0 : offset);
      for (const [i, color] of [this.p.dark, porcelain].entries()) {
        const w = diameter * (1 - .21 * i), d = .006 * (1 + i);
        this.m.part("drum", color, center[0], center[1], center[2],
          w, d, w, side ? 0 : Math.PI / 2, 0, side ? Math.PI / 2 : 0);
      }
      const hour = center.slice() as Point;
      const minute = center.slice() as Point;
      center[side ? 0 : 2] += side ? -.007 : .007;
      hour[side ? 0 : 2] = minute[side ? 0 : 2] = center[side ? 0 : 2];
      hour[side ? 2 : 0] += .25 * diameter;
      minute[1] += .32 * diameter;
      this.m.beam(ink, center, hour, diameter * .09);
      this.m.beam(ink, center, minute, diameter * .09);
    }
  }
}
