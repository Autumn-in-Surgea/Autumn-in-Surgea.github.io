import type { Miniature } from "../../../scene/miniature";
import { colonnade, office } from "../../determia/blocks";
import { Lot, porcelain, type Glazes } from "./cityMasonry";
import { cityPlan } from "./cityPlan";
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
export function streetHouse(lot: Lot, stage: number, index: number) {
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
      return office(lot, stage, index);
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
      } else if (index % 2) {
        // The detailed roof has a separate cap at 1.
        lot.course(glaze, .68, lot.simple ? 1 : .997, 1, 1, 0, 0, "hip");
      } else lot.course(glaze, .68, 1, 1, 1, 0, 0, "spire");
      break;
  }
  if (!lot.simple) streetDetails(lot, stage, index, glaze, wall);
}

const wood = "#ae5533";

// Add real occupied storeys below the upper floors. A stretched roof, clock
// dial or window moulding would change the proportions of the national style.
export function onPodium(lot: Lot, rise: number) {
  const { m, p, x, z, width, height, depth, simple } = lot;
  const base = new Lot(m, p, x, z, width, depth, rise, simple);
  const floors = Math.max(1, Math.round(rise / .127));
  if (p.country === "determia") {
    colonnade(base, floors);
    return new Lot(m, p, x, z, width, depth, height - rise, simple, rise);
  }
  const span = p.country === "rina" ? .857 : .925;
  const arched = p.country === "ida";
  const capBase = simple ? 1 : 1 - .127 / floors;
  base.course(p.stone, 0, capBase, span);
  if (!simple) base.course(porcelain, capBase, 1, span + .042);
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

export function cityBlocks(m: Miniature, p: Glazes, stage: number, seed: number, simple: boolean) {
  // Keep the coloured bank and arcades at the centre. The surrounding
  // offices share limestone, muted window glass and a dark cornice.
  const street = { ...p, stone: "#f8eacf", glass: "#49657e", dark: "#37435c" };
  const towers = stage === 6;
  for (const { kind, x, z, width, depth, height, style } of cityPlan(seed, stage)) {
    const lot = new Lot(m, kind === "office" ? street : p, x, z, width, depth, height, simple);
    if (kind === "house") {
      streetHouse(lot, stage, style);
    } else if (kind === "office") {
      streetHouse(onPodium(lot, height * (towers ? .36 : .47)), stage, style);
    } else if (kind === "bank") {
      const bank = onPodium(lot, towers ? .31 : .224);
      if (p.country === "imperia") {
        bank.facade(p.stone, 0, .62, .898, .921, 3, 2);
        cupola(bank, .62, 1, towers ? p.roof : p.accent);
      } else streetHouse(bank, stage, style);
    } else {
      streetHouse(onPodium(lot, towers ? .296 : .223), stage, style);
    }
  }
  if (stage < 5 && !simple) courtFurniture(m, p, stage);
}
