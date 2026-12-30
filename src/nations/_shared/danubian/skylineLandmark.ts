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

  for (const x of [-.323, .323]) for (const z of [-.323, .323]) {
    lot.course(porcelain, .405, .787, .112, .112, x, z);
    lot.course(roof, .785, .868, .142, .142, x, z, clock ? "hip" : "spire4");
    if (lot.simple) continue;
    lot.course(stone, .403, .47, .164, .164, x, z);
    lot.course(porcelain, .469, .494, .177, .177, x, z, "hip");
    lot.course(stone, .743, .781, .144, .144, x, z);
    lot.course(gilt, .78, .795, .155, .155, x, z);
    if (!clock) lot.course(gilt, .859, .889, .046, .046, x, z, "gem");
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
  flutedOffice(lot, .326, .436, .824, 4, 2, false);
  lot.course(dark, .433, .446, .859);
  flutedOffice(lot, .445, clock ? .548 : .65, .682, 3, clock ? 2 : 4, false);
  if (clock) {
    lot.course(roof, .546, .568, .841);
    lot.course(stone, .568, .65, .707);
    clockFace(lot, .607, .359);
  } else if (country === "rina") {
    lot.course(gilt, .437, .451, .929);
    lot.course(roof, .451, .497, .974, .974, 0, 0, "hip");
  }
  lot.course(roof, .648, .663, .719);
  for (const x of [-.336, .336]) for (const z of [-.336, .336]) {
    lot.course(stone, .327, .643, .097, .097, x, z);
    if (country === "ida") {
      lot.course(roof, .635, .694, .218, .218, x, z, "octagon");
      lot.course(roof, .693, .738, .21, .21, x, z, "spire");
      if (!lot.simple) lot.course(gilt, .728, .758, .051, .051, x, z, "gem");
    } else if (country === "nosta") {
      lot.course(roof, .638, .732, .184, .184, x, z, "spire4");
    } else lot.course(roof, .638, .689, .121, .121, x, z, "hip");
    if (!lot.simple) {
      lot.course(porcelain, .444, .605, .11, .11, x, z);
      lot.course(gilt, .618, .638, .13, .13, x, z);
    }
  }
  fan(lot, .663, .358, .739, .266);
  fan(lot, .739, .266, .807, .189);
  fan(lot, .807, .189, .864, .115);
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
  flutedOffice(lot, .128, .261, .914, 5, 2, true);
  lot.course(roof, .26, .282, .983);
  lot.course(porcelain, .281, .297, .855);
  flutedOffice(lot, .295, .55, .587, 3, 5, false);
  lot.course(roof, .548, .561, .643);
  lot.course(stone, .56, .713, .596);
  clockFace(lot, .636, .3, .451);
  lot.course(dark, .712, .724, .639);
  lot.course(porcelain, .723, .747, .738);
  lot.course(glass, .746, .835, .431);
  for (const side of [true,false]) {
    if (!lot.simple) lot.arcade(side, .307, .535, 3, .746, .836, .065);
    else for (const u of [-.268, -.09, .09, .268])
      lot.relief(porcelain, side, .214, u, .053, .746, .835, .093);
    if (!lot.simple) for (const sign of [-1,1]) {
      lot.relief(porcelain, side, .291, sign * .266, .045, .297, .712, .024);
      lot.relief(gilt, side, .32, sign * .253, .048, .695, .725, .024);
    }
  }
  lot.course(roof, .833, .849, .692);
  lot.course(gilt, .848, .859, .602);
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
    lot.course(paint, .858, .959, .603, .603, 0, 0, "hip");
    if (!lot.simple) for (const side of [true,false]) for (const u of [-.3,0,.3])
      lot.line(gilt, lot.wall(side, u, .859, .302), lot.wall(side, u*.38, .96, .115), .019);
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
  flutedOffice(lot, .128, .364, .918, 5, 4, false);
  lot.course(dark, .362, .373, .963);
  lot.course(roof, .372, .393, .995);
  flutedOffice(lot, .392, .619, .829, 4, 3, true);
  lot.course(porcelain, .618, .636, .914);
  lot.course(stone, .634, .731, .847);
  for (const side of [true,false]) {
    for (const u of [-.307, -.102, .102, .307])
      lot.window(dark, side, .424, u, .142, .65, .718, true);
    if (!lot.simple) lot.arcade(side, .46, .823, 4, .642, .732, .032);
  }
  lot.course(dark, .73, .741, .872);
  lot.course(roof, .74, .761, .959);
  lot.course(porcelain, .76, .771, .887);
  if (lifts) {
    lot.course(dark, .77, .811, .421, .421, -.136,.136);
    lot.course(roof, .81, .823, .475, .475, -.136,.136);
  } else lot.course(roof, .77, .799, .49, .49, 0, 0, "hip");
  for (const side of [-1,1]) {
    // Determia's two lift rooms are set back to clear the projecting
    // service deck and remain visible above the broad sixth-stage roof.
    const tower = lifts
      ? lot.wing(side * .173 + .173, side * .173 - .173, .293, .293)
      : lot.wing(side * .249, side * .249, .443, .443);
    tower.course(stone, .749, .843, .939, .939, 0, 0, "octagon");
    tower.course(gilt, .837, .85, 1.026, 1.026, 0, 0, "octagon");
    lantern(tower, .85, .909, .959, porcelain, glass);
    tower.course(dark, .907, .918, .994, .994, 0, 0, "octagon");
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
  flutedOffice(lot, .128, .265, .908, 5, 2, false);
  lot.course(roof, .264, .281, .974);
  flutedOffice(lot, .28, .671, .592, 4, 7, false);
  for (const side of [true,false]) {
    for (const sign of [-1,1]) {
      lot.relief(stone, side, .292, sign*.213, .142, .28, .534, .098);
      lot.window(glass, side, .39, sign*.213, .085, .299, .513);
      if (!lot.simple) for (const h of [.335, .38, .425, .47])
        lot.relief(stone, side, .389, sign*.213, .094, h, h+.01, .015);
      lot.relief(roof, side, .285, sign*.213, .168, .53, .544, .124);
    }
    lot.relief(porcelain, side, .287, 0, .062, .28, .692, .059);
  }
  lot.course(roof, .668, .683, .636);
  flutedOffice(lot, .682, .755, .492, 3, 2, false);
  lot.course(dark, .752, .769, .554);
  lot.course(roof, .767, .784, .616);
  lot.course(porcelain, .783, .793, .535);
  const shift = country === "determia" ? .157 : 0;
  if (shift) lot.course(stone, .756, .794, .368, .368, shift, -shift);
  const mast = lot.wing(shift,-shift,1,1);
  mast.course(glass, .792, .824, .386, .386, 0, 0, "octagon");
  mast.course(gilt, .823, .834, .445, .445, 0, 0, "octagon");
  mast.course("#d6e5ed", .832, .969, .131, .131, 0, 0, "octagon");
  const reach = country === "ida" ? .277 : country === "rina" ? .25 : .219;
  for (const side of [true,false]) for (const sign of [-1,1]) {
    const point = (u: number, y: number, d: number) => mast.wall(side, u, y, sign * d);
    const flank = (u: number) => [point(u,.832,.046),point(u,.832,reach),point(u,.857,reach),
      point(u,.896,.163),point(u,.94,.061)];
    const a = flank(-.046), b = flank(.046);
    // Mirroring the wing also reverses the outward winding of its faces.
    const [left, right] = sign > 0 ? [a,b] : [b,a];
    mast.face(roof,...left);
    mast.face(roof,...right.slice().reverse());
    for (let i=1; i<4; i++) mast.face(porcelain,left[i],right[i],right[i+1],left[i+1]);
    if (!lot.simple) mast.line(gilt,point(0,.854,reach),point(0,.938,.073),.026);
  }
  mast.course(dark, .94, .958, .172, .172, 0, 0, "octagon");
  mast.course(roof, .957, .969, .205, .205, 0, 0, "octagon");
  if (country === "nosta" || country === "ida")
    mast.dome(roof, .968, .032, .188, 0, 0, country === "nosta");
  else if (country === "determia") {
    mast.course(stone, .968, .987, .167);
    mast.course(roof, .985, 1, .225);
  } else mast.course(gilt, .968, 1, .139, .139, 0, 0, "spire");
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
  slab(.139,-.097,.604,.424,.939,5);
  slab(-.238,-.09,.15,.398,.822,1);
  slab(-.382,-.079,.138,.349,.687,1);
  slab(.081,.199,.683,.166,.638,5);
  slab(.157,.353,.476,.142,.459,4);
  const deck = lot.wing(.139,-.097,.604,.424);
  deck.course(stone, .946, .986, .932,.878);
  deck.course(roof, .985, 1, .984,.935);
  for (const side of [true,false]) {
    deck.window(dark,side,side ? .466 : .439,0,.746,.951,.977);
    if (!lot.simple) for (const u of [-.259,-.087,.087,.259])
      deck.relief(gilt,side,side ? .466 : .439,u,.031,.948,.982,.026);
  }
  // Keep the national signature on the terraces, below the flat crown.
  const ledge = lot.wing(-.233,-.085,.231,.246);
  if (country === "determia") {
    ledge.course(dark, .829, .864, .847);
    ledge.course(roof, .861, .879, 1);
  } else if (country === "nosta" || country === "ida") {
    ledge.dome(roof, .83, .052, country === "ida" ? .827 : .712, 0, 0, country === "nosta");
  } else if (country === "rina") {
    ledge.course(gilt, .83, .859, .697,.697,0,0,"hip");
    ledge.course(roof, .858, .886, .476,.476,0,0,"gem");
  } else {
    ledge.course(gilt, .829, .847, .731);
    ledge.course(lot.p.accent, .846, .882, .693,.693,0,0,"hip");
  }
}
