import { gilt, porcelain, Lot } from "./cityMasonry";
import { chimney, lantern, ribbedDome } from "./cityRoofs";
import { balcony } from "./streets";

// Two additional silhouettes per stage. The raised floor and the bell
// chambers use the same local proportions on the smaller heritage plot.
export function earlyLandmark(lot: Lot, stage: number, style: 1 | 2) {
  if (stage === 1) return style === 1 ? gallery(lot) : maniHall(lot);
  if (style === 1) return governor(lot);
  // Turn the twin belfries towards the street corner so the nave and both
  // spires remain separate in the board's fixed diagonal view.
  const { m, p, width, depth, height, simple, elevation } = lot;
  const start = m.vertexCount;
  twinSpires(new Lot(m, p, 0, 0, width, depth, height, simple, elevation));
  m.placeFrom(start, -Math.PI / 7, 1, lot.x, lot.z);
}

// Dule Temple's two visible storeys, with the upper floor set inside
// the outer railing. The five central bays are picked out in vermilion.
function gallery(plot: Lot) {
  // A low covered approach turns into the taller double gallery. Keep the
  // whole walkway, including the three open bays, at the distant scale.
  const { dark: shadow, roof: tiles, stone: plinth, trim: column } = plot.p;
  const walk = plot.wing(-.292, -.122, .333, .654);
  walk.course(plinth, 0, .094, .962, 1);
  for (const z of [-.432,-.144,.144,.432]) for (const x of [-.315,.315]) {
    walk.course(column, .09, .311, .115, .061, x, z);
    if (!walk.simple) walk.course(plinth, .242, .293, .215, .125, x, z);
  }
  walk.course(shadow, .286, .319, .987, .973);
  walk.course(tiles, .316, .41, 1.102, 1.051, 0, 0, "hip");
  walk.course(gilt, .407, .43, .122, .569);
  const lot = plot.wing(.135, .108, .723, .785);
  const { country, dark, trim, stone, roof, glass } = lot.p;
  const imperial = country === "imperia";
  const pillar = imperial || country === "nosta" ? trim : porcelain;
  lot.course(dark, 0, .065, .848, .791);
  lot.course(stone, .063, .096, .898, .819);
  lot.steps(false, .401, 0, .367, .097, .089);
  for (const upper of [false, true]) {
    const width = upper ? .556 : .705, depth = upper ? .45 : .564;
    const base = upper ? .491 : .095, top = upper ? .755 : .344;
    lot.course(imperial ? "#983d29" : stone, base, top, width, depth);
    for (const side of [false, true]) {
      const d = (side ? width : depth) / 2, span = side ? depth : width;
      const count = side || upper ? 3 : 5, bay = span / count;
      for (let i = 0; i < count; i++) {
        const u = (i + .5) * bay - span / 2;
        const entry = !upper && !side && i === 2;
        lot.bay(side, d, u, bay * .762,
          entry ? base : base + .061, top - .028, country === "ida", entry ? dark : imperial ? porcelain : glass);
      }
      const post = d + .054;
      for (let i = 0; i <= count; i++) {
        const u = (i - count / 2) * (span + .096) / count;
        lot.relief(pillar, side, post - .032, u, .038, base, top, .045);
        if (!lot.simple) {
          lot.relief(pillar, side, post - .048, u, .099, top - .036, top, .094);
          lot.relief(stone, side, post - .055, u, .061, top - .003, top + .022, .123);
        }
      }
      if (upper) balcony(lot, side, d, 0, span + .148, base, .085, .102);
    }
  }
  lot.course(trim, .34, .382, .916, .789);
  lot.course(gilt, .376, .398, 1.044, .952);
  lot.course(roof, .397, .484, 1.043, .953, 0, 0, "hip");
  lot.course(dark, .454, .492, .779, .703);
  lot.course(pillar, .749, .784, .767, .674);
  switch (country) {
    case "imperia":
      lot.course(roof, .776, .848, .97, .874, 0, 0, "hip");
      lot.gable(roof, .816, .963, .679, .653, trim);
      lot.course(gilt, .956, 1, .068, .765);
      for (const z of [-.348,.348]) lot.course(gilt, .953, 1, .09, .082, 0, z, "gem");
      lot.course(dark, .692, .793, .22, .048, 0, .312);
      lot.course(gilt, .717, .769, .17, .019, 0, .339);
      break;
    case "nosta":
      lot.gable(roof, .769, .991, .886, .816, trim);
      lot.course(porcelain, .966, 1, .064, .84);
      lot.window(dark, false, .411, 0, .135, .794, .915, true);
      break;
    case "ida":
      lot.course(roof, .779, .809, .816, .76);
      ribbedDome(lot, roof, .807, .157, .713, false, gilt);
      lot.course(gilt, .956, 1, .079, .079, 0, 0, "gem");
      break;
    case "rina":
      lot.course(gilt, .768, .781, .816, .738);
      lot.course(roof, .778, .833, .814, .736, 0, 0, "hip");
      lantern(lot, .81, .953, .492, stone, dark);
      lot.course(gilt, .944, .954, .505, .505, 0, 0, "octagon");
      lot.course(roof, .953, 1, .409, .409, 0, 0, "hip");
      break;
    case "determia":
      lot.course(roof, .78, .826, .82, .734);
      lot.course(stone, .822, .964, .55, .344, -.081, .156);
      lot.course(roof, .962, 1, .576, .366, -.081, .156);
      lot.wing(-.079,.156,.55,.344).clock(.898, .503, .207, false);
      if (!lot.simple) for (const x of [-.24,0,.24])
        lot.course(glass, .824, .884, .118, .189, x,-.186,"hip");
  }
}

type Point = [number, number, number];

// Longxing Temple's Mani Hall. The four gabled porches break through the
// lower eaves. Turn the cross so the two side roofs flank the front gable.
function maniHall(plot: Lot) {
  const { m, p, width, depth, height, simple, elevation } = plot;
  const { country, trim, roof, stone, dark, glass } = p;
  const size = (width + depth) / 2;
  const lot = new Lot(m, p, 0, 0, size, size, height, simple, elevation);
  const start = m.vertexCount;
  const post = country === "imperia" || country === "nosta" ? trim : stone;
  lot.course(stone, 0, .081, .565);
  lot.course(post, .079, .395, .472);
  lot.course(dark, .384, .416, .597);
  lot.course(roof, .415, .594, .652, .652, 0, 0, "hip");
  lot.course(country === "imperia" ? trim : glass, .501, .699, .401);
  lot.course(post, .623, .659, .465);

  for (let i = 0; i < 4; i++) {
    const first = m.vertexCount;
    maniPorch(lot, post, i === 0 || i === 3);
    m.placeFrom(first, i * Math.PI / 2, 1, 0, 0);
  }
  maniRoof(lot, post);
  m.placeFrom(start, -.341, 1, plot.x, plot.z);
}

function maniPorch(lot: Lot, post: string, facing: boolean) {
  const { country, roof, stone, dark, trim, glass, accent } = lot.p;
  const peak = country === "nosta" ? .692 : .625;
  const frame = country === "nosta" ? porcelain : gilt;
  lot.course(stone, 0, .087, .362, .201, 0, .355);
  lot.course(country === "imperia" ? stone : trim, .083, .382, .281, .191, 0, .311);
  if (!lot.simple) {
    lot.course(glass, .138, .295, .289, .091, 0, .351);
    lot.course(dark, .349, .399, .371, .26, 0, .353);
    for (const u of [-.086, .086]) lot.line(roof, [-.21,.412,.355+u], [0,peak,.355+u], .014);
  }
  lot.course(frame, lot.simple ? .378 : .396, .415, .419, .303, 0, .359);
  lot.wing(0,.355,1,1).gable(roof, .414, peak, .42, .313, post);
  lot.course(gilt, peak - .016, peak + .019, .047, .348, 0, .359);
  if (!facing) return;
  lot.steps(false, .454, 0, .205, .088, .069);
  lot.window(dark, false, .407, 0, .161, .087, .339, country === "ida");
  for (const s of [-1, 1]) {
    lot.course(post, .085, .385, .049, .045, s * .129, .427);
    if (lot.simple) continue;
    lot.course(stone, .087, .121, .068, .065, s * .129, .427);
    lot.course(trim, .31, .35, .079, .084, s * .129, .427);
    lot.line(frame, [s * .207,.414,.513], [0,peak,.513], .019);
    lot.relief(trim, false, .413, s * .057, .014, .088, .349, .012);
    lot.course(post, .088, .374, .037, .035, s * .148, .279);
  }
  if (country === "determia") {
    if (lot.simple) lot.window(porcelain, false, .512, 0, .102, .444, .536);
    else lot.clock(.49, .514, .112, false);
  } else if (country === "ida") lot.window(glass, false, .512, 0, .096, .428, .538, true);
  else lot.course(country === "rina" ? accent : gilt, .438, .539, .106, .053, 0, .511, "gem");
}

// The hipped skirt meets the two vertical gables at the change in pitch.
// Each corner lifts above the middle of the eave, carrying the gilt fascia.
function maniRoof(lot: Lot, post: string) {
  const { country, roof, dark, stone, trim } = lot.p;
  const half = country === "rina" ? .251 : .194;
  const shoulder = country === "nosta" ? .755 : .788;
  const corner = country === "determia" ? .67 : .719;
  const rim = country === "nosta" ? porcelain : gilt;
  const ring = (w: number, d: number, h: number, lift: number) =>
    [[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]]
      .map(([x,z]): Point => [x*w, x*z ? lift : h, z*d]);
  const edge = ring(.351,.306,.638,corner-.032);
  const skirt = ring(.351,.306,.67,corner);
  const bend = ring(half,.162,shoulder,shoulder);
  for (let i = 0; i < 8; i++) {
    const j = (i+1)%8;
    lot.face(rim, edge[i], skirt[i], skirt[j], edge[j]);
    lot.face(roof, skirt[i], bend[i], bend[j]);
    lot.face(roof, skirt[i], bend[j], skirt[j]);
  }
  for (const s of [-1, 1]) {
    const tip: Point = [s*half,.945,0];
    const hip: Point = [s*half,shoulder,s*.162];
    lot.face(roof, hip, tip, [-s*half,.945,0], [-s*half,shoulder,s*.162]);
    lot.face(post, hip, [s*half,shoulder,-s*.162], tip);
    for (const t of [-1, 1]) {
      const knee: Point = [s*half,shoulder,t*.162];
      lot.line(gilt, [s*.351,corner,t*.306], knee, .027);
      lot.line(gilt, knee, tip, .024);
      if (!lot.simple) {
        for (const u of [.32,.65]) {
          const mid: Point = [s*half*u,shoulder,t*.162];
          lot.line(roof, [s*.351*u,.67+(corner-.67)*u,t*.306], mid, .014);
          lot.line(roof, mid, [s*half*u,.945,0], .014);
        }
      }
    }
  }
  lot.course(gilt, .938, .968, half * 2 + .096, .045);
  if (country === "nosta") chimney(lot, .147, -.104, .814, 1, .097, trim);
  else if (country === "determia") {
    lot.course(dark, .876, .979, .376, .136);
    lot.course(stone, .969, 1, .439, .172);
    if (!lot.simple) for (const x of [-.132,-.044,.044,.132])
      lot.relief(porcelain, false, .068, x, .021, .883, .969, .015);
  } else for (const s of [-1, 1]) {
    const x = s * (half + .034);
    if (country === "ida") {
      lot.course(stone, .875, .908, .123, .128, x, 0);
      if (lot.simple) lot.course(gilt, .881, 1, .151, .151, x, 0, "gem");
      else lot.dome(gilt, .903, .097, .15, x, 0);
    } else if (country === "rina") {
      lot.course(stone, .876, .94, .097, .101, x, 0);
      lot.course(roof, .938, 1, .145, .145, x, 0, "hip");
    } else {
      lot.line(dark, [x,.913,0], [x+s*.049,.988,0], .031);
      lot.course(gilt, .899, 1, .086, .088, x, 0, "gem");
    }
  }
}

// The granite gate anchors an L-shaped courtyard. The two arcades end
// well below the gate's paired upper windows and its oversailing pediment.
function governor(lot: Lot) {
  const { country, roof, glass, dark, stone, trim } = lot.p;
  const granite = country === "imperia" ? "#b37956" : trim;
  const tile = country === "imperia" ? trim : roof;
  for (const side of [false,true]) {
    const wing = side ? lot.wing(-.203,.165,.441,.622) : lot.wing(.163,-.207,.622,.439);
    wing.course(granite, 0, .087, .96, .96);
    wing.facade(stone, .086, .421, side ? .636 : .926, side ? .926 : .636, 2, 3, true);
    for (const y of [.085,.253]) {
      wing.relief(granite,side,.304,0,.97,y,y+.024,.189);
      if (lot.simple) {
        for (const u of [-.43,-.143,.143,.43])
          wing.relief(porcelain,side,.397,u,.057,y+.02,y+.171,.083);
      } else wing.arcade(side,.485,.857,3,y+.02,y+.17,.064);
    }
    wing.course(porcelain, .417, .451, .995, .991);
    if (country === "determia") {
      wing.course(roof,.448,.491,1.022,1.034);
      wing.course(dark,.49,.526,.81,.81);
    } else {
      wing.course(tile,.448,.563,1.041,1.04,0,0,"hip");
      wing.course(porcelain,.56,.58,side ? .054 : .554,side ? .554 : .054);
    }
  }
  const entry = lot.wing(-.216,-.209,.453,.451);
  entry.course(granite, 0, .615, .931);
  entry.course(stone, .595, .712, .984);
  entry.steps(true, .467, 0, .706, .157, .117);
  entry.window(dark, true, .471, 0, .558, .131, .438, true);
  if (!lot.simple) {
    entry.relief(porcelain, true, .476, 0, .547, .347, .366, .016);
    entry.relief(stone, true, .474, 0, .049, .157, .352, .024);
    for (const s of [-1,1]) entry.window(glass, true, .479, s * .139, .181, .219, .331);
  }
  for (const side of [false,true]) {
    if (side && !lot.simple) entry.arcade(side, .521, .741, 1, .157, .483, .05, stone);
    for (const s of [-1, 1]) entry.bay(side, .491, s*.204, .253, .511, .663, true, glass);
  }
  entry.course(porcelain, .701, .749, 1.111);
  if (country === "ida") {
    ribbedDome(entry, roof, .748, .223, 1.038, false, gilt);
    entry.course(gilt, .957, 1, .142, .142, 0, 0, "gem");
  } else if (country === "determia") {
    entry.course(stone, .743, .949, .921);
    entry.course(roof, .947, 1, 1.119);
    entry.clock(.839, .467, .42, false);
  } else if (country === "rina") {
    entry.course(roof, .748, .798, 1.105, 1.105, 0, 0, "hip");
    lantern(entry, .789, .919, .739, stone, glass);
    entry.course(roof, .918, 1, .835, .835, 0, 0, "hip");
  } else {
    if (country === "nosta") chimney(entry, -.287, -.187, .789, .98, .152, trim);
    entry.relief(porcelain, false, .513, 0, 1.045, .711, .747, .064);
    entry.gable(roof, .747, .966, 1.086, 1.132, country === "imperia" ? stone : trim);
    entry.course(country === "imperia" ? gilt : porcelain, .961, 1, .103, 1.185);
    entry.window(dark, false, .57, 0, .202, .767, .855, true);
    if (!lot.simple) for (const s of [-1,1])
      entry.line(porcelain, [s*.54,.747,.568], [0,.965,.568], .056);
  }
}

// The clock and the rose window occupy the centre of the end wall. Only
// this pair has two full-height shafts framing the entrance on the street.
function twinSpires(lot: Lot) {
  const { country, roof, dark, glass, trim, stone } = lot.p;
  const nave = lot.wing(0,-.11,.51,.751);
  const tile = country === "imperia" ? trim : roof;
  nave.facade(stone, 0, .388, .91, .914, 1, 3, true);
  nave.course(trim, .382, .41, .982, .946);
  nave.gable(tile, .408, .527, 1, 1, stone);
  nave.steps(false, .449, 0, .469, .068, .134);
  nave.window(dark, false, .475, 0, .361, .068, .245, true);
  if (!lot.simple) {
    nave.arcade(false, .516, .459, 1, .068, .288, .056);
    for (const s of [-1,1]) nave.line(porcelain,[s*.497,.414,.504],[0,.527,.504],.034);
    nave.course(roof, .522, .541, .054, 1.007);
    for (const z of [-.341,-.082,.159]) nave.relief(porcelain,true,.443,z,.057,.019,.401,.058);
  }
  if (country === "determia") nave.clock(.355, .52, .347, false);
  else {
    const radius = .208;
    const point = (i: number, r: number, d: number): Point => [
      r*Math.cos(i*Math.PI/6), .347+r*Math.sin(i*Math.PI/6)*nave.width/nave.height, d,
    ];
    for (const [r,d,color] of [[radius,.515,porcelain],[radius*.807,.523,glass]] as const)
      nave.face(color,...Array.from({length:12},(_,i)=>point(i,r,d)));
    if (!lot.simple) for (let i=0;i<6;i++)
      nave.line(gilt,point(i,radius*.84,.531),point(i+6,radius*.84,.531),.018);
  }
  for (const s of [-1,1]) {
    const tower = lot.wing(.359*s,.092,.251,.291);
    tower.course(trim, 0, .099, .984);
    tower.facade(stone, .098, .574, .886, .914, 2, 1, true);
    tower.course(porcelain, .567, .611, 1.053);
    tower.course(dark, .608, .709, .739);
    for (const side of [true,false]) {
      if (!lot.simple) tower.arcade(side, .452, .689, 1, .609, .714, .064);
      for (const u of [-.406,.406]) tower.relief(stone, side, .367, u, .123, .609, .718, .085);
    }
    tower.course(gilt, .706, .731, 1);
    if (country === "determia") {
      tower.course(roof, .728, .783, 1.071);
      tower.facade(stone, .781, .951, .738, .769, 1, 2);
      tower.course(roof, .947, 1, .932);
    } else if (country === "nosta" || country === "ida") {
      tower.course(roof, .728, .764, .943, .943, 0, 0, "octagon");
      ribbedDome(tower, roof, .762, .194, 1.092, country === "nosta", porcelain);
      tower.course(gilt, .947, 1, .11, .11, 0, 0, "gem");
    } else {
      tower.course(roof, .728, .978, 1.092, 1.092, 0, 0, country === "rina" ? "hip" : "spire");
      if (!lot.simple && country === "imperia") for (let i=0;i<8;i++) {
        const a=i*Math.PI/4;
        tower.line(dark, [.547*Math.cos(a),.729,.547*Math.sin(a)], [0,.976,0], .024);
      }
      tower.course(gilt, .953, 1, .128, .128, 0, 0, "gem");
    }
  }
}
