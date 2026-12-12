import type { Miniature } from "../../../scene/miniature";
import { gilt, porcelain, type Glazes, type Lot } from "./cityMasonry";
import { chimney, mansard, skylight, terrace } from "./cityRoofs";

const brick = "#bd6944", cedar = "#8b4336";
type Point = [number, number, number];

// The public square stays unpaved. A few bollards at the corners of the
// central lot establish scale without closing the end of the side street.
export function courtFurniture(m: Miniature, p: Glazes, stage: number) {
  const { country, dark, trim, stone, roof } = p;
  if (stage === 0) {
    for (let i = 0; i < 5; i++) {
      const z = -.173 + i * .073;
      m.box(cedar, -.446, .043, z, .025, .086, .024);
      m.part("spire4", cedar, -.446, .093, z, .025, .019, .024);
    }
    for (const y of [.029, .061]) m.box(cedar, -.45, y, -.027, .017, .013, .321);
    // Threshing baskets and a turned-over lid beside the door.
    for (const x of [-.368, -.283]) {
      m.part("octagon", trim, x, .036, .149, .077, .072, .075);
      m.part("octagon", dark, x, .053, .149, .082, .013, .081);
      m.part("gem", stone, x, .075, .149, .077, .048, .074);
    }
    return;
  }
  const x = -.441, z = .138;
  const h = .117 + stage * .012;
  m.box(stone, x, .019, z, .078, .038, .078);
  m.box(dark, x, h * .427, z, .018, .782 * h, .018);
  if (country === "determia") {
    m.box(trim, x, h * .917, z, .039, h * .27, .039);
    m.box(p.accent, x, h * 1.013, z, .042, .021, .043);
  } else {
    m.part("octagon", porcelain, x, h * .889, z, .042, h * .314, .042);
    m.part("hip", roof, x, h * 1.085, z, .069, .031, .069);
    m.part("gem", gilt, x, h * 1.199, z, .021, .032, .021);
  }
  const tx = -.456, tz = -.249;
  if (country === "determia") {
    for (const d of [-.068, 0, .068]) {
      m.box(stone, tx, h * .379, tz + d, .047, h * .757, .039);
      m.box(roof, tx, h * .671, tz + d, .053, .019, .046);
    }
    return;
  }
  m.part("octagon", country === "ida" ? brick : stone, tx, .022, tz, .083, .044, .083);
  m.box(cedar, tx, .076, tz, .026, .103, .022);
  if (country === "ida") {
    m.part("crown", "#328777", tx, h * .943, tz, .125, .102, .104);
    for (const u of [-.029, .027]) m.part("gem", gilt, tx - .047, h * .916, tz + u, .028, .031, .031);
  } else {
    m.part("spire", "#146469", tx, h * .893, tz, .114, .168, .118);
    m.part("spire", country === "nosta" ? porcelain : "#328979", tx, h * 1.275, tz, .096, .119, .102);
  }
}

// A glazed corner follows one arc through all floors. Outer spandrels
// overlap the uprights but never cover the recessed continuous windows.
export function bowFront(lot: Lot, bottom: number, top: number, floors: number, color: string) {
  const at = (i: number, y: number, r: number): Point => {
    const t = Math.PI * i / 12;
    return [-.026 - r * Math.cos(t), y, .026 + r * Math.sin(t)];
  };
  const strip = (paint: string, low: number, high: number, r: number) => {
    const cap: Point[] = [];
    for (let i = 0; i < 6; i++) {
      lot.face(paint, at(i, low, r), at(i + 1, low, r), at(i + 1, high, r), at(i, high, r));
      cap.push(at(i, high, r));
    }
    lot.face(paint, ...cap, at(6, high, r), at(0, high, 0));
  };
  const h = (top - bottom) / floors;
  for (let i = 0; i < floors; i++) {
    const y = bottom + i * h;
    strip(color, y, y + .32 * h, .463);
    strip(lot.p.glass, y + .321 * h, y + .9 * h, .412);
    strip(porcelain, y + .90 * h, y + h, .461);
    if (!lot.simple) for (let j = 1; j <= 5; j++)
      lot.line(color, at(j, y + .27 * h, .414), at(j, y + .936 * h, .414), .045);
  }
  lot.course(color, bottom, top, .55, .983, .22, 0);
  lot.course(color, bottom, top, .982, .55, 0, -.22);
  for (const side of [false, true]) {
    for (let i = 0; i < floors; i++) {
      const y = bottom + h * i;
      lot.bay(side, .493, side ? -.239 : .239, .31, y + .234 * h, y + .806 * h, false);
    }
  }
}

// A light wrought-iron balcony with turned posts in front of the glazing.
export function balcony(lot: Lot, side: boolean, wall: number, u: number,
  width: number, y: number, height: number, d: number) {
  if (lot.simple) return;
  lot.relief(porcelain, side, wall, u, width, y, y + height * .214, d);
  lot.relief(lot.p.dark, side, wall + d * .871, u, width, y + height * .864, y + height, d * .169);
  for (const span of [-.425, -.14, .14, .425])
    lot.relief(lot.p.dark, side, wall + d * .90, u + span * width, width * .043, y + height * .19, y + height * .95, d * .11);
}

function awning(lot: Lot, side: boolean, offset: number, width: number, y: number, color: string) {
  const inner = (u: number) => lot.wall(side, u, y, offset);
  const outer = (u: number, dy = 0) => lot.wall(side, u, y - .052 + dy, offset + .095);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5 - .5) * width, b = a + width / 5;
    const stripe = i % 2 === 0 ? color : porcelain;
    lot.face(stripe, outer(a), outer(b), inner(b), inner(a));
    lot.face(stripe, outer(a, -.077), outer(b, -.077), outer(b), outer(a));
  }
}

function steppedGable(lot: Lot, color: string) {
  lot.facade(brick, 0, .685, .898, .86, 2, 3);
  lot.gable(color, .674, .938, .89, .854, brick);
  for (let i = 0; i < 4; i++) {
    const width = .964 - .21 * i;
    const y = .663 + i * .087;
    lot.course(brick, y, y + .078, width, .105, 0, .423);
    lot.course(porcelain, y + .078, y + .086, width + .02, .121, 0, .423);
  }
  lot.window(lot.p.dark, false, .477, 0, .113, .721, .88, true);
}

function wharfHouse(lot: Lot, stage: number, index: number, glaze: string, wall: string) {
  const { dark, stone, roof } = lot.p;
  if (stage === 1) {
    lot.facade(stone, .059, .521, .72, .74, 1, 3);
    lot.course(cedar, 0, .068, .798, .791);
    if (lot.simple) {
      if (lot.width > lot.depth) lot.course(glaze, .514, .94, 1, 1, 0, 0, "hip");
      else lot.gable(glaze, .51, .944);
      return;
    }
    for (const s of [-1, 1]) for (const t of [-1, 1])
      lot.course(cedar, .056, .571, .078, .08, .366 * s, .37 * t);
    if (lot.width > lot.depth) {
      // A narrow, rolled entrance canopy with curved bargeboards.
      const profile = [[.50, .54], [.361, .636], [.158, .882], [0, .93], [-.158, .882], [-.361, .636], [-.50, .54]];
      for (let i = 0; i + 1 < profile.length; i++) {
        const [za, ya] = profile[i], [zb, yb] = profile[i + 1];
        lot.face(glaze, [-.49, ya, za], [.49, ya, za], [.49, yb, zb], [-.49, yb, zb]);
        for (const x of [-.48, .48]) lot.line(dark, [x, ya, za], [x, yb, zb], .026);
      }
      for (const s of [-1, 1])
        lot.course(cedar, .063, .593, .066, .085, s * .169, .41);
      lot.relief(dark, false, .385, 0, .242, .069, .551, .029);
      lot.relief(gilt, false, .428, 0, .358, .448, .550, .049);
    } else {
      lot.gable(glaze, .51, .943, 1, 1, stone);
      for (const s of [-1, 1])
        lot.line(cedar, [.48 * s, .526, .49], [0, .941, .49], .04);
      lot.course(gilt, .918, .989, .077, .991);
    }
    return;
  }
  if (stage === 6) {
    if (lot.simple) {
      lot.facade(wall, 0, .818, .92, .908, 3, 2);
      lot.course(glaze, .817, .89, .978);
      lot.course(stone, .878, .928, .787);
      lot.course(index % 4 === 2 ? lot.p.accent : roof, .915, 1, .563, .659, 0, 0, "hip");
      return;
    }
    switch (index % 4) {
      case 0:
        bowFront(lot, 0, .849, 4, wall);
        terrace(lot, .771, .85, .928, stone);
        lot.course(roof, .915, 1, .62, .61, 0, 0, "hip");
        break;
      case 1:
        lot.facade(wall, 0, .635, .906, .91, 3, 3);
        lot.course(stone, .628, .681, .954);
        lot.facade(stone, .68, .864, .68, .69, 1, 2);
        lot.course(dark, .854, .89, .769);
        lot.course(glaze, .89, 1, .695, .689, 0, 0, "hip");
        break;
      case 2:
        lot.facade(wall, 0, .831, .914, .91, 4, 2);
        lot.course(roof, .827, .862, .98);
        terrace(lot, .924, .86, .94, porcelain);
        skylight(lot.wing(0, 0, .496, .751), .914, .076);
        break;
      case 3:
        lot.facade(stone, 0, .804, .9, .91, 3, 2);
        lot.course(dark, .801, .842, .992);
        lot.course(glaze, .842, .919, .929, .918);
        lot.course(porcelain, .915, .953, .669);
        lot.course(glaze, .953, 1, .557);
        for (const s of [-1, 1])
          lot.relief(porcelain, false, .452, .338 * s, .109, .084, .849, .033);
        break;
    }
    return;
  }
  if (stage >= 3 && index % 4 === 0) {
    if (lot.simple) {
      lot.facade(brick, 0, .675, .904, .87, 2, 2);
      lot.gable(glaze, .671, .951);
      return;
    }
    steppedGable(lot, glaze);
    return;
  }
  const w = lot.width > lot.depth;
  const floors = stage === 5 ? 1 : 2;
  lot.facade(wall, 0, .594, .89, .87, floors, w ? 3 : 2);
  lot.course(porcelain, .571, .632, .976, .955);
  if (index % 4 === 3) {
    terrace(lot, .966, .622, .791, stone);
    lot.course(glaze, .7, .919, .694, .69, 0, 0, "octagon");
    lot.course(roof, .911, .989, .772, .77, 0, 0, "spire");
  } else {
    mansard(lot, index % 4 === 2 ? brick : glaze, .63, 1, w);
    if (!lot.simple) {
      if (!w) chimney(lot, .231, -.321, .704, .99, .119, brick);
      awning(lot, !w, .437, .778, floors > 1 ? .285 : .496, roof);
    }
  }
}

export function streetDetails(lot: Lot, stage: number, index: number, glaze: string, wall: string) {
  const { country, roof, trim, dark, stone, accent } = lot.p;
  if (country === "imperia") {
    wharfHouse(lot, stage, index, glaze, wall);
    return;
  }
  const tall = stage >= 5;
  switch (country) {
    case "determia": {
      const x = index % 2 ? 0 : .13;
      // Daylight well, twin rails, ventilation grilles, and an enclosed stair.
      if (index % 3 === 1) {
        lot.course(dark, .845, .886, .456, .784);
        for (const z of [-.247, 0, .247])
          lot.course(accent, .885, .93, .29, .164, 0, z);
        for (const s of [-1, 1]) {
          lot.relief(dark, false, .399, s * .311, .149, .746, .916, .043);
          lot.relief(stone, false, .417, s * .311, .052, .726, .886, .043);
        }
      } else {
        lot.course(dark, .946, 1.009, .49, .596, x, 0);
        lot.course(accent, .971, 1.016, .34, .482, x, 0);
        for (const s of [-1, 1]) lot.course(glaze, .973, 1.022, .041, .631, x + s * .20, 0);
        for (const z of [-.096, .096]) lot.course(dark, .995, 1.027, .42, .03, x, z);
      }
      if (!tall) for (const y of [.142, .232, .322])
        lot.relief(dark, false, .469, -.25, .321, y, y + .038, .04);
      break;
    }
    case "nosta": {
      // Half-timbered houses have exposed brace ends under their white caps.
      const bulb = stage >= 4 && index % 4 === 2 && index % 3 !== 1;
      for (const s of [-1, 1]) {
        if (!bulb && index % 3 !== 1)
          lot.line(wall, [s * .483, .539, .486], [0, .955, .486], .036);
        lot.relief(cedar, false, .456, s * .376, .057, 0, .555, .021);
        lot.relief(cedar, true, .426, s * .398, .051, 0, .544, .028);
      }
      lot.relief(cedar, false, .451, 0, .865, .461, .545, .045);
      if (bulb) {
        lot.course(gilt, .956, 1.037, .126, .126, 0, 0, "gem");
        lot.course(trim, .771, .83, .533, .538, 0, 0, "octagon");
        for (const s of [-1, 1]) lot.course(porcelain, .648, .817, .055, .052, s * .136, .159);
      } else {
        chimney(lot, index % 3 === 1 ? .248 : -.237, index % 2 ? -.244 : .228, .627, .944, .134, brick);
        if (index % 3 === 1) lot.window(dark, false, .5, 0, .141, .576, .77, true);
      }
      if (!tall) {
        for (const s of [-1, 1])
          lot.line(cedar, [0, .279, .48], [s * .361, .445, .48], .038);
        balcony(lot, true, .425, 0, .785, .187, .149, .102);
      }
      break;
    }
    case "ida":
      // A sunshade projects into the street below the tiled roof terrace.
      if (index % 3 === 0) {
        terrace(lot.wing(-.084, -.085, .858, .812), 1, .941, 1.039, wall);
        lot.window(dark, false, .299, -.1, .353, .721, .858, true);
      } else {
        lot.course(porcelain, .666, .743, .921, .921, 0, 0, "octagon");
        const long = lot.width > lot.depth * 1.43, deep = lot.depth > lot.width * 1.43;
        for (const u of long || deep ? [-.228, .228] : [0])
          lot.course(gilt, .948, 1.037, .112, .11, long ? u : 0, deep ? u : 0, "gem");
      }
      awning(lot, false, .464, .72, .545, index % 2 ? roof : trim);
      if (!tall) balcony(lot, true, .462, 0, .758, .067, .144, .068);
      break;
    case "rina":
      // Balcony ring, paired mastheads and projecting gable supports.
      lot.course(stone, .114, .185, .856, .84);
      for (const s of [-1, 1]) {
        lot.relief(trim, false, .371, .315 * s, .069, .115, .648, .066);
        lot.relief(trim, true, .371, .315 * s, .069, .115, .648, .066);
      }
      lot.course(gilt, .639, .70, .921);
      if (index % 3 === 1) {
        lot.course(accent, .835, .896, .462);
        lot.course(gilt, .898, .938, .604);
      } else if (index % 2) {
        lot.course(trim, .94, 1, .472, .495);
        lot.course(stone, .97, 1.033, .336, .321);
      } else lot.course(gilt, .885, 1.04, .115, .11, 0, 0, "gem");
      if (!tall) balcony(lot, true, .415, 0, .731, .183, .121, .081);
      break;
  }
}
