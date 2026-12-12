import { gilt, porcelain, type Lot } from "../_shared/danubian/cityMasonry";
import { chimney, clerestory, lantern, mansard, ribbedDome, terrace } from "../_shared/danubian/cityRoofs";
import { balcony, bowFront } from "../_shared/danubian/streets";

const timber = "#8c342b", ashlar = "#b58261";

// Five bays, widely spaced columns and three tiers of cantilevered brackets.
// The darker screens sit well back inside the gallery, away from the fascia.
function hall(lot: Lot) {
  const { dark, stone, trim, roof } = lot.p;
  lot.course(ashlar, 0, .076, .851, .858);
  lot.course(stone, .076, .117, .89, .912);
  lot.course(timber, .117, .529, .652, .588);
  lot.steps(false, .429, 0, .391, .118, .13);
  lot.steps(true, .420, -.008, .296, .117, .081);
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
  lot.eaves(roof, .573, .944, 1.059, 1);
  lot.course(dark, .376, .463, .245, .046, 0, .391);
  lot.course(gilt, .395, .44, .189, .039, 0, .405);
  for (const s of [-1, 1]) {
    // Inward turning ridge ends and a pair of lanterns in the entry bay.
    lot.course(gilt, .912, 1, .078, .079, .332 * s, 0, "gem");
    if (!lot.simple) {
      lot.line(dark, [.371 * s, .917, 0], [.382 * s, .989, 0], .042);
      lot.line(dark, [.379 * s, .989, 0], [.347 * s, .984, 0], .035);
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
  mansard(lot.wing(0, 0, .951, .814), trim, .526, .819, true);
  chimney(lot, .257, -.162, .609, .869, .114, timber);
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
      lot.bay(true, .476, z, .127, .566, .716, true);
    for (const y of [.047, .131, .38])
      lot.relief(ashlar, false, .363, .404, .063, y, y + .041, .046);
    lot.window(dark, false, .376, .088, .135, .025, .161, true);
  }

  const tower = lot.wing(-.301, .263, .399, .445);
  tower.course(ashlar, 0, .213, 1, 1, 0, 0, "octagon");
  clerestory(tower, .207, .366, .984, porcelain);
  clerestory(tower, .365, .504, .984, porcelain);
  tower.course(trim, .491, .526, 1.029, 1.029, 0, 0, "octagon");
  lantern(tower, .525, .674, 1.033, porcelain, dark);
  tower.course(gilt, .668, .689, 1.117, 1.117, 0, 0, "octagon");
  tower.course(roof, .689, .976, 1.164, 1.164, 0, 0, "spire");
  if (!lot.simple) for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    tower.line(dark, [.58 * Math.sin(a), .689, .58 * Math.cos(a)], [0, .976, 0], .032);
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
    lot.steps(side, .449, 0, .613, .091, .084);
    if (!lot.simple) {
      lot.arcade(side, .451, .802, 3, .091, .388, .066);
      lot.relief(porcelain, side, .449, 0, .92, .349, .391, .027);
      for (let i = -5; i <= 5; i++) lot.relief(ashlar, side, .445, .079 * i, .036, .401, .438, .022);
    } else for (const s of [-.389, -.13, .13, .389])
      lot.relief(porcelain, side, .39, s, .069, .088, .411, .083);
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
  lot.course(gilt, .508, .552, .697, .697, 0, 0, "drum");
  clerestory(lot, .551, .69, .658, stone);
  lot.course(porcelain, .676, .71, .747, .747, 0, 0, "drum");
  lot.course(dark, .704, .722, .71, .71, 0, 0, "drum");
  ribbedDome(lot, accent, .721, .202, .704);
  lot.course(stone, .914, .952, .123, .123, 0, 0, "octagon");
  lot.course(gilt, .941, 1, .082, .084, 0, 0, "gem");
}

// A rounded civic wing turns the shopping street, behind a ceremonial
// portico. Set-back clerestories support a second, narrower hipped roof.
function court(lot: Lot) {
  const { stone, roof, trim, dark } = lot.p;
  bowFront(lot, 0, .361, 3, stone);
  lot.facade(stone, .354, .548, .76, .721, 1, 5);
  lot.course(porcelain, .338, .367, .918, .863);
  lot.course(dark, .537, .575, .833, .806);
  lot.eaves(roof, .557, .778, 1, .934);
  lot.course(trim, .696, .814, .546, .467);
  lot.course(gilt, .738, .755, .589, .489);
  lot.eaves(roof, .794, .986, .759, .676);
  if (!lot.simple) {
    for (const side of [true, false]) {
      for (let i = -2; i <= 2; i++) {
        lot.relief(trim, side, .344, i * .143, .044, .36, .546, .057);
        lot.relief(stone, side, .379, i * .143, .086, .501, .552, .061);
        lot.window(dark, side, side ? .273 : .234, i * .094, .057, .752, .803);
      }
    }
    for (const x of [-.251, .251]) lot.course(gilt, .961, 1, .054, .058, x, 0, "gem");
    const wing = lot.wing(.193, 0, .411, 1);
    wing.relief(dark, false, .49, 0, .742, .08, .337, .012);
    wing.arcade(false, .524, .892, 3, .052, .36, .027);
    wing.steps(false, .497, 0, 1.067, .057, .074);
    wing.relief(porcelain, false, .438, 0, 1.105, .352, .373, .113);
    wing.relief(gilt, false, .478, 0, .439, .344, .36, .067);
  } else lot.course(gilt, .963, 1, .512, .041);
}

// The river customs house has a clock above three monumental bays, an
// open bell gallery, a pyramidal cap and four lower corner spires.
function exchange(lot: Lot) {
  const { stone, dark, roof, trim } = lot.p;
  lot.facade(trim, 0, .298, .941, .934, 3, 4, true);
  lot.course(porcelain, .297, .332, .999);
  terrace(lot, .927, .33, .372, stone);
  lot.facade(stone, .33, .567, .683, .681, 2, 3, true);
  lot.course(dark, .552, .569, .748);
  lot.course(stone, .568, .61, .812, .818, 0, 0, "hip");
  lot.course(porcelain, .6, .756, .592);
  lot.clock(.689, .298, .432);
  if (!lot.simple) {
    for (const side of [true, false]) {
      for (const u of [-.331, -.111, .111, .331]) {
        lot.relief(porcelain, side, .339, u, .079, .322, .548, .072);
        lot.relief(stone, side, .341, u, .119, .53, .562, .082);
      }
      lot.relief(porcelain, side, .341, 0, .839, .551, .575, .089);
      for (const s of [-1, 1])
        lot.relief(ashlar, side, .289, .262 * s, .041, .616, .76, .028);
    }
    for (const x of [-.298, .298]) for (const z of [-.298, .298]) {
      lot.course(stone, .74, .836, .088, .088, x, z);
      lot.course(gilt, .835, .876, .099, .096, x, z, "spire4");
    }
  }
  lot.course(dark, .752, .779, .674);
  lantern(lot, .779, .888, .572, stone, dark);
  lot.course(gilt, .88, .893, .688, .681, 0, 0, "octagon");
  lot.course(roof, .888, .978, .722, .719, 0, 0, "spire");
  lot.course(gilt, .954, 1, .116, .116, 0, 0, "gem");
}

// The last customs block meets a green metal pyramid at the stepped crown.
function bund(lot: Lot) {
  const { stone, roof, dark, accent } = lot.p;
  lot.facade(stone, 0, .438, .939, .935, 4, 4);
  lot.course(roof, .431, .464, 1);
  terrace(lot, .972, .463, .504, stone);
  lot.course(dark, .461, .732, .71);
  for (const side of [true, false]) {
    for (const t of [-.33, -.115, .115, .33]) {
      const top = Math.abs(t) > .2 ? .774 : .812;
      lot.relief(stone, side, .326, t, .083, .462, top, .085);
      if (!lot.simple) {
        lot.relief(porcelain, side, .406, t, .039, .48, top - .043, .023);
        lot.relief(gilt, side, .381, t, .069, top - .026, top, .042);
      }
    }
    if (!lot.simple) for (const y of [.509, .577, .645, .711]) {
      lot.relief(roof, side, .352, 0, .717, y, y + .019, .014);
      for (const t of [-.222, 0, .222])
        lot.relief(lot.p.glass, side, .355, t, .092, y + .02, y + .054, .007);
    }
  }
  lot.course(roof, .725, .759, .784);
  lot.course(stone, .759, .786, .853);
  lot.course(gilt, .778, .801, .742);
  lot.course(accent, .801, .988, .752, .752, 0, 0, "spire4");
  if (!lot.simple) for (const side of [true, false])
    for (const t of [-.363, -.184, 0, .184, .363])
      lot.line(t === 0 ? gilt : accent, lot.wall(side, t, .801, .378), [0, .988, 0], .026);
  lot.course(gilt, .959, 1, .088, .088, 0, 0, "gem");
}

export const imperialLandmarks = [hall, hotel, bank, court, exchange, bund];
