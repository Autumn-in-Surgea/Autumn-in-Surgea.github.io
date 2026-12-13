import { porcelain, type Lot } from "../_shared/danubian/cityMasonry";

const slate = "#627281";
const ash = "#c2bcaf";
const warm = "#ffbd66";

// Continuous steel casements behind a shallow cast reveal. One occupied
// bay, never an entire illuminated strip, breaks up the repeated modules.
export function ribbon(lot: Lot, side: boolean, d: number, u: number, w: number,
  low: number, high: number, bays: number, lit = -1) {
  const { glass, dark, trim } = lot.p;
  const step = w / bays, h = high - low;
  lot.window(glass, side, d, u, w, low, high);
  if (lot.simple) return;
  if (lit >= 0) lot.window(warm, side, d + .004, u + step * (lit + .5) - w / 2, step * .88, low, high);
  lot.window(dark, side, d + .008, u, w, high - .19 * h, high);
  for (let i = 1; i < bays; i++)
    lot.window(trim, side, d + .012, u - w / 2 + step * i, step * .106, low, high);
  lot.relief(trim, side, d, u, w + .028, low - .094 * h, low, .032);
}

export function terrace(lot: Lot, low: number, high: number, decking: string) {
  const { stone } = lot.p;
  lot.course(stone, low, high - .004, 1.018, 1.018);
  lot.course(decking, high - .005, high, .857, .851);
}

// Recessed shop windows and load-bearing piers at the foot of the office
// blocks. The open lower storey makes an intentionally narrow shadow line.
export function colonnade(lot: Lot, levels: number) {
  const { stone, dark, roof } = lot.p;
  lot.course(stone, 0, 1, .859);
  for (const side of [true, false]) {
    for (let i = 0; i < levels; i++)
      ribbon(lot, side, .43, 0, .75, (i + .19) / levels, (i + .728) / levels, 3);
    if (lot.simple) continue;
    for (const x of [-.362, 0, .362])
      lot.relief(stone, side, .429, x, .084, 0, .921, .058);
    lot.relief(dark, side, .423, 0, .934, .867, .939, .062);
    lot.relief(roof, side, .424, 0, .959, .939, 1, .071);
  }
}

// A stair drum beside the long steel-framed workshop windows, drawn with a
// curved concrete parapet. Keep the roof and top landing at map scale.
function stair(lot: Lot, floors: number) {
  const { stone, dark, roof } = lot.p;
  const x = -.29, z = .29;
  const shape = lot.simple ? "octagon" : "drum";
  lot.course(stone, 0, .957, .435, .435, x, z, shape);
  for (let i = lot.simple ? floors - 1 : 0; i < floors; i++)
    lot.course(dark, (i + .34) / floors, (i + .68) / floors, .448, .448, x, z, shape);
  lot.course(roof, .957, 1, .455, .455, x, z, shape);
}

export function office(lot: Lot, level: number, index: number) {
  const { stone, trim, dark, roof } = lot.p;
  const form = index % 4;
  const floors = Math.max(1, Math.round(lot.height / .131));
  const rounded = index % 8 === 1 && level > 1;
  const parapet = form === 2 ? .925 : .812;
  const concrete = form === 3 ? ash : stone;
  lot.course(concrete, 0, parapet, .873, .875);
  for (const side of [true, false]) {
    const bays = (side ? lot.depth : lot.width) > .31 ? 5 : 3;
    for (let i = 0; i < floors; i++) {
      const h = parapet / floors;
      const lit = (i + index + Number(side)) % 5 === 1 ? (index + i) % bays : -1;
      ribbon(lot, side, .438, 0, .747, (i + .244) * h, (i + .782) * h, bays, lit);
      if (!lot.simple && form === 0)
        lot.relief(stone, side, .436, 0, .962, (i + .098) * h, (i + .237) * h, .054);
    }
    if (form === 2) {
      for (const x of [-.308, 0, .308])
        lot.relief(concrete, side, .435, x, .083, 0, parapet, .066);
    } else if (form === 3) {
      lot.relief(side ? stone : trim, side, .434, side ? -.229 : .229, .258, 0, parapet, .073);
    }
  }
  // Alternate broad enamel roofs with smaller painted lifts and sunshades.
  const full = index % 3 === 0 || rounded;
  const cap = lot.wing(0, 0, .952, .958);
  terrace(cap, parapet - .006, parapet + .068, full ? roof : slate);
  if (rounded) {
    stair(lot, floors);
  } else if (form === 2) {
    lot.course(full ? dark : roof, .989, 1, .715, .426, .018, -.064);
  } else {
    const x = form === 0 ? .202 : -.181;
    const top = form === 0 ? .972 : .953;
    lot.course(concrete, .878, top, .381, .634, x, -.036);
    lot.course(full ? trim : roof, top, 1, .407, .666, x, -.036);
    if (!lot.simple) {
      lot.window(dark, false, .282, x, .284, .895, top - .013);
      for (const z of [-.202, .072]) {
        lot.course(ash, .878, .918, .179, .165, -x, z);
        lot.course(dark, .918, .937, .137, .117, -x, z);
      }
    }
  }
  if (!lot.simple && level < 5) {
    lot.window(dark, false, .449, -.146, .226, 0, .398 / floors);
    lot.relief(index % 2 ? roof : lot.p.accent, false, .442, -.146, .391, .399 / floors, .475 / floors, .112);
    lot.steps(false, .435, -.146, .263, .055, .084, 2);
  }
}

export function depot(lot: Lot) {
  const { stone, trim, dark, roof } = lot.p;
  lot.course(dark, 0, .091, .924, .914);
  lot.course(stone, .091, .721, .886, .865);
  lot.window(dark, false, .433, .067, .234, .081, .492);
  lot.course(roof, .485, .583, .483, .169, .066, .433);
  ribbon(lot, true, .444, 0, .706, .241, .542, 4, 2);
  terrace(lot, .708, .785, trim);
  lot.course(stone, .784, .92, .313, .587, .169, -.072);
  lot.course(roof, .917, 1, .38, .648, .169, -.072);
  if (!lot.simple) {
    lot.window(dark, true, .012, -.072, .425, .802, .886);
    lot.steps(false, .432, .064, .316, .101, .123);
    lot.relief(porcelain, false, .508, .068, .212, .516, .552, .021);
  }
}

// Flat corner galleries and a covered checkpoint use the same wall line as
// the other nations. The narrow horizontal windows stay visible from above.
export function gatehouse(wall: Lot, edge: number) {
  const { stone, roof, dark, glass } = wall.p;
  for (const x of [-edge, edge]) for (const z of [-edge, edge]) {
    wall.course(stone, 0, .158, .107, .107, x, z);
    wall.course(glass, .158, .207, .111, .111, x, z);
    if (wall.simple) {
      wall.course(roof, .207, .239, .131, .131, x, z);
      continue;
    }
    wall.course(stone, .207, .229, .131, .131, x, z);
    wall.course(roof, .229, .239, .111, .111, x, z);
    for (const side of [true, false])
      wall.relief(stone, side, (side ? -x : z) + .054, side ? z : x, .018, .155, .21, .008);
  }
  wall.course(stone, 0, .186, .244, .072, 0, edge);
  wall.window(dark, false, edge + .036, 0, .132, 0, .129);
  wall.window(warm, false, edge + .036, 0, .132, .129, .157);
  wall.course(roof, .162, .184, .193, .046, 0, edge + .043);
  wall.course(stone, .186, .216, .283, .107, 0, edge);
  if (wall.simple) return;
  for (const x of [-.032, 0, .032])
    wall.relief(glass, false, edge + .039, x, .009, 0, .156, .008);
  for (const side of [true, false]) for (const x of [-.403, -.229, .229, .403])
    wall.relief(stone, side, edge + .021, x, .036, 0, .151, .023);
}
