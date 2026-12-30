import { gilt, porcelain, type Lot } from "../_shared/danubian/cityMasonry";
import { lantern } from "../_shared/danubian/cityRoofs";
import { balcony } from "../_shared/danubian/streets";

type Point = [number, number, number];

// The lighthouse deck is cantilevered over the lookout. Narrow metal hips
// divide each sloped plane above an open balustrade and glazing bars.
function lookout(lot: Lot, y: number, h: number, first: boolean) {
  const { stone, roof, dark, trim, accent } = lot.p;
  lot.course(dark, y, y + h * .74, .612, .619, 0, 0, "octagon");
  lot.course(accent, y + h * .113, y + h * .423, .644, .648, 0, 0, "octagon");
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    lot.course(stone, y, y + h * .646, .067, .067, s * .25, t * .25);
    if (!lot.simple) {
      lot.course(trim, y + h * .437, y + h * .54, .121, .122, s * .25, t * .25);
      lot.line(stone, [s * .254, y + h * .316, t * .249], [s * .414, y + h * .592, t * .41], .043);
      lot.line(trim, [s * .491, y + h * .685, t * .491], [s * .192, y + h * .99, t * .191], .026);
    }
  }
  if (!lot.simple) {
    for (const side of [true, false]) {
      for (const u of [-.176, -.088, 0, .088, .176]) {
        const d = .33 - Math.abs(u) * .349;
        lot.relief(dark, side, d - .048, u, .019, y + h * .061, y + h * .523, .058);
      }
      for (const u of [-.281, 0, .281])
        lot.line(roof, lot.wall(side, u, y + .687 * h, .496), lot.wall(side, u * .38, y + h, .187), .022);
      lot.relief(trim, side, .227, 0, .648, y + h * .419, y + h * .48, .111);
      if (first) balcony(lot, side, .285, 0, .675, y, h * .234, .134);
    }
    for (const x of [-.37, .37]) {
      lot.course(gilt, y + h * .292, y + h * .591, .027, .027, x, .343);
      lot.course(porcelain, y + h * .21, y + h * .441, .066, .067, x, .343, "octagon");
      lot.course(gilt, y + h * .407, y + h * .465, .073, .074, x, .343, "spire4");
    }
  }
  lot.course(trim, y + h * .536, y + h * .609, .935);
  lot.course(gilt, y + h * .608, y + h * .677, .999);
  lot.course(roof, y + h * .67, y + h, 1, 1, 0, 0, "hip");
}

// Each opposing arc is laid out in world space. The central gem and open
// spaces remain circular even when the later towers become much narrower.
function meridian(lot: Lot, stage: number) {
  const { trim, accent, dark } = lot.p;
  lot.course(gilt, .638, .712, .405, .407, 0, 0, "octagon");
  lot.course(dark, .691, .732, .432, .431, 0, 0, "octagon");
  lot.course(gilt, .729, .743, .498, .498, 0, 0, "octagon");
  // The sole ring on the first observatory spans the upper lookout.
  const radius = stage === 4 ? .192 : .144;
  const r = lot.height * radius;
  for (const axis of stage > 4 ? [1, -1] : [1]) {
    const steps = lot.simple ? 12 : 20;
    const ring = (i: number, scale = 1): Point => {
      const a = i * 2 * Math.PI / steps;
      const tilt = axis === 1 ? Math.PI / 4 : -Math.PI / 10;
      const d = scale * r * Math.cos(a);
      return [lot.x + d * Math.cos(tilt), lot.elevation + lot.height * (.982 - radius) + scale * r * Math.sin(a), lot.z + d * Math.sin(tilt)];
    };
    for (let i = 0; i < steps; i++) {
      lot.m.beam(axis === 1 ? gilt : trim, ring(i), ring(i + 1), lot.height * .021);
      if (!lot.simple && axis === 1) {
        if (i % 5 === 0) lot.m.part("crown", gilt, ...ring(i), r * .27, r * .27, r * .27);
        else lot.m.beam(porcelain, ring(i, .814), ring(i), r * .052);
      }
    }
    if (!lot.simple && axis === 1) lot.m.beam(dark, ring(0), ring(steps / 2), lot.height * .01);
  }
  lot.course(accent, .768, .911, .232, .232, 0, 0, "gem");
  lot.course(gilt, .949, 1, .083, .084, 0, 0, "gem");
}

// Harbour instruments, lantern decks and a free-standing meridian ring.
export function tideTower(lot: Lot, stage: number) {
  const { stone, roof, dark, trim } = lot.p;
  const base = [.12, .16, .21, .22, .29, .354][stage - 1];
  const decks = stage < 2 ? 1 : stage < 4 ? 2 : 3;
  const instrument = stage >= 4;
  const shoulder = instrument ? .655 : stage === 1 ? .661 : .758;
  lot.course(dark, 0, lot.simple ? base : base * .76, .819, .82, 0, 0, "octagon");
  lot.course(stone, base * .21, base * .803, .84, .84, 0, 0, "octagon");
  if (!lot.simple) {
    lot.course(trim, base * .76, base, .916, .916, 0, 0, "octagon");
    lot.steps(false, .389, 0, .327, .872 * base, .142);
    for (const side of [true, false]) for (const s of [-1, 1]) {
      lot.relief(dark, side, .358, .129 * s, .092, base * .229, base * .714, .043);
      lot.relief(stone, side, .38, .193 * s, .053, base * .159, base * .821, .026);
    }
    if (stage > 3) for (const s of [-1, 1]) {
      const wing = lot.wing(.309 * s, -.291, .29, .317);
      wing.facade(stone, .016, base * .89, .851, .871, 2, 2, true);
      wing.course(roof, base * .869, base * 1.092, 1, .991, 0, 0, "hip");
    }
  }
  const step = (shoulder - base) / decks;
  for (let i = 0; i < decks; i++) {
    const span = 1 - i * (stage === 2 ? .297 : .161);
    lookout(lot.wing(0, 0, span, span), base + i * step, step, i === 0);
  }
  if (instrument) return meridian(lot, stage);
  if (stage === 3) for (const x of [-.373, .373]) {
    lot.course(dark, .424, .851, .117, .119, x, -.086, "octagon");
    lot.course(gilt, .829, .873, .227, .223, x, -.086, "octagon");
    lot.course(roof, .891, .969, .117, .118, x, -.086, "spire");
    if (lot.simple) lot.course(stone, .87, .907, .087, .088, x, -.086);
    else {
      lot.course(trim, .691, .813, .102, .127, x, -.086, "octagon");
      lot.course(stone, .876, .917, .103, .113, x, -.086, "octagon");
      lot.course(gilt, .891, .916, .132, .143, x, -.086, "octagon");
      lot.line(dark, [x, .813, -.086], [0, .787, -.034], .018);
    }
  }
  const light = stage === 1 ? lot.wing(0, 0, 1.341, 1.341) : lot;
  lantern(light, shoulder - .008, .873, .367, porcelain, lot.p.glass);
  light.course(gilt, .848, .874, .481, .479, 0, 0, "octagon");
  light.course(roof, .865, .967, .507, .513, 0, 0, "spire");
  lot.course(gilt, .932, 1, .081, .083, 0, 0, "gem");
  if (!lot.simple) for (let i = 0; i < 8; i++) {
    const a = Math.PI * i / 4;
    light.line(trim, [.253 * Math.cos(a), .866, .254 * Math.sin(a)], [0, .967, 0], .017);
  }
}
