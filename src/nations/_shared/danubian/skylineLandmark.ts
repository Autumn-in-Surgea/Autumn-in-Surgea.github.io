import { seededRandom } from "../../../game/map/random";
import { cityStage } from "../../../scene/buildingVisualTier";
import { gilt, porcelain, type Lot } from "./cityMasonry";
import { lantern, ribbedDome } from "./cityRoofs";

const earlyTowers = [copperTower, metropolitanClock, parkRow] as const;
const decoTowers = [steelCrown, empireMast, radioCity] as const;
export type SkylineStyle = 0 | 1 | 2;

// Use an independent draw for each generation. Streets stay put, while two
// identical clock towers can grow into different skyscrapers at level eight.
export function skylineVariant(layoutSeed: number, level: number): SkylineStyle {
  const draw = seededRandom(`skyline:${layoutSeed}:${cityStage(level)}`)();
  return Math.floor(draw * 3) as SkylineStyle;
}

// The top two stages share a street entrance but divide the floors above it
// differently. All heights are fractions of the complete lot, including mast.
export function skylineLandmark(lot: Lot, level: number, style: SkylineStyle = 0) {
  const { stone, roof, dark } = lot.p;
  const deco = level >= 8;
  lot.course(stone, 0, .103, .944);
  lot.course(dark, .102, .117, .992);
  for (const side of [true, false]) {
    for (const u of [-.3, 0, .3]) {
      lot.window(lot.p.glass, side, .472, u, .219, .005, .09, !deco);
      if (!lot.simple) {
        lot.relief(porcelain, side, .471, u, .029, .007, .076, .016);
        lot.relief(porcelain, side, .472, u, .226, .06, .068, .017);
      }
    }
    lot.relief(roof, side, .469, 0, .292, .053, .064, .058);
  }
  lot.course(porcelain, .116, .129, 1);
  const towers = deco ? decoTowers : earlyTowers;
  towers[style](lot);
}

// A single recessed strip reads as stacked windows from afar. The projecting
// jambs catch side light and carry the eye all the way up the tower.
function flutedOffice(lot: Lot, low: number, high: number, span: number, bays: number, floors: number, arch: boolean) {
  const { glass, stone, country, roof } = lot.p;
  const wall = span / 2, step = span / bays, story = (high - low) / floors;
  const post = country === "determia" ? stone : country === "nosta" && low < .4 ? lot.p.trim : porcelain;
  lot.course(stone, low, high, span);
  for (const side of [true, false]) {
    for (let i = 0; i < bays; i++) {
      const u = step * (i + .5) - wall;
      const w = step * (arch ? .56 : .64);
      const base = low + .14 * story;
      const top = high - .24 * story;
      if (arch) {
        const point = (x: number, y: number) => lot.wall(side, x, y, wall + .005);
        const end = top - story * .38;
        lot.face(glass, point(u - .5 * w, base), point(u + .5 * w, base),
          point(u + .5 * w, end), point(u, top), point(u - .5 * w, end));
      } else lot.window(glass, side, wall, u, w, base, top);
      if (lot.simple) continue;
      for (let j = 1; j < floors; j++) {
        const y = low + j * story;
        lot.relief(arch || low < .4 ? stone : lot.p.dark, side, wall, u, w, y - .14 * story, y + .14 * story, .012);
      }
      if (arch) lot.relief(stone, side, wall, u, .014, base, top - story * .22, .017);
    }
    for (let i = 1; i < bays; i++) {
      const u = i * step - wall;
      lot.relief(post, side, wall - .004, u, step * .26, low, high, .038);
      if (lot.simple) continue;
      lot.relief(arch ? gilt : roof, side, wall + .034, u, step * .2,
        high - story * .31, high, .011);
    }
  }
}

// The meridian faces the camera. Give its ring actual circular dimensions
// even on the narrow lots in the commercial quarter.
function meridian(lot: Lot) {
  const steps = lot.simple ? 8 : 16;
  const r = .056 * lot.height;
  lot.course(gilt, .881, .896, .177);
  const point = (i: number, scale: number): [number, number, number] => {
    const theta = i * 2 * Math.PI / steps;
    const u = r * scale * Math.cos(theta) * Math.SQRT1_2;
    const v = r * scale * Math.sin(theta);
    const tilt = v * .26;
    return [lot.x + u + tilt, lot.elevation + .944 * lot.height + v, lot.z + u - tilt];
  };
  for (let i = 0; i < steps; i++)
    lot.m.face(gilt, [point(i, .76), point(i, 1), point(i + 1, 1), point(i + 1, .76)]);
  lot.course(lot.p.accent, .91, .974, .178, .178, 0, 0, "gem");
  if (!lot.simple) lot.m.beam(lot.p.dark, point(1, 1), point(steps / 2 + 1, 1), .012);
}

function clockFace(lot: Lot, y: number, d: number, diameter = .31) {
  if (!lot.simple) return lot.clock(y, d, diameter);
  for (const side of [true, false]) {
    for (const [r, offset, paint] of [[.161, .001, lot.p.dark], [.124, .006, porcelain]] as const) {
      lot.face(paint, ...Array.from({ length: 10 }, (_, i) => {
        const a = i * Math.PI / 5;
        const radius = r * diameter / .31;
        return lot.wall(side, radius * Math.cos(a), y + lot.width / lot.height * radius * Math.sin(a), d + offset);
      }));
    }
    lot.window(lot.p.dark, side, d + .01, 0, .043, y - .005, y + .02);
    lot.window(lot.p.dark, side, d + .012, .035, .083, y - .006, y + .006);
  }
}

// Traceried limestone shaft, four narrow corner turrets and a copper summit.
// The caps echo the silhouettes of the older national monuments.
function copperTower(lot: Lot) {
  const { roof, stone, country, dark, accent } = lot.p;
  const clock = country === "determia";
  const cap = country === "imperia" ? accent : roof;
  flutedOffice(lot, .128, .362, .915, 5, 3, !clock);
  lot.course(dark, .361, .375, .955);
  lot.course(roof, .375, .399, .99);
  lot.course(porcelain, .398, .407, .941);
  flutedOffice(lot, .406, .731, .653, 3, 4, !clock);
  lot.course(roof, .728, .75, .721);
  lot.course(stone, .75, .838, .578);
  if (clock) clockFace(lot, .791, .292);
  else for (const side of [true, false]) for (const i of [-1, 0, 1]) {
    const top = i === 0 ? .831 : .817;
    lot.window(dark, side, .289, i * .139, .092, .763, top, true);
    if (!lot.simple)
      lot.relief(porcelain, side, .289, i * .14, .128, .753, .765, .022);
  }

  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const reach = sx === sz ? .397 : .296;
    const x = sx * reach, z = sz * reach;
    lot.course(porcelain, .405, .793, .122, .122, x, z);
    lot.course(roof, .791, .907, .156, .156, x, z, clock ? "hip" : "spire4");
    // Arched flying buttresses tie the isolated pinnacles to the nave.
    lot.course(stone, .405, .566, .168, .168, x*.88, z*.88);
    lot.course(roof, .556, .619, .171, .171, x*.88, z*.88, "hip");
    lot.line(porcelain, [x, .67, z], [x*.66, .757, z*.66], .049);
    if (lot.simple) continue;
    lot.course(stone, .403, .47, .164, .164, x, z);
    lot.course(porcelain, .469, .494, .177, .177, x, z, "hip");
    lot.course(stone, .75, .781, .154, .154, x, z);
    lot.course(gilt, .78, .795, .155, .155, x, z);
    if (!clock) lot.course(gilt, .899, .919, .046, .046, x, z, "gem");
  }

  lot.course(gilt, .832, .845, .626);
  if (country === "ida" || country === "nosta") {
    const onion = country === "nosta";
    if (onion) lot.course(dark, .844, .859, .404, .404, 0, 0, "octagon");
    lot.dome(cap, onion ? .859 : .845, onion ? .125 : .119, onion ? .514 : .602, 0, 0, onion);
    lot.course(gilt, .948, 1, .072, .072, 0, 0, "gem");
  } else if (clock) {
    // Offset lift room and raised parapet over the clock, as at level six.
    lot.course(roof, .844, .889, .647);
    lot.course(stone, .889, .926, .578);
    lot.course(dark, .922, .979, .252, .252, .182, -.182);
    lot.course(roof, .976, 1, .304, .304, .182, -.182);
    if (!lot.simple) for (const side of [true, false]) {
      lot.relief(porcelain, side, -.057, side ? -.182 : .182, .058, .924, .976, .022);
      for (const u of [-.145, 0, .145]) lot.relief(dark, side, .29, u, .089, .893, .92, .014);
    }
    if (!lot.simple) for (const z of [-.084, .025, .134])
      lot.course(dark, .924, .937, .194, .051, -.133, z);
  } else if (country === "rina") {
    lot.course(cap, .844, .894, .747, .747, 0, 0, "hip");
    meridian(lot);
  } else {
    lot.course(cap, .844, .985, .626, .626, 0, 0, "spire4");
    if (!lot.simple) for (const side of [false, true]) for (const u of [-.31, 0, .31])
      lot.line(u ? porcelain : gilt, lot.wall(side, u, .846, .313), [0, .985, 0], .017);
    lot.course(gilt, .961, 1, .081, .081, 0, 0, "gem");
  }
}

// A stepped Art Deco crown. Each tier is an arch on every face, folded up
// towards a smaller square. Adjacent folds share their corner diagonals.
function fan(lot: Lot, base: number, radius: number, upper: number, setback: number) {
  const { roof, dark } = lot.p;
  const count = lot.simple ? 4 : 8;
  const silver = "#e0e7e9";
  for (let side = 0; side < 4; side++) {
    const sign = side < 2 ? 1 : -1;
    const wall = (u: number, v: number, d: number) => lot.wall(side % 2 === 1, sign * u, v, sign * d);
    const point = (a: number, f: number, offset = 0) =>
      wall(f * radius * Math.cos(a), base + f * (upper - base) * Math.sin(a), radius + offset);
    const edge = (i: number) => point(i * Math.PI / count, 1);
    const deck = (i: number) =>
      wall(setback * Math.cos(i * Math.PI / count), upper, setback);
    for (let i = 0; i < count; i++) {
      lot.face(roof, edge(i), deck(i), deck(i + 1));
      lot.face(roof, edge(i), deck(i + 1), edge(i + 1));
    }
    // Only the two visible street faces have an ornamental treatment.
    if (side > 1) continue;
    lot.face(silver, ...Array.from({ length: count + 1 }, (_, i) => edge(i)));
    const panes = radius > .26 ? 5 : 3;
    for (let i = 0; i < panes; i++) {
      const a = (i + .5) * Math.PI / panes;
      const arc = .98 / panes;
      lot.face(dark, point(a, .21, .007), point(a - arc, .82, .007), point(a + arc, .82, .007));
    }
    if (!lot.simple) for (let i = 0; i < count; i++)
      lot.line(porcelain, edge(i), edge(i + 1), .019);
  }
}

function steelCrown(lot: Lot) {
  const { country, roof, dark, stone } = lot.p;
  const clock = country === "determia";
  flutedOffice(lot, .128, .31, .931, 5, 3, country === "ida");
  lot.course(roof, .307, .327, .973);
  flutedOffice(lot, .326, .421, .842, 4, 2, false);
  lot.course(dark, .418, .431, .873);
  flutedOffice(lot, .43, clock ? .497 : .595, .764, 4, clock ? 1 : 3, false);
  if (clock) {
    lot.course(roof, .495, .512, .898);
    lot.course(stone, .511, .597, .792);
    clockFace(lot, .553, .399);
  } else if (country === "rina") {
    lot.course(gilt, .437, .451, .929);
    lot.course(roof, .451, .497, .974, .974, 0, 0, "hip");
  }
  lot.course(roof, .59, .606, .88);
  for (const x of [-.378, .378]) for (const z of [-.378, .378]) {
    lot.course(stone, .327, .588, .097, .097, x, z);
    if (country === "ida") {
      lot.course(roof, .581, .632, .195, .195, x, z, "octagon");
      lot.course(roof, .63, .684, .193, .193, x, z, "spire");
      if (!lot.simple) lot.course(gilt, .68, .709, .051, .051, x, z, "gem");
    } else if (country === "nosta") {
      lot.course(roof, .58, .664, .184, .184, x, z, "spire4");
    } else lot.course(roof, .581, .617, .121, .121, x, z, "hip");
    if (!lot.simple) {
      lot.course(porcelain, .434, .552, .11, .11, x, z);
      lot.course(gilt, .556, .581, .13, .13, x, z);
    }
  }
  fan(lot, .606, .439, .686, .35);
  fan(lot, .686, .35, .757, .271);
  fan(lot, .757, .271, .817, .191);
  fan(lot, .817, .191, .864, .115);
  lot.course(roof, .863, .883, .236);
  if (country === "ida" || country === "nosta") {
    lot.dome(roof, .881, .074, country === "ida" ? .293 : .239, 0, 0, country === "nosta");
  } else if (clock) {
    lot.course(dark, .881, .929, .294, .294, .058, -.058);
    lot.course(roof, .924, .94, .347, .347, .058, -.058);
    lot.course(stone, .65, .953, .169, .169, .201, -.201);
    lot.course(gilt, .951, 1, .048, .048, .26, -.26);
    return;
  } else if (country === "rina") {
    meridian(lot);
    return;
  } else {
    lot.course(lot.p.accent, .881, .938, .25, .25, 0, 0, "hip");
  }
  lot.course(gilt, .93, 1, .069, .069, 0, 0, "spire");
}

// Metropolitan Life. Keep a clear stretch of masonry around the two large
// dials, with a shadowed open gallery and a steep roof directly above.
function metropolitanClock(lot: Lot) {
  const { country, roof, stone, dark, glass, accent } = lot.p;
  flutedOffice(lot, .128, .218, .874, 5, 2, true);
  lot.course(roof, .215, .233, .946);
  lot.course(porcelain, .231, .246, .796);
  // A narrow campanile with an uninterrupted shaft and two oversized
  // projecting clock faces, clear of the surrounding terrace.
  const shaft = lot.wing(0, 0, .408, .408);
  flutedOffice(shaft, .244, .581, .924, 3, 6, false);
  for (const side of [true, false]) for (const sign of [-1, 1]) {
    lot.relief(stone, side, .179, sign*.19, .048, .244, .58, .038);
    lot.relief(gilt, side, .187, sign*.19, .056, .564, .589, .04);
  }
  lot.course(roof, .578, .595, .523);
  lot.course(stone, .594, .739, .552);
  clockFace(lot, .666, .28, .498);
  lot.course(dark, .736, .754, .592);
  lot.course(porcelain, .753, .764, .638);
  lot.course(glass, .764, .828, .318);
  for (const side of [true,false]) {
    if (!lot.simple) lot.arcade(side, .222, .422, 3, .764, .831, .06);
    else for (const u of [-.206, -.068, .068, .206])
      lot.relief(porcelain, side, .15, u, .047, .763, .833, .073);
  }
  lot.course(roof, .827, .842, .568);
  lot.course(gilt, .84, .857, .521);
  if (country === "rina") {
    lot.course(roof, .858, .899, .652, .652, 0, 0, "hip");
    meridian(lot);
  } else if (country === "determia") {
    lot.course(stone, .858, .907, .493);
    lot.course(roof, .905, .931, .582);
    lot.course(dark, .929, .98, .265, .265, .151, -.151);
    lot.course(roof, .978, 1, .333, .333, .151, -.151);
  } else {
    const paint = country === "imperia" ? accent : roof;
    lot.course(paint, .856, .959, .51, .51, 0, 0, "hip");
    if (!lot.simple) for (const side of [true,false]) for (const u of [-.25,0,.25])
      lot.line(gilt, lot.wall(side, u, .857, .256), lot.wall(side, u*.38, .96, .098), .019);
    if (country === "imperia") {
      lot.course(dark, .958, .98, .175, .175, 0, 0, "octagon");
      lot.course(gilt, .979, 1, .192, .192, 0, 0, "spire");
    } else {
      lot.dome(roof, .958, .042, country === "ida" ? .267 : .214, 0, 0, country === "nosta");
    }
  }
}

// Park Row. Place the two rotundas along the screen horizontal, so neither
// cupola can hide the other even on the narrow exchange lots.
function parkRow(lot: Lot) {
  const { country, roof, stone, dark, glass, accent } = lot.p;
  const lifts = country === "determia";
  flutedOffice(lot, .128, .342, .928, 5, 3, false);
  lot.course(dark, .34, .354, .963);
  lot.course(roof, .353, .373, .995);
  flutedOffice(lot, .371, .549, .897, 5, 3, true);
  lot.course(porcelain, .547, .568, .955);
  lot.course(stone, .567, .641, .874);
  for (const side of [true, false]) {
    for (const u of [-.307, -.102, .102, .307])
      lot.window(dark, side, .441, u, .144, .574, .634, true);
    if (!lot.simple) lot.arcade(side, .464, .827, 4, .568, .642, .026);
  }
  lot.course(dark, .64, .651, .903);
  lot.course(roof, .65, .671, .967);
  lot.course(porcelain, .669, .686, .914);
  lot.course(roof, .684, .716, .376, .376, 0, 0, "hip");
  for (const side of [-1, 1]) {
    const tower = lifts
      ? lot.wing(side * .169 + .15, side * .169 - .15, .341, .341)
      : lot.wing(side * .269, side * .269, .407, .407);
    tower.course(stone, .68, .829, .929, .929, 0, 0, "octagon");
    for (const facade of [true, false]) for (const u of [-.15, .15])
      tower.window(glass, facade, .432, u, .181, .697, .811, true);
    tower.course(gilt, .819, .835, 1.023, 1.023, 0, 0, "octagon");
    lantern(tower, .835, .896, .947, porcelain, glass);
    tower.course(dark, .895, .919, .994, .994, 0, 0, "octagon");
    if (lifts) {
      tower.course(roof, .918, .945, 1.026, 1.026, 0, 0, "octagon");
      tower.course(stone, .944, .978, .697, .697, 0, 0, "octagon");
      tower.course(roof, .977, 1, .984);
    } else {
      const onion = country === "nosta";
      const cap = country === "imperia" ? accent : roof;
      if (country === "rina") tower.course(roof, .917, .943, 1.094, 1.094, 0, 0, "hip");
      ribbedDome(tower, cap, country === "rina" ? .936 : .918, country === "rina" ? .047 : .067,
        country === "ida" ? 1.053 : .936, onion, gilt);
      tower.course(gilt, .972, 1, .155, .155, 0, 0, "gem");
    }
  }
}

// The Empire State's tall mooring mast is framed by four metal wings. Leave
// the stone shaft uninterrupted until it narrows into the observation deck.
function empireMast(lot: Lot) {
  const { country, roof, stone, dark, glass } = lot.p;
  flutedOffice(lot, .128, .214, .906, 5, 2, false);
  lot.course(roof, .212, .229, .956);
  const shaft = lot.wing(0, 0, .445, .445);
  flutedOffice(shaft, .228, .643, .942, 4, 8, false);
  for (const side of [true, false]) {
    for (const sign of [-1, 1]) {
      const u = sign * .163;
      lot.relief(stone, side, .207, u, .117, .228, .455, .127);
      lot.window(glass, side, .334, u, .075, .239, .441);
      if (!lot.simple) for (const h of [.28, .32, .36, .40])
        lot.relief(stone, side, .334, u, .094, h, h+.01, .015);
      lot.relief(roof, side, .201, u, .14, .452, .467, .157);
    }
    lot.relief(porcelain, side, .2, 0, .049, .227, .648, .049);
  }
  lot.course(roof, .641, .656, .47);
  flutedOffice(shaft, .654, .71, .705, 3, 1, false);
  lot.course(dark, .707, .721, .422);
  lot.course(roof, .72, .736, .533);
  lot.course(porcelain, .734, .747, .469);
  const shift = country === "determia" ? .157 : 0;
  if (shift) lot.course(stone, .717, .751, .324, .324, shift, -shift);
  const mast = lot.wing(shift,-shift,1,1);
  mast.course(glass, .746, .78, .313, .313, 0, 0, "octagon");
  mast.course(gilt, .78, .791, .4, .4, 0, 0, "octagon");
  mast.course("#adb8cd", .789, .923, .094, .094, 0, 0, "octagon");
  const reach = country === "ida" ? .213 : country === "rina" ? .19 : .158;
  for (const side of [true,false]) for (const sign of [-1,1]) {
    const point = (u: number, y: number, d: number) => mast.wall(side, u, y, sign * d);
    const flank = (u: number) => [point(u,.789,.044),point(u,.789,reach),point(u,.812,reach),
      point(u,.838,.105),point(u,.882,.048)];
    const a = flank(-.032), b = flank(.032);
    // Mirroring the wing also reverses the outward winding of its faces.
    const [left, right] = sign > 0 ? [a,b] : [b,a];
    mast.face(roof,...left);
    mast.face(roof,...right.slice().reverse());
    for (let i=1; i<4; i++) mast.face(porcelain,left[i],right[i],right[i+1],left[i+1]);
    if (!lot.simple) mast.line(gilt,point(0,.813,reach),point(0,.875,.056),.018);
  }
  mast.course(dark, .901, .918, .137, .137, 0, 0, "octagon");
  mast.course(roof, .916, .929, .154, .154, 0, 0, "octagon");
  mast.course(gilt, .926, .976, .048, .048, 0, 0, "octagon");
  if (country === "nosta" || country === "ida")
    mast.dome(roof, .969, .031, .126, 0, 0, country === "nosta");
  else if (country === "determia") {
    mast.course(stone, .969, .987, .147);
    mast.course(roof, .985, 1, .184);
  } else mast.course(gilt, .968, 1, .074, .074, 0, 0, "spire");
}

// Rockefeller Center. The tall, thin slab has an unbroken horizontal
// parapet. Its lower setbacks run down one end like organ pipes.
function radioCity(lot: Lot) {
  const { country, roof, stone, glass, dark } = lot.p;
  flutedOffice(lot, .128, .293, .924, 5, 3, false);
  lot.course(roof, .292, .31, .984);
  function slab(x: number, z: number, width: number, depth: number, top: number, bays: number) {
    const block = lot.wing(x,z,width,depth);
    block.course(stone, .309, top, 1);
    const upper = top - .024;
    for (const side of [true,false]) {
      const count = side ? 2 : bays;
      const step = .93/count;
      for (let i=0; i<count; i++) {
        const u = step*(i-(count-1)/2);
        block.window(glass,side,.5,u,.63*step,.321,upper);
        if (!lot.simple) for (let f=.367; f<upper-.017; f+=.057)
          block.relief(dark,side,.5,u,.645*step,f,f+.011,.014);
      }
      for (let i=1; i<count; ++i)
        block.relief(porcelain,side,.495,step*(i-count/2),.24*step,.31,top+.009,.041);
    }
    block.course(roof, top-.016, top+.008, 1.039, 1.067);
  }
  slab(.117,.054,.706,.632,.939,6);
  slab(-.322,-.152,.161,.59,.746,1);
  slab(-.432,-.241,.072,.441,.562,1);
  slab(-.044,-.361,.379,.19,.685,3);
  slab(.047,.413,.455,.087,.495,4);
  const deck = lot.wing(.117,.054,.706,.632);
  deck.course(stone, .946, .986, .932,.878);
  deck.course(roof, .985, 1, .984,.935);
  for (const side of [true,false]) {
    deck.window(dark,side,side ? .466 : .439,0,.746,.951,.977);
    if (!lot.simple) for (const u of [-.259,-.087,.087,.259])
      deck.relief(gilt,side,side ? .466 : .439,u,.031,.948,.982,.026);
  }
  // Keep the national signature on the terraces, below the flat crown.
  const ledge = lot.wing(-.318,-.058,.177,.241);
  if (country === "determia") {
    ledge.course(dark, .754, .789, .847);
    ledge.course(roof, .787, .807, 1);
  } else if (country === "nosta" || country === "ida") {
    ledge.dome(roof, .754, .052, country === "ida" ? .827 : .712, 0, 0, country === "nosta");
  } else if (country === "rina") {
    ledge.course(gilt, .754, .783, .697,.697,0,0,"hip");
    ledge.course(roof, .781, .816, .476,.476,0,0,"gem");
  } else {
    ledge.course(gilt, .754, .776, .731);
    ledge.course(lot.p.accent, .775, .811, .693,.693,0,0,"hip");
  }
}
