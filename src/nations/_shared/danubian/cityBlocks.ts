import type { Miniature } from "../../../scene/miniature";
import { Lot, porcelain, type Glazes } from "./cityMasonry";
import { cupola, mansard } from "./cityRoofs";
import { courtFurniture, streetDetails } from "./streets";

function granary(lot: Lot) {
  const { trim, dark, stone } = lot.p;
  // Open, single-pitch straw shed with a raised threshing floor and bins.
  lot.course(dark, 0, .133, .87, .804);
  lot.course(stone, .118, .176, .914, .87);
  for (const s of [-1, 1]) {
    lot.course(dark, .139, .816, .066, .096, s * .402, -.346);
    lot.course(dark, .139, .561, .066, .096, s * .402, .346);
    lot.line(dark, [s * .402, .873, -.493], [s * .402, .507, .493], .051);
    lot.course(trim, .169, .402, .304, .52, s * .199, -.08);
    lot.course(stone, .269, .316, .328, .535, s * .199, -.08);
  }
  lot.line(dark, [-.413, .781, -.353], [.413, .781, -.353], .081);
  lot.line(dark, [-.413, .557, .365], [.413, .557, .365], .071);
  lot.face(trim, [-.50, .535, .498], [.50, .535, .498], [.50, .921, -.498], [-.50, .921, -.498]);
  for (const x of [-.375, -.124, .124, .375])
    lot.line(wood, [x, .551, .492], [x, .936, -.492], .025);
}

// A roof and a quiet wall read as a single mass next to the civic landmark.
// The surrounding blocks carry fewer colours and less detail per building.
function streetHouse(lot: Lot, stage: number, index: number) {
  const { country, roof, stone, dark, trim } = lot.p;
  const wall = index % 3 === 0 ? porcelain : stone;
  const glaze = index % 4 === 2 ? dark : roof;
  const floors = stage === 6 ? 3 : stage >= 3 && stage < 5 ? 2 : 1;
  const bays = lot.width < .22 || lot.depth < .18 ? 1 : 2;
  if (stage === 0) {
    if (index % 2 === 0) {
      if (lot.simple) {
        lot.course(dark, 0, .155, .867, .813);
        lot.course(stone, .155, .529, .788, .698);
        lot.face(trim, [-.50, .535, .498], [.50, .535, .498], [.50, .921, -.498], [-.50, .921, -.498]);
        return;
      }
      granary(lot);
      return;
    }
    lot.facade(stone, 0, .58, .86, .89, 1, 1);
    lot.gable(index % 2 ? roof : trim, .58, 1, 1, 1, wall);
    if (!lot.simple) {
      for (const x of [-.385, .385]) lot.course(dark, 0, .573, .056, .055, x, .442);
      for (const z of [-.31, 0, .31]) lot.line(trim, [-.487, .601, z], [0, .99, z], .036);
      lot.relief(dark, true, .425, 0, .949, .49, .561, .049);
    }
    return;
  }
  switch (country) {
    case "imperia":
      return streetDetails(lot, stage, index, glaze, wall);
    case "determia":
      lot.facade(wall, 0, .68, .94, .93, floors, bays);
      lot.course(dark, .67, .745, 1);
      if (index % 3 === 1) {
        lot.course(glaze, .744, .851, .94, .911);
        lot.course(glaze, .845, 1, .271, .82, .315);
        lot.course(stone, .847, .967, .261, .813, -.315);
      } else {
        lot.course(glaze, .745, 1, index % 2 ? .94 : .61, .84, index % 2 ? 0 : .13);
        if (index % 2 === 0) lot.course(wall, .74, .93, .25, .78, -.34);
      }
      break;
    case "nosta":
      lot.facade(index % 4 === 1 ? trim : wall, 0, .53, .85, .91, floors, bays);
      if (index % 3 === 1) {
        mansard(lot, glaze, .53, 1, false);
      } else if (stage >= 4 && index % 4 === 2) {
        lot.course(stone, .528, .692, .942, .942, 0, 0, "hip");
        lot.course(glaze, .672, .81, .453, .458, 0, 0, "octagon");
        lot.dome(roof, .806, .192, .613, 0, 0, true);
      } else {
        lot.gable(glaze, .53, 1, 1, 1, index % 4 === 1 ? stone : trim);
        lot.window(dark, false, .502, 0, .175, .56, .75);
        if (stage !== 5) lot.line(porcelain, [0, .976, -.486], [0, .976, .49], .063);
      }
      break;
    case "ida":
      lot.facade(wall, 0, .64, .93, .93, floors, bays, true);
      lot.course(trim, .62, .685, 1, 1);
      if (index % 3) {
        // A long shop house uses a pair of octagonal vaults. Stretching
        // a single dome along the ridge would make the plan illegible.
        const long = lot.width > lot.depth * 1.43, deep = lot.depth > lot.width * 1.43;
        if (long || deep) for (const s of [-1, 1])
          lot.wing(long ? .228 * s : 0, deep ? .228 * s : 0, long ? .481 : 1, deep ? .481 : 1)
            .dome(glaze, .68, .32, .927);
        else lot.dome(glaze, .683, .317, .92);
      }
      else {
        lot.course(stone, .67, .91, .78, .76, -.084, -.085);
        lot.course(glaze, .90, 1, .84, .81, -.084, -.085);
      }
      break;
    case "rina":
      lot.course(dark, 0, .09, .92, .96);
      lot.facade(wall, .09, .62, .76, .76, floors, bays);
      lot.course(dark, .60, .68, .85);
      if (index % 3 === 1) {
        lot.course(glaze, .68, .808, 1, 1, 0, 0, "hip");
        lot.course(dark, .803, .938, .444);
        lot.course(glaze, .917, 1, .593, .592, 0, 0, "hip");
      } else lot.course(glaze, .68, 1, 1, 1, 0, 0, index % 2 ? "hip" : "spire");
      break;
  }
  if (!lot.simple) streetDetails(lot, stage, index, glaze, wall);
}

const wood = "#ae5533";

// Small towns form an L around the square. Streets remain unpaved and the
// low, nearest lots leave the city name and a garrison visible.
type Plot = [x: number, z: number, width: number, depth: number, scale: number];
const squares: Plot[][] = [
  [[.354, -.144, .257, .578, .90], [-.172, .339, .543, .264, .60]],
  [[.362, -.297, .239, .344, .64], [.195, .326, .529, .220, .88], [-.296, .335, .284, .264, .54]],
  [[.348, .131, .229, .616, .72], [-.240, .352, .45, .231, .93], [.351, -.337, .231, .245, .52]],
  [[.340, -.291, .218, .300, .92], [.343, .039, .246, .261, .60], [-.016, .342, .462, .251, .53]],
];

const streets: Plot[][] = [
  [[.358, -.144, .232, .578, .87], [-.194, .340, .524, .249, .57], [.307, .337, .324, .253, .68]],
  [[.347, -.267, .222, .369, .53], [-.305, .336, .288, .278, .86], [.205, .354, .548, .227, .92]],
  [[.355, .135, .245, .654, .65], [.349, -.352, .225, .229, .98], [-.157, .327, .482, .247, .78]],
  [[.342, -.290, .241, .324, .76], [.348, .043, .253, .24, .88], [-.100, .33, .728, .209, .51]],
];

const districts: Plot[][] = [
  [[.35, -.31, .239, .319, .98], [.353, .025, .241, .245, .69], [-.244, .343, .438, .228, .54], [.243, .333, .399, .264, .81]],
  [[.36, -.305, .216, .268, .66], [.34, .147, .237, .628, .79], [-.323, .332, .302, .266, .90], [.031, .331, .301, .23, .44]],
  [[.354, -.135, .246, .612, .75], [.337, .325, .243, .226, .56], [-.310, .338, .279, .271, .67], [.018, .333, .26, .261, .91]],
  [[.353, -.27, .21, .355, .48], [.333, .051, .243, .212, .84], [-.226, .351, .409, .227, .82], [.257, .327, .376, .261, .50]],
];

// Add real occupied storeys below the upper floors. A stretched roof, clock
// dial or window moulding would change the proportions of the national style.
export function onPodium(lot: Lot, rise: number) {
  const { m, p, x, z, width, height, depth, simple } = lot;
  const base = new Lot(m, p, x, z, width, depth, rise, simple);
  const floors = Math.max(1, Math.round(rise / .127));
  const span = p.country === "rina" ? .857 : .925;
  const arched = p.country === "ida";
  base.course(p.stone, 0, 1, span);
  if (!simple) base.course(porcelain, 1 - .127 / floors, 1, span + .042);
  for (const side of [true, false]) {
    const offset = span / 2;
    for (let f = 0; f < floors; f++) {
      if (simple) {
        base.window(p.glass, side, offset, 0, span * .69, (f + .177) / floors, (f + .722) / floors);
        continue;
      }
      for (const u of [-.299, 0, .299])
        base.window(p.glass, side, offset, u * span, span * .199, (f + .14) / floors, (f + .778) / floors, arched);
      if (f < floors - 1) base.window(porcelain, side, offset, 0, span, (f + .804) / floors, (f + .892) / floors);
    }
  }
  return new Lot(m, p, x, z, width, depth, height - rise, simple, rise);
}

export function cityBlocks(m: Miniature, p: Glazes, stage: number, variant: number, simple: boolean) {
  if (stage < 5) {
    const plans = stage < 3 ? squares : stage === 3 ? streets : districts;
    const height = [.24, .347, .399, .502, .574][stage];
    for (const [i, [x, z, w, d, scale]] of plans[variant].entries())
      streetHouse(new Lot(m, p, x, z, w, d, height * scale, simple), stage, i + variant);
    if (!simple) courtFurniture(m, p, stage);
    return;
  }

  // Repeat the same limestone and muted window glass around the perimeter.
  // The centre keeps the national finish, so the tower reads above a busy block.
  const street = { ...p, stone: "#f8eacf", glass: "#49657e", dark: "#37435c" };
  // Shop houses rise into a belt of offices. Step down towards the camera
  // (-X, +Z) and leave a lower shoulder at the far corner behind the crown.
  const towers = stage === 6;
  const heights = towers ? [.655, .784, .94, 1.104] : [.342, .437, .524, .629];
  const front = towers ? [.484, .546, .62, .681] : [.3, .346, .379, .42];
  for (let i = 0; i < 12; i++) {
    const edge = Math.floor(i / 3);
    const u = (i % 3) * .25 - .375;
    const [x, z] = [[-.375, u], [u, .375], [.375, -u], [-u, -.375]][edge];
    const size = (i + variant) % 3 ? .225 : .236;
    const tier = (i * 3 + edge * 2 + variant) % 4;
    const near = x < 0 && z > 0;
    const height = near ? front[tier] : heights[tier];
    const h = i === 9 ? Math.min(height, towers ? .939 : .562) : height;
    const rise = h * (towers ? .36 : .47);
    streetHouse(onPodium(new Lot(m, street, x, z, size, size, h, simple), rise), stage, i + variant);
  }
  // A second, lower landmark and two arcade houses complete the four
  // central lots, with a crossroads under the neighbouring clock tower.
  const bank = onPodium(new Lot(m, p, .147, -.08, .158, .275, towers ? 1.063 : .765, simple),
    towers ? .31 : .224);
  if (p.country === "imperia") {
    bank.facade(p.stone, 0, .62, .898, .921, 3, 2);
    cupola(bank, .62, 1, towers ? p.roof : p.accent);
  } else streetHouse(bank, stage, variant);
  for (const s of [-1, 1]) streetHouse(
    onPodium(new Lot(m, p, s * .119, .148, .208, .16, (towers ? .829 : .625) - .05 * s, simple),
      towers ? .296 : .223),
    stage, s + variant + 2);
}
