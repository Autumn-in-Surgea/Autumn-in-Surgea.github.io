import { gilt, porcelain, type Lot } from "./cityMasonry";
import { chimney, lantern, mansard, ribbedDome } from "./cityRoofs";
import { balcony } from "./streets";

// Two additional silhouettes per stage. The raised floor and the bell
// chambers use the same local proportions on the smaller heritage plot.
export function earlyLandmark(lot: Lot, stage: number, style: 1 | 2) {
  if (stage === 1) return style === 1 ? gallery(lot) : timberTower(lot.wing(.054,-.054,.877,.877));
  return style === 1 ? governor(lot) : twinSpires(lot);
}

// Dule Temple's two visible storeys, with the upper floor set inside
// the outer railing. The five central bays are picked out in vermilion.
function gallery(lot: Lot) {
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
  lot.course(roof, .38, .484, .989, .937, 0, 0, "hip");
  lot.course(dark, .454, .492, .779, .703);
  lot.course(pillar, .749, .784, .767, .674);
  switch (country) {
    case "imperia":
      lot.eaves(roof, .778, .945, .828, .761);
      for (const s of [-1,1]) lot.course(gilt, .923, 1, .077, .061, s * .293, 0, "gem");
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

// The octagonal galleries of Yingxian are condensed into three readable
// roof lines. The gold lip sits below the sloping planes, even in far view.
function timberTower(lot: Lot) {
  const { country, trim, roof, stone, dark, glass } = lot.p;
  const post = country === "imperia" || country === "nosta" ? trim : stone;
  const at = (i: number, r: number, h: number): Point =>
    [Math.sin(i * Math.PI / 4) * r, h, Math.cos(i * Math.PI / 4) * r];
  lot.course(dark, 0, .054, .921, .921, 0, 0, "octagon");
  lot.course(stone, .053, .087, .965, .965, 0, 0, "octagon");
  lot.steps(false, .389, 0, .266, .088, .185);
  lot.steps(true, .389, 0, .266, .088, .185);
  for (const [base, top, radius] of [[.086,.29,.484],[.366,.531,.377],[.61,.74,.282]]) {
    lot.course(country === "imperia" ? stone : glass, base, top, radius * 1.39, radius * 1.39, 0, 0, "octagon");
    if (!lot.simple) lot.course(post, top - .048, top, radius * 1.638, radius * 1.638, 0, 0, "octagon");
    lot.course(gilt, top - .013, top + .006, 2*radius, 2*radius, 0, 0, "octagon");
    const shoulder = top + (top > .7 ? .065 : .104);
    for (let i = 0; i < 8; i++) {
      const eave = at(i, radius, top + .006);
      const hip = at(i, radius * .527, shoulder);
      lot.face(roof, eave, at(i+1, radius, top + .006), at(i+1, radius * .527, shoulder), hip);
      if (!lot.simple) lot.line(dark, eave, hip, .016);
      if (i > 1 && i < 5) continue;
      const [x,,z] = at(i, radius * .73, base);
      lot.course(post, base, top-.035, .045, .045, x, z);
      if (!lot.simple) {
        lot.course(porcelain, base, base+.027, .07, .07, x, z);
        lot.course(trim, top-.066, top-.023, .089, .089, x, z);
        const mid = at(i+.5, radius*.655, base);
        lot.line(dark, mid, [mid[0],top-.045,mid[2]], .019);
      }
    }
    lot.course(trim, top+.027, shoulder+.008, radius*1.112, radius*1.112, 0, 0, "octagon");
  }
  switch (country) {
    case "imperia":
      lot.course(gilt, .809, .831, .351, .351, 0, 0, "octagon");
      lot.course(roof, .829, .955, .332, .332, 0, 0, "spire");
      lot.course(gilt, .903, 1, .08, .08, 0, 0, "gem");
      break;
    case "determia":
      lot.course(stone, .803, .951, .333);
      lot.course(roof, .947, 1, .401);
      lot.clock(.877, .17, .137, false);
      break;
    case "nosta":
    case "ida":
      ribbedDome(lot, roof, .807, .155, country === "ida" ? .409 : .374, country === "nosta", gilt);
      lot.course(gilt, .948, 1, .065, .065, 0, 0, "gem");
      break;
    case "rina":
      lantern(lot, .806, .939, .298, porcelain, dark);
      lot.course(roof, .938, 1, .361, .361, 0, 0, "hip");
  }
}

// A granite portal projects through two long galleries. The central pediment
// turns at right angles to the red roof of the Qingdao administration wing.
function governor(lot: Lot) {
  const { country, roof, glass, dark, stone, trim } = lot.p;
  const granite = country === "imperia" ? "#b37956" : trim;
  const wing = lot.wing(0, -.071, .94, .684);
  wing.facade(granite, 0, .178, .963, .952, 1, 5, true);
  wing.facade(stone, .178, .586, .951, .922, 2, 5);
  wing.course(porcelain, .575, .614, 1, .996);
  for (const y of [.165,.371]) {
    wing.course(granite, y, y+.035, .993, 1.117, 0, .06);
    balcony(wing, false, .463, 0, .94, y+.021, .092, .146);
  }
  if (country === "determia") {
    wing.course(roof, .613, .668, 1.013);
    wing.course(stone, .667, .759, .869, .748);
    wing.course(dark, .758, .782, .899, .796);
  } else {
    mansard(wing, country === "imperia" ? trim : roof, .614, .833, true);
  }
  const entry = lot.wing(0,.216,.383,.425);
  entry.course(granite, 0, .615, .931);
  entry.course(stone, .595, .712, .984);
  entry.steps(false, .467, 0, .706, .157, .152);
  entry.window(dark, false, .471, 0, .558, .131, .438, true);
  if (!lot.simple) {
    entry.relief(porcelain, false, .476, 0, .547, .347, .366, .016);
    entry.relief(stone, false, .474, 0, .049, .157, .352, .024);
    for (const s of [-1,1]) entry.window(glass, false, .479, s * .139, .181, .219, .331);
  }
  for (const side of [false,true]) {
    if (!lot.simple) entry.arcade(side, .521, .741, 1, .157, .483, .05, stone);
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
    if (country === "nosta") chimney(wing, -.267, -.094, .688, .938, .124, trim);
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
  const nave = lot.wing(0,-.047,.528,.848);
  const tile = country === "imperia" ? trim : roof;
  nave.facade(stone, 0, .48, .91, .914, 1, 3, true);
  nave.course(trim, .471, .509, .982, .946);
  nave.gable(tile, .501, .693, 1, 1, stone);
  nave.steps(false, .449, 0, .469, .068, .134);
  nave.window(dark, false, .475, 0, .361, .068, .327, true);
  if (!lot.simple) {
    nave.arcade(false, .516, .459, 1, .068, .387, .056);
    for (const s of [-1,1]) nave.line(porcelain,[s*.497,.507,.504],[0,.693,.504],.034);
    nave.course(roof, .69, .721, .054, 1.007);
    for (const z of [-.341,-.082,.159]) nave.relief(porcelain,true,.443,z,.057,.019,.493,.058);
  }
  if (country === "determia") nave.clock(.485, .52, .347, false);
  else {
    const radius = .181;
    const point = (i: number, r: number, d: number): Point => [
      r*Math.cos(i*Math.PI/6), .481+r*Math.sin(i*Math.PI/6)*nave.width/nave.height, d,
    ];
    for (const [r,d,color] of [[radius,.515,porcelain],[radius*.807,.523,glass]] as const)
      nave.face(color,...Array.from({length:12},(_,i)=>point(i,r,d)));
    if (!lot.simple) for (let i=0;i<6;i++)
      nave.line(gilt,point(i,radius*.84,.531),point(i+6,radius*.84,.531),.018);
  }
  for (const s of [-1,1]) {
    const tower = lot.wing(.317*s,.06,.314,.349);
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
