import { gilt, porcelain, type Lot } from "../_shared/danubian/cityMasonry";
import { clerestory, lantern, ribbedDome } from "../_shared/danubian/cityRoofs";
import { balcony } from "../_shared/danubian/streets";

// Ivory campanile. The gap around the bell is open on all four sides, and
// double bands of terracotta distinguish each landing from the white shaft.
function bellTower(lot: Lot, stage: number, top: number) {
  const { roof, dark, trim, stone } = lot.p;
  const y = top - .297;
  const floors = stage === 2 ? 2 : 3;
  lot.facade(stone, 0, y, .898, .921, floors, 1, true);
  lot.course(porcelain, y - .046, y, 1);
  lot.course(trim, y - .018, y + .01, 1.02);
  lot.course(roof, top - .163, top - .129, .96);
  lot.course(porcelain, top - .143, top - .117, 1.013);
  if (lot.simple) lot.course(dark, y, top - .152, .769);
  else {
    for (const side of [false, true]) {
      lot.arcade(side, .451, .713, 1, y, top - .152, .165);
      for (const s of [-1, 1])
        lot.relief(porcelain, side, .443, .372 * s, .107, 0, y - .019, .064);
    }
    for (const s of [-1, 1]) lot.course(porcelain, y, top - .15, .157, .162, .371 * s, -.376);
    lot.course(dark, y + .087, top - .143, .166, .174, 0, 0);
    lot.course(gilt, y + .035, y + .11, .368, .368, 0, 0, "hip");
    lot.course(gilt, y + .017, y + .054, .487, .487, 0, 0, "octagon");
    lot.course(dark, y + .001, y + .035, .119, .112, 0, 0, "gem");
    for (let i = 1; i < floors; i++) lot.course(trim, y * i / floors - .007, y * i / floors + .005, .956);
    balcony(lot, false, .457, 0, .852, .447 * y, .136 * y, .135);
  }
  if (stage === 2) lot.course(roof, top - .117, top, .979, .993, 0, 0, "hip");
  else {
    lot.dome(roof, top - .118, .108, .978);
    lot.course(gilt, top - .039, top, .174, .174, 0, 0, "gem");
  }
}

// The outer loggia is continuous across both street faces. Recessed
// shutters follow each arch along the court of the central island hall.
function loggia(lot: Lot, y: number, stage: number) {
  const { trim, dark, stone, roof } = lot.p;
  const floors = Math.ceil(stage * .654);
  lot.course(trim, 0, .053, .937);
  lot.course(porcelain, .045, .077, .953);
  lot.facade(stone, .073, y - .064, .732, .73, floors, 3, true);
  lot.course(trim, y - .064, y - .028, .941, .94);
  lot.course(porcelain, y - .028, y, 1);
  lot.steps(false, .472, 0, .401, .074, .084);
  if (lot.simple) return;
  const arch = (y - .141) / (floors > 2 ? 2 : 1);
  for (const side of [true, false]) {
    lot.arcade(side, .462, .809, 3, .076, .077 + arch, .058);
    if (floors > 2) {
      const sill = .076 + arch;
      lot.relief(roof, side, .397, 0, .922, sill - .008, sill + .012, .087);
      lot.arcade(side, .441, .818, 3, sill + .012, y - .067, .049, stone);
      balcony(lot, side, .419, 0, .83, sill, .05, .081);
    }
    lot.relief(dark, side, .361, 0, .213, .067, .076 + arch * .813, .018);
    lot.relief(trim, side, .381, 0, .191, .078, .079 + arch * .649, .007);
    lot.relief(stone, side, .39, 0, .017, .078, .087 + arch * .607, .009);
    for (const x of [-.311, -.172, .172, .311]) {
      lot.relief(roof, side, .361, x, .037, .094, .091 + .676 * arch, .018);
      lot.relief(trim, side, .467, x, .044, y - .056, y - .032, .016);
    }
  }
}

// Coral vaults rise above stepped island terraces. A glazed drum carries a
// tiled dome, later surrounded by a group of bells overlooking the harbour.
export function arcades(lot: Lot, stage: number) {
  const { roof, stone, glass, trim, dark } = lot.p;
  const terrace = [.294, .58, .466, .529, .58, .67][stage - 1];
  const top = stage <= 3 ? .988 : .879;
  const diameter = [.85, .656, .928, .874, .76, .76][stage - 1];
  loggia(lot, terrace, stage);
  if (stage === 2 || stage >= 4) {
    const gallery = lot.wing(.322, -.308, .34, .389);
    gallery.facade(roof, .082, terrace, .908, .903, 2, 2, true);
    gallery.course(porcelain, terrace, terrace + .031, 1);
    if (!lot.simple) {
      gallery.course(trim, terrace + .03, terrace + .047, .898);
      gallery.dome(roof, terrace + .047, .079, .723);
    }
  }
  const drum = terrace + (top - terrace) * .327;
  clerestory(lot, terrace, drum, diameter * .928, stone);
  lot.course(trim, drum - .021, drum + .003, diameter * 1.025, diameter * 1.025, 0, 0, "drum");
  lot.course(porcelain, drum, drum + .016, diameter, diameter, 0, 0, "drum");
  ribbedDome(lot, roof, drum + .016, top - drum - .043, diameter);
  lot.course(gilt, top - .064, stage < 4 ? 1 : top + .017, .087, .091, 0, 0, "gem");
  if (stage === 1) {
    // The little entrance domes rest on the corners of the arcade.
    for (const u of [-.361,.361]) {
      const porch = lot.wing(u,u,.247,.258);
      porch.course(stone, .268, .412, .973, .973, 0, 0, "octagon");
      porch.dome(roof, .408, .116, 1.041);
    }
  } else if (stage === 2) {
    bellTower(lot.wing(-.33, .316, .362, .377), stage, .954);
  } else if (stage === 3) {
    for (const x of [-.343, .343]) {
      const turret = lot.wing(x, x, .321, .325);
      turret.course(porcelain, 0, .516, .949, .949, 0, 0, "octagon");
      clerestory(turret, .276, .502, .938, stone);
      lantern(turret, .5, .606, .961, stone, glass);
      turret.course(trim, .589, .62, 1.038, 1.034, 0, 0, "octagon");
      turret.dome(roof, .613, .159, 1.03);
      turret.course(gilt, .749, .794, .167, .169, 0, 0, "gem");
    }
  } else if (stage >= 4) {
    for (const x of stage === 4 ? [.35] : [-.35, .35]) {
      // The seaward bell rises clear of the dome on the new fifth-tier street.
      const peak = stage === 5 && x > 0 ? 1.044 : 1;
      bellTower(lot.wing(x, .355, .291, .293), stage, peak);
    }
    if (!lot.simple) {
      lot.course(dark, top - .041, top - .019, .099, .099, 0, 0, "octagon");
      lot.course(gilt, top - .027, top + .062, .06, .059, 0, 0, "gem");
    }
  }
}
