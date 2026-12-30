import { gilt, porcelain, type Lot } from "../_shared/danubian/cityMasonry";
import { chimney, lantern, ribbedDome } from "../_shared/danubian/cityRoofs";
import { balcony } from "../_shared/danubian/streets";

// Each dormer cuts into the near slope. A steep white bargeboard projects
// beyond the cedar cheeks and follows the snow line above the shutters.
function dormer(lot: Lot, u: number, y: number, top: number, offset: number) {
  const { dark, stone, trim } = lot.p;
  const step = (top - y) * .652, left = u - .111, right = u + .111;
  const edge = y + step;
  lot.relief(stone, true, offset - .251, u, .191, y, edge, .241);
  lot.window(dark, true, offset - .009, u, .103, y + .19 * step, y + .804 * step);
  lot.relief(trim, true, offset - .007, u, .018, y, y + .92 * step, .021);
  lot.face(trim, [-offset, edge, left], [-offset, edge, right], [-offset, top, u]);
  lot.face(dark, [-offset, edge, left], [-offset, top, u], [.289 - offset, top, u], [.289 - offset, edge, left]);
  lot.face(dark, [-offset, edge, right], [.289 - offset, edge, right], [.289 - offset, top, u], [-offset, top, u]);
  for (const z of [left, right])
    lot.line(porcelain, [-offset, edge, z], [-offset, top, u], .023);
  lot.line(porcelain, [-offset, top, u], [.286 - offset, top, u], .028);
}

function timberHouse(plot: Lot, level: number) {
  // Keep the snow-shedding gable over the long hall. At level two the
  // shorter house shares a corner with a timber stair turret.
  const lot = level === 1 ? plot.wing(0, 0, .917, 1.057) : plot.wing(.059, -.057, .856, .842);
  const { roof, stone, dark, trim, accent } = lot.p;
  lot.facade(stone, 0, .48, .79, .80, level, 3);
  lot.course(dark, .037, .093, .825, .824);
  for (const x of [-.39, -.128, .128, .39])
    lot.course(dark, .079, .49, .044, .043, x, .406);
  lot.course(trim, .431, .492, .854, .914);
  lot.gable(roof, .461, .962, .99, .94, trim);
  for (const s of [-1, 1]) lot.line(porcelain, [.49 * s, .461, .471], [0, .962, .471], .056);
  lot.course(accent, .937, .991, .11, .99);
  lot.steps(false, .403, 0, .247, .112, .131, 3);
  lot.window(dark, false, .408, 0, .171, .095, .339, true);
  if (!lot.simple) {
    lot.relief(dark, false, .469, 0, .944, .471, .503, .021);
    lot.relief(accent, false, .468, 0, .657, .541, .566, .017);
    for (const s of [-1, 1]) {
      const u = s * .247;
      lot.line(dark, [s * .09, .506, .489], [s * .309, .655, .489], .024);
      lot.relief(dark, false, .469, s * .169, .026, .483, .767, .027);
      lot.relief(dark, false, .4, s * .117, .054, .084, .383, .097);
      lot.line(trim, [s * .117, .25, .491], [s * .219, .372, .493], .037);
      lot.line(dark, [-.414, .089, u - .113], [-.414, .422, u + .112], .038);
      lot.line(dark, [-.414, .424, u - .113], [-.414, .091, u + .112], .038);
    }
    for (const u of [-.399, -.131, .131, .399]) {
      lot.relief(dark, true, .395, u, .036, .082, .483, .037);
      lot.line(trim, [-.412, .321, u], [-.488, .474, u], .039);
    }
    lot.course(roof, .342, .397, .413, .146, 0, .446, "hip");
    for (const z of [-.314, -.156, 0, .156, .314])
      lot.line(roof, [-.49, .474, z], [0, .966, z], .017);
    dormer(lot, .164, .534, .803, .397);
    if (level === 1) dormer(lot, -.164, .534, .803, .397);
    else balcony(lot, true, .407, 0, .791, .211, .106, .077);
  }
  if (level === 1) {
    chimney(lot, .216, -.282, .607, .96, .165, trim);
    lot.bay(false, .471, 0, .132, .579, .769, true, stone);
    lot.course(gilt, .913, 1, .047, .044, 0, .434, "gem");
  } else {
    lot.clock(.663, .478, .235, false);
    const turret = plot.wing(-.284, .28, .389, .401);
    turret.facade(stone, 0, .512, .889, .903, 2, 2);
    turret.course(trim, .498, .57, .991);
    lantern(turret, .565, .726, .926, porcelain, dark);
    turret.course(porcelain, .719, .75, 1.019);
    turret.course(roof, .747, .977, 1.114, 1.111, 0, 0, "spire4");
    turret.course(gilt, .963, 1, .135, .128, 0, 0, "gem");
  }
}

// The scales of the timber guildhall survive as the lower gallery of a
// public clock. Beyond stage 3 its belfry grows into a ribbed onion lantern.
export function guildhall(lot: Lot, stage: number) {
  if (stage <= 2) return timberHouse(lot, stage);
  const { roof, stone, dark, trim } = lot.p;
  const shoulder = [.24, .30, .32, .36][stage - 3];
  lot.facade(stone, 0, shoulder, .891, .884, stage - 1, 4);
  lot.course(dark, shoulder - .027, shoulder, .956, .936);
  lot.course(roof, shoulder, .426, 1, .976, 0, 0, "hip");
  lot.course(trim, shoulder, .636, .562, .562);
  lot.clock(.514, .284, stage < 5 ? .294 : .38);
  lot.course(porcelain, .63, .665, .666);
  if (!lot.simple) {
    for (const side of [true, false]) {
      lot.relief(dark, side, .273, 0, .609, .389, .419, .043);
      lot.relief(porcelain, side, .293, 0, .624, .418, .43, .038);
      lot.relief(dark, side, .276, 0, .61, .599, .633, .04);
      for (const s of [-1, 1]) {
        lot.relief(dark, side, .277, s * .248, .046, .408, .62, .039);
        lot.relief(porcelain, side, .307, s * .248, .024, .41, .623, .015);
        lot.relief(stone, side, .283, s * .255, .081, .569, .599, .048);
        lot.relief(trim, side, .439, s * .326, .053, .014, shoulder, .028);
      }
      for (const u of [-.209, -.11, 0, .11, .209])
        lot.relief(gilt, side, .316, u, .053, .598, .618, .017);
      lot.line(dark, lot.wall(side, -.442, shoulder, .443), lot.wall(side, -.246, .399, .246), .029);
    }
    for (const s of [-1, 1]) {
      lot.line(porcelain, [s * .487, shoulder + .004, -.483], [s * .487, shoulder + .004, .483], .019);
      lot.line(porcelain, [-.487, shoulder + .004, s * .483], [.487, shoulder + .004, s * .483], .019);
    }
    dormer(lot, 0, shoulder + .021, shoulder + .142, .475);
    balcony(lot, false, .449, 0, .703, shoulder * .4, shoulder * .25, .086);
  }
  if (stage === 3) {
    lot.course(roof, .665, .975, .856, .848, 0, 0, "spire4");
    for (const u of [-.346, .346]) {
      lot.course(trim, .24, .733, .119, .119, u, u);
      lot.course(roof, .728, .836, .168, .168, u, u, "spire4");
    }
    if (!lot.simple) {
      dormer(lot, 0, .711, .836, .309);
      for (const s of [-1, 1]) for (const t of [-1, 1])
        lot.line(porcelain, [s * .426, .666, t * .422], [0, .978, 0], .024);
    }
  } else {
    lantern(lot, .655, .759, .497, stone, dark);
    lot.course(stone, .73, .767, .56, .56, 0, 0, "octagon");
    ribbedDome(lot, roof, .76, .213, stage === 4 ? .847 : .693, true);
    if (stage === 4) for (const u of [-.356, .356]) {
      const gable = lot.wing(u, u, .267, .258);
      gable.facade(stone, .067, .534, .888, .911, 3, 2);
      gable.gable(roof, .531, .745);
      gable.course(porcelain, .731, .763, .143, 1.062);
    }
    if (stage >= 5) for (const s of [-1, 1]) {
      const turret = lot.wing(s * .353, -.348, .281, .281);
      turret.course(stone, .182, .497, .87, .87, 0, 0, "octagon");
      lantern(turret, .483, .567, .942, trim, dark);
      if (stage === 5) turret.course(roof, .56, .696, .994, .992, 0, 0, "spire");
      else turret.dome(roof, .564, .133, 1.04, 0, 0, true);
      if (!lot.simple) turret.course(gilt, .666, .721, .162, .154, 0, 0, "gem");
    }
  }
  lot.course(gilt, .941, 1, .093, .093, 0, 0, "gem");
}
