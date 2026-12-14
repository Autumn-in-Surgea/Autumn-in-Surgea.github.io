import { porcelain, type Lot } from "../_shared/danubian/cityMasonry";
import { ribbon, terrace } from "./blocks";

const lantern = "#ffd481";
const iron = "#48515b";

// Recess the front doors behind a concrete brow. The amber transom and
// enamel nameboard are low enough to be seen under it from the board camera.
function entrance(lot: Lot, lintel: number) {
  const { dark, stone, roof } = lot.p;
  lot.course(dark, 0, .065, .95, .855);
  lot.course(stone, .065, lintel - .001, .893, .79);
  lot.window(dark, false, .395, -.06, .415, .064, lintel);
  lot.window(lantern, false, .404, -.06, .358, lintel * .52, lintel * .82);
  lot.course(roof, lintel - .044, lintel, .57, .17, -.06, .45);
  lot.steps(false, .39, -.06, .421, .068, .154);
  if (lot.simple) return;
  for (const x of [-.3, .18]) lot.relief(stone, false, .39, x, .068, .064, lintel, .11);
  for (const x of [-.157, -.06, .037]) lot.relief(iron, false, .396, x, .015, .064, lintel * .823, .023);
  lot.relief(porcelain, false, .531, -.06, .204, lintel - .035, lintel - .01, .01);
  ribbon(lot, true, .447, 0, .65, .109, lintel - .039, 4);
}

// The first clock house still has the low, wide bays of a municipal workshop.
function clockHouse(lot: Lot, level: number) {
  const { stone, trim, roof, glass, dark } = lot.p;
  const second = level === 2;
  entrance(lot, .308);
  lot.course(trim, .305, .359, .961, .902);
  lot.course(stone, .359, .615, .905, .835);
  for (const side of [true, false]) {
    const offset = side ? .453 : .418;
    ribbon(lot, side, offset, 0, side ? .756 : .838, .386, .569, side ? 5 : 6);
    if (second && !lot.simple) for (let i = -2; i <= 2; i++)
      lot.relief(stone, side, offset, i * .173, .048, .307, .618, .061);
  }
  lot.course(dark, .596, .629, .987, .941);
  lot.course(stone, .629, .675, 1, .98);
  lot.course(roof, .675, .702, .95, .926);

  const clock = second ? lot.wing(.266, .261, .362, .342) : lot.wing(-.217, -.04, .42, .398);
  if (second) {
    // An off-centre stair tower and a long daylit drafting room.
    clock.course(stone, .067, .96, 1, 1);
    clock.course(roof, .132, .745, .193, .067, .281, .507);
    clock.window(glass, false, .5, -.09, .273, .147, .648);
    const attic = lot.wing(-.136, -.081, .59, .613);
    attic.course(stone, .701, .852, 1, 1);
    ribbon(attic, true, .5, 0, .833, .727, .82, 4);
    ribbon(attic, false, .5, 0, .858, .727, .82, 4);
    terrace(attic, .852, .889, trim);
  } else {
    clock.course(stone, .694, .967, 1, 1);
    if (!lot.simple) for (const z of [-.27, .022]) {
      lot.course(iron, .702, .726, .304, .157, .203, z);
      lot.course(glass, .726, .77, .266, .147, .203, z, "hip");
    }
  }
  clock.course(dark, .943, .963, 1.035, 1.035);
  clock.course(second ? roof : stone, .963, 1, 1.095, 1.095);
  clock.clock(.824, .503, second ? .606 : .535, !lot.simple);
}

// North lights on the drawing rooms. Their sawtooth profile is also the
// repeated industrial motif on the outlying works.
function roofLights(lot: Lot, low: number, high: number) {
  const { stone, glass } = lot.p;
  for (let i = 0; i < 3; i++) {
    const x = -.5 + i / 3;
    lot.face(glass, [x, low, -.5], [x, low, .5], [x, high, .5], [x, high, -.5]);
    lot.face(stone, [x, high, -.5], [x, high, .5], [x + .306, low, .5], [x + .306, low, -.5]);
    lot.face(stone, [x, low, .5], [x + .306, low, .5], [x, high, .5]);
  }
}

// A folded haunch with sloping inner face. The shadow under the wider head
// survives the low-detail pass and reads as a real overhang at map scale.
function haunch(lot: Lot, x: number, z: number, bottom: number, top: number, span: number) {
  const { trim, stone } = lot.p;
  const corners = (k: number, y: number) => [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(
    ([u, v]): [number, number, number] => [x + u * k, y, z + v * k]);
  const base = corners(span * .5, bottom), head = corners(span * .78, top);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    lot.face(i % 2 ? trim : stone, base[i], base[j], head[j], head[i]);
  }
}

function assemblyHall(lot: Lot, stage: number) {
  const { roof, stone, trim, glass, dark } = lot.p;
  const institute = stage === 4;
  entrance(lot, .231);
  // Solid flank, striped in-situ ribs and the set-back glazed lobby.
  lot.course(stone, .224, .62, .789, .682, .025, -.056);
  ribbon(lot, true, .37, -.06, .592, .259, .593, 5);
  ribbon(lot, false, .285, 0, .733, .254, .566, 6);
  for (const s of [-1, 1]) {
    lot.course(stone, .04, .578, .16, .211, s * .334, .319);
    lot.relief(trim, false, .421, s * .334, .147, .129, .5, .031);
    haunch(lot, s * .334, .32, .493, .611, .194);
  }
  for (let i = 0; i < 5; i++) {
    const z = -.373 + .156 * i;
    lot.course(stone, .084, .6, .102, .067, -.39, z);
    if (!lot.simple) lot.line(stone, [-.408, .427, z], [-.467, .608, z], .07);
  }
  // The public gallery sits on a deep transverse beam, slightly off axis.
  lot.course(dark, .586, .617, .999, .93);
  lot.course(stone, .617, .853, 1.038, .973);
  ribbon(lot, true, .52, 0, .841, .684, .802, 7);
  ribbon(lot, false, .487, -.073, .694, .684, .802, 6);
  terrace(lot, .852, .89, roof);
  if (institute) {
    const stair = lot.wing(.298, .11, .274, .768);
    stair.course(trim, .363, .981, .971, .922);
    stair.course(stone, .497, .985, .995, .993);
    stair.course(roof, .685, .961, .217, .081, .299, .51);
    stair.window(glass, false, .497, -.135, .271, .592, .93);
    terrace(stair, .979, 1, dark);
    lot.wing(-.256, .013, .466, 1).clock(.736, .487, .414, false);
    roofLights(lot.wing(-.112, 0, .47, .68), .89, .946);
  } else {
    // Early flat-roofed service penthouse.
    const attic = lot.wing(.142, -.131, .502, .56);
    attic.course(stone, .886, .969, 1, 1);
    ribbon(attic, true, .5, 0, .805, .892, .949, 3);
    terrace(attic, .965, 1, trim);
    lot.course(roof, .632, .84, .16, .047, .36, .498);
    lot.window(glass, false, .521, .36, .063, .665, .807);
  }
}

// The two banks of lifts run diagonally across the lot. Leave the gap
// between them open along the board's line of sight (-X, +Z).
function exchange(lot: Lot, stage: number) {
  const { stone, trim, glass, roof, dark } = lot.p;
  const tall = stage === 6;
  const shoulder = tall ? .72 : .654;
  lot.course(stone, 0, .261, .871, .872);
  for (const side of [true, false]) {
    for (let f = 0; f < 2; f++) ribbon(lot, side, .436, 0, .764, .032 + f * .13, .102 + f * .13, 4);
  }
  lot.course(trim, .245, .283, .955);
  lot.course(roof, .283, .303, .927);
  lot.course(dark, .303, .307, .81);
  for (const s of [-1, 1]) {
    const pier = lot.wing(s * .269, s * .269, .34, .34);
    pier.course(stone, .244, shoulder, 1, 1);
    haunch(lot, s * .269, s * .269, shoulder - .092, shoulder, .332);
    for (const side of [true, false]) {
      const stripe = side ? -.193 : .192;
      pier.window(side === (s < 0) ? roof : glass, side, .501, stripe, .272, .3, shoulder - .063);
      if (!lot.simple) {
        pier.relief(trim, side, .497, -stripe, .16, .285, shoulder - .042, .084);
        for (let i = 0; i < 4; i++) {
          const y = .331 + (shoulder - .419) * i / 3;
          pier.window(iron, side, .511, stripe, .281, y, y + .009);
        }
      }
    }
  }
  if (tall) {
    // Lower reading rooms between the towers leave a second open slot.
    lot.course(trim, .398, .417, .927, .913);
    lot.course(stone, .417, .477, .902, .872);
    for (const side of [true, false]) ribbon(lot, side, side ? .451 : .436, 0, .81, .425, .464, 5, 3);
    lot.course(roof, .477, .484, .861, .839);
    lot.course(glass, .484, .49, .74, .702);
  }
  lot.course(dark, shoulder - .015, shoulder + .009, .982);
  lot.course(stone, shoulder + .009, .914, 1.014, .988);
  // Blue metal sun-breakers on the west elevation frame the clock on the south.
  ribbon(lot, true, .507, 0, .883, shoulder + .032, .88, 5);
  for (let i = -2; i <= 2; i++)
    lot.relief(roof, true, .505, i * .19, .083, shoulder + .017, .909, .083);
  const dial = lot.wing(-.17, 0, .612, 1);
  lot.relief(trim, false, .494, -.17, .61, shoulder + .009, .912, .028);
  dial.clock((shoulder + .91) / 2, .525, .74, false);
  terrace(lot, .912, .943, roof);
  if (tall) {
    // The taller hoist house is carried by the eastern pier. Its roof
    // breaks the symmetry of the bridge when viewed across the city.
    const lift = lot.wing(.305, .294, .294, .533);
    lift.course(stone, shoulder - .056, .98, 1, 1);
    lift.course(roof, .98, 1, 1.087, 1.069);
    lift.window(glass, false, .501, 0, .54, shoulder - .036, .966);
    if (!lot.simple) for (let i = 0; i < 5; i++)
      lift.relief(trim, false, .498, 0, .548, .705 + i * .056, .716 + i * .056, .036);
    roofLights(lot.wing(-.115, -.061, .524, .597), .943, .988);
  } else {
    ribbon(lot, false, .494, .318, .241, .694, .875, 3, 1);
    const stair = lot.wing(.088, -.109, .394, .71);
    stair.course(stone, .939, .99, 1, 1);
    ribbon(stair, true, .501, 0, .864, .949, .981, 4);
    stair.course(dark, .988, 1, 1.046, 1.04);
  }
}

export function civicLandmark(lot: Lot, stage: number) {
  if (stage <= 2) clockHouse(lot, stage);
  else if (stage <= 4) assemblyHall(lot, stage);
  else exchange(lot, stage);
}
