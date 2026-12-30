import { gilt, porcelain, type Lot } from "../_shared/danubian/cityMasonry";
import { chimney, clerestory, lantern, mansard, ribbedDome, terrace } from "../_shared/danubian/cityRoofs";
import { balcony, bowFront } from "../_shared/danubian/streets";

const timber = "#8c342b", ashlar = "#b58261";

// Five bays, widely spaced columns and three tiers of cantilevered brackets.
// The darker screens sit well back inside the gallery, away from the fascia.
function hall(plot: Lot) {
  // The hall spans a broad stone terrace. Keep the eaves shallow in
  // depth, stretching beyond the rows of brackets at either end.
  const lot = plot.wing(0, -.055, 1, .812);
  plot.course(ashlar, 0, .061, .967, .923);
  plot.course(porcelain, .06, .082, .998, .947);
  plot.steps(false, .459, 0, .454, .088, .102);
  const { dark, stone, trim, roof } = lot.p;
  lot.course(stone, .076, .117, .89, .912);
  lot.course(timber, .117, .529, .652, .588);
  lot.steps(false, .429, 0, .391, .118, .13);
  lot.steps(true, .445, -.008, .296, .117, .056);
  for (const side of [true, false]) {
    const d = side ? .326 : .294;
    const count = side ? 3 : 5;
    const span = side ? .591 : .649;
    for (let i = 0; i < count; i++) {
      const u = ((i + .5) / count - .5) * span, w = span / count * .864;
      const door = !side && i === 2;
      lot.window(door ? dark : porcelain, side, d, u, w, door ? .119 : .209, .417);
      if (!lot.simple) {
        for (const k of [-.24, .24]) lot.relief(timber, side, d, u + k * w, .012, .179, .422, .015);
        for (const y of [.245, .368]) lot.relief(timber, side, d, u, w, y, y + .016, .016);
      }
    }
    if (lot.simple) continue;
    const stations = side ? [-.357, -.12, .12] : [-.373, -.223, -.084, .084, .223, .373];
    const post = side ? .373 : .357;
    for (const u of stations) {
      const x = side ? -post : u, z = side ? u : post;
      lot.course(ashlar, .117, .166, .075, .081, x, z, "octagon");
      lot.course(trim, .157, .436, .041, .051, x, z);
      lot.course(timber, .418, .453, .071, .074, x, z);
      lot.relief(trim, side, post - .037, u, .11, .45, .485, .096);
      lot.relief(stone, side, post - .031, u, .051, .481, .522, .132);
      lot.relief(timber, side, post - .031, u, .126, .519, .552, .117);
    }
    lot.relief(trim, side, post - .023, 0, .8, .374, .406, .05);
    for (let i = -5; i <= 5; i++)
      lot.relief(timber, side, .354, i * .078, .033, .544, .58, .121);
  }
  lot.course(dark, .505, .564, .843, .827);
  lot.course(trim, .555, .612, .896, .912);
  lot.eaves(roof, .565, .931, 1.082, 1.097);
  lot.course(dark, .376, .463, .245, .046, 0, .391);
  lot.course(gilt, .395, .44, .189, .039, 0, .405);
  for (const s of [-1, 1]) {
    // Inward turning ridge ends and a pair of lanterns in the entry bay.
    lot.course(gilt, .899, 1, .091, .102, .372 * s, 0, "gem");
    lot.line(dark, [.381 * s, .908, 0], [.42 * s, .985, 0], .046);
    lot.line(dark, [.416 * s, .984, 0], [.388 * s, .977, 0], .04);
    if (!lot.simple) {
      lot.course(gilt, .301, .491, .018, .019, s * .156, .431);
      lot.course(trim, .296, .394, .073, .094, s * .156, .431, "octagon");
      lot.course(gilt, .281, .313, .039, .042, s * .156, .431);
    }
  }
}

// Qingdao: warm rock plinth, red dormer roof, timber balconies and a corner
// tower. The lantern and conical roof sit above the projecting corner bay.
function hotel(lot: Lot) {
  const { trim, roof, stone, dark } = lot.p;
  lot.facade(ashlar, 0, .204, .864, .746, 1, 4, true);
  lot.facade(stone, .204, .506, .85, .73, 2, 4, true);
  lot.course(porcelain, .197, .222, .877, .76);
  lot.course(porcelain, .483, .529, .908, .802);
  mansard(lot.wing(0, 0, .951, .814), trim, .526, .703, true);
  chimney(lot, .269, -.157, .572, .781, .112, timber);
  balcony(lot, false, .366, .169, .414, .216, .089, .091);
  balcony(lot, true, .425, -.211, .267, .216, .093, .09);
  lot.steps(false, .37, .12, .391, .072, .158);
  if (!lot.simple) {
    for (const x of [-.029, .381]) {
      lot.course(timber, .016, .349, .027, .035, x, .44);
      lot.course(stone, .006, .071, .055, .054, x, .44);
    }
    lot.course(trim, .323, .386, .485, .136, .178, .412, "hip");
    for (const z of [-.169, .167])
      lot.bay(true, .476, z, .127, .554, .651, true);
    for (const y of [.047, .131, .38])
      lot.relief(ashlar, false, .363, .404, .063, y, y + .041, .046);
    lot.window(dark, false, .376, .088, .135, .025, .161, true);
  }

  const tower = lot.wing(-.268, .229, .442, .484);
  tower.course(ashlar, 0, .213, 1, 1, 0, 0, "octagon");
  clerestory(tower, .207, .366, .984, porcelain);
  clerestory(tower, .365, .504, .984, porcelain);
  tower.course(trim, .491, .526, 1.029, 1.029, 0, 0, "octagon");
  tower.course(porcelain, .525, .605, .956, .956, 0, 0, "octagon");
  lantern(tower, .603, .744, 1.033, porcelain, dark);
  tower.course(gilt, .739, .762, 1.117, 1.117, 0, 0, "octagon");
  tower.course(roof, .762, .976, 1.164, 1.164, 0, 0, "spire");
  if (!lot.simple) for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    tower.line(dark, [.58 * Math.sin(a), .762, .58 * Math.cos(a)], [0, .976, 0], .032);
  }
  tower.course(gilt, .92, 1, .188, .185, 0, 0, "gem");
}

// Hankou: the shell and paired pediments screen a recessed colonnade.
// Slender shafts carry the cap of the copper cupola.
function bank(lot: Lot) {
  const { stone, accent, dark, roof } = lot.p;
  lot.course(ashlar, 0, .069, .914, .919);
  lot.course(stone, .064, .091, .946, .946);
  lot.facade(stone, .089, .413, .682, .679, 2, 3, true);
  for (const side of [true, false]) {
    lot.steps(side, .473, 0, .613, .091, .06);
    if (!lot.simple) {
      lot.arcade(side, .451, .802, 3, .091, .388, .066);
      lot.relief(porcelain, side, .449, 0, .92, .349, .391, .027);
      for (let i = -5; i <= 5; i++) lot.relief(ashlar, side, .445, .079 * i, .036, .401, .438, .022);
    } else for (const s of [-.389, -.13, .13, .389])
      lot.relief(porcelain, side, .39, s, .069, .091, .411, .083);
  }
  lot.course(stone, .383, .425, .909);
  lot.course(porcelain, .424, .46, .983);
  lot.course(roof, .458, .539, .971, .971, 0, 0, "hip");
  if (!lot.simple) for (const side of [true, false]) {
    const peak = (u: number, y: number) => lot.wall(side, u, y, .49);
    lot.face(stone, peak(-.431, .449), peak(.431, .449), peak(0, .568));
    for (const s of [-1, 1]) lot.line(porcelain, peak(.43 * s, .454), peak(0, .573), .046);
    lot.relief(ashlar, side, .486, 0, .127, .464, .51, .012);
    lot.relief(gilt, side, .496, 0, .091, .473, .50, .009);
  }
  // A broad, low copper dome fills the full colonnade span. Its raised
  // lantern and gold cap stay visible above the roofs of the market.
  lot.course(gilt, .502, .54, .857, .857, 0, 0, "drum");
  clerestory(lot, .539, .638, .807, stone);
  lot.course(porcelain, .631, .657, .912, .912, 0, 0, "drum");
  lot.course(dark, .655, .67, .867, .867, 0, 0, "drum");
  ribbedDome(lot, accent, .669, .184, .859, false, roof);
  lantern(lot, .838, .912, .237, porcelain, dark);
  lot.course(roof, .91, .968, .278, .273, 0, 0, "spire");
  lot.course(gilt, .935, 1, .073, .079, 0, 0, "gem");
}

// A rounded civic wing turns the shopping street, behind a ceremonial
// portico. Set-back clerestories support a second, narrower hipped roof.
function court(lot: Lot) {
  const { stone, roof, trim, dark } = lot.p;
  bowFront(lot, 0, .361, 3, stone);
  lot.facade(stone, .354, .548, .76, .721, 1, 5);
  lot.course(porcelain, .338, .367, .918, .863);
  lot.course(dark, .537, .575, .833, .806);
  lot.eaves(roof, .557, .723, 1.032, .962);
  lot.course(trim, .645, .819, .755, .412);
  lot.course(gilt, .697, .718, .811, .461);
  lot.eaves(roof, .782, .978, .979, .597);
  if (!lot.simple) {
    for (const side of [true, false]) {
      for (let i = -2; i <= 2; i++) {
        lot.relief(trim, side, .344, i * .143, .044, .36, .546, .057);
        lot.relief(stone, side, .379, i * .143, .086, .501, .552, .061);
        lot.window(dark, side, side ? .378 : .206, i * (side ? .074 : .141), .057, .725, .792);
      }
    }
    for (const x of [-.344, .344]) lot.course(gilt, .961, 1, .054, .058, x, 0, "gem");
    const wing = lot.wing(.193, 0, .411, 1);
    wing.relief(dark, false, .49, 0, .742, .08, .337, .012);
    wing.arcade(false, .524, .892, 3, .052, .36, .027);
    wing.steps(false, .497, 0, 1.067, .057, .074);
    wing.relief(porcelain, false, .438, 0, 1.105, .352, .373, .113);
    wing.relief(gilt, false, .478, 0, .439, .344, .36, .067);
  } else lot.course(gilt, .963, 1, .705, .041);
}

// The river customs house has a clock above three monumental bays, an
// open bell gallery, a pyramidal cap and four lower corner spires.
function exchange(lot: Lot) {
  const { stone, dark, roof, trim } = lot.p;
  lot.facade(trim, 0, .298, .941, .934, 3, 4, true);
  lot.course(porcelain, .297, .332, .999);
  terrace(lot, .927, .33, .372, stone);
  // Recess the clock tower behind the long arcade, leaving two low terraces.
  const tower = lot.wing(0, 0, .693, .693);
  tower.facade(stone, .33, .572, .618, .625, 2, 3, true);
  tower.course(dark, .562, .587, .727);
  tower.course(stone, .586, .625, .778, .787, 0, 0, "hip");
  tower.course(porcelain, .621, .776, .694);
  tower.clock(.698, .348, .576);
  for (const side of [true, false]) {
    for (const u of [-.307, -.103, .103, .307]) {
      tower.relief(porcelain, side, .306, u, .071, .331, .564, .072);
      if (!lot.simple) tower.relief(stone, side, .307, u, .092, .539, .565, .086);
    }
    for (const s of [-1, 1])
      tower.relief(ashlar, side, .344, .31 * s, .049, .623, .772, .031);
  }
  for (const x of [-.328, .328]) for (const z of [-.328, .328]) {
    tower.course(stone, .76, .85, .088, .088, x, z);
    tower.course(gilt, .849, .892, .102, .102, x, z, "spire4");
  }
  tower.course(dark, .774, .792, .817);
  lantern(tower, .791, .861, .584, stone, dark);
  tower.course(gilt, .857, .877, .729, .729, 0, 0, "octagon");
  tower.course(roof, .876, .98, .773, .773, 0, 0, "spire");
  tower.course(gilt, .956, 1, .129, .129, 0, 0, "gem");
}

// The last customs block meets a green metal pyramid at the stepped crown.
function bund(lot: Lot) {
  const { stone, roof, dark, accent } = lot.p;
  lot.facade(stone, 0, .316, .921, .921, 3, 4);
  lot.course(roof, .31, .337, .984);
  terrace(lot, .952, .336, .364, stone);
  // A steep copper pyramid sits on the narrow glazed lantern. The four
  // ribs continue the corners right up to the gilded tip.
  const tower = lot.wing(0, 0, .692, .692);
  tower.course(dark, .331, .652, .787);
  for (const side of [true, false]) {
    for (const t of [-.369, -.122, .122, .369]) {
      const top = Math.abs(t) > .2 ? .672 : .694;
      tower.relief(stone, side, .376, t, .104, .333, top, .093);
      if (!lot.simple) {
        tower.relief(porcelain, side, .46, t, .049, .351, top - .043, .023);
        tower.relief(gilt, side, .467, t, .086, top - .026, top, .073);
      }
    }
    if (!lot.simple) for (const y of [.387, .455, .523, .591]) {
      tower.relief(roof, side, .392, 0, .783, y, y + .019, .014);
      for (const t of [-.251, 0, .251])
        tower.relief(lot.p.glass, side, .391, t, .101, y + .02, y + .054, .007);
    }
  }
  tower.course(roof, .641, .662, .934);
  tower.course(stone, .66, .682, 1.044);
  tower.course(gilt, .68, .693, .994);
  tower.course(accent, .691, .993, .955, .955, 0, 0, "spire4");
  for (const side of [true, false])
    for (const t of [-.476, 0, .476])
      tower.line(t === 0 ? gilt : porcelain, tower.wall(side, t, .691, .479), [0, .981, 0], .023);
  tower.course(gilt, .963, 1, .096, .096, 0, 0, "gem");
}

export const imperialLandmarks = [hall, hotel, bank, court, exchange, bund];
