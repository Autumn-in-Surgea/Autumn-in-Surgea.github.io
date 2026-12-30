import type { Miniature } from "../../../scene/miniature";
import { onPodium, plaza, streetHouse } from "./cityBlocks";
import { gilt, Lot, porcelain, type Glazes } from "./cityMasonry";
import type { CityPlan, Plot } from "./cityPlan";
import { ribbedDome, skylight } from "./cityRoofs";
import { courtFurniture } from "./streets";

export function lotForPlot(m: Miniature, finish: Glazes, plot: Plot, simple: boolean) {
  return new Lot(m, finish, plot.x, plot.z, plot.width, plot.depth, plot.height, simple);
}

function linden(t: Lot) {
  if (t.simple) {
    t.course("#477b4b", 0, .51, .38);
    t.course("#75a653", .28, 1, .9, .9, 0, 0, "hip");
    return;
  }
  t.course("#815542", 0, .65, .139);
  t.course("#285b42", .31, .74, .84, .84, 0, 0, "octagon");
  t.course("#75a653", .57, 1, .9, .9, 0, 0, "crown");
}

function arcade(court: Lot) {
  for (const side of [true, false]) {
    if (!court.simple) court.arcade(side, .531, .85, 5, .012, .134, .096);
    court.relief(porcelain, side, .443, 0, .975, .136, .152, .111);
    court.steps(side, .523, 0, .286, .033, .089);
  }
}

function exchange(partner: Lot, tower: Lot) {
  const { m, p } = partner;
  const { stone, dark, roof, glass, country } = p;
  partner.facade(stone, 0, .576, .954, .955, 4, 3, true);
  partner.course(dark, .573, .612, 1);
  partner.facade(stone, .61, .851, .721, .744, 2, 2);
  partner.course(roof, .833, .887, .812);
  if (country === "ida" || country === "nosta")
    partner.dome(roof, .887, .112, .71, 0, 0, country === "nosta");
  else {
    partner.course(porcelain, .887, .931, .665);
    partner.course(roof, .925, 1, .559, .56, 0, 0, "hip");
  }

  // Join the centres of the two lots. The ends of the gallery tuck into
  // the two towers even when the gap widens or the street is reversed.
  const dx = partner.x - tower.x, dz = partner.z - tower.z;
  const yaw = -Math.atan2(dz, dx), span = Math.hypot(dx, dz) * .82;
  const x = tower.x + dx / 2, z = tower.z + dz / 2;
  const y = tower.height * .347;
  m.box(glass, x, y, z, span, .106, .095, 0, yaw);
  for (const sign of [-1, 1])
    m.box(sign > 0 ? gilt : porcelain, x, y + sign * .061, z, span, .019, .12, 0, yaw);
  if (!partner.simple) for (let i = -3; i <= 3; i++)
    m.box(stone, x + dx * i * .102, y, z + dz * i * .102, .012, .117, .115, 0, yaw);
}

function conservatory(lot: Lot) {
  const { p } = lot;
  const pane = p.country === "rina" ? "#539fc5" : "#2bada8";
  lot.course(p.stone, 0, .06, .995, .995, 0, 0, "octagon");
  lot.course(p.glass, .06, .418, .845, .845, 0, 0, "octagon");
  for (let i = 0; i < 8; ++i) {
    const a = Math.PI * i / 4;
    lot.course(porcelain, .06, .442, .087, .087, .419 * Math.sin(a), .419 * Math.cos(a));
  }
  lot.course(p.roof, .408, .466, .971, .971, 0, 0, "octagon");
  lot.course(gilt, .462, .498, .956, .956, 0, 0, "octagon");
  ribbedDome(lot, pane, .498, .406, .934, false, "#c0ecd5");
  lot.course(porcelain, .862, .914, .219, .219, 0, 0, "octagon");
  lot.course(p.roof, .916, 1, .277, .277, 0, 0, "spire");
  if (!lot.simple) for (const side of [true, false]) {
    lot.steps(side, .42, 0, .392, .087, .086);
    lot.relief(porcelain, side, .41, 0, .429, .32, .37, .115);
  }
}

function garden(lot: Lot) {
  const along = lot.depth > lot.width;
  lot.course("#dab78a", 0, .069, 1);
  lot.course("#83b955", .069, .102, .93);
  lot.course("#eee4ba", .102, .13, along ? .289 : .995, along ? .995 : .289);
  for (const side of [-1, 1]) {
    lot.course("#37855e", .102, .32, along ? .22 : .8, along ? .8 : .22,
      along ? side * .33 : 0, along ? 0 : side * .33);
    for (const t of [-.303, 0, .303]) {
      if (side < 0 && t > 0) continue;
      const size = side > 0 && t < 0 ? .133 : .093;
      const [x, , z] = lot.at(along ? .32 * side : t, 0, along ? t : .32 * side);
      linden(new Lot(lot.m, lot.p, x, z, size, size, size * 1.66, lot.simple));
    }
  }
}

// Two vaulted train sheds. Along the long axis the ribs frame open ends,
// with a gap between the rails and a low clock pavilion at the entrance.
function station(lot: Lot) {
  const { p } = lot;
  const along = lot.depth > lot.width;
  const track = (across: number, vertical: number, distance: number): [number, number, number] =>
    along ? [across, vertical, distance] : [-distance, vertical, across];
  lot.course(p.stone, 0, .058, 1);
  for (const s of [-1, 1]) {
    const u = s * .249;
    const roof = (i: number, end: number) => {
      const a = Math.PI * i / 6;
      return track(u - .229 * Math.cos(a), .55 + .283 * Math.sin(a), end);
    };
    for (let i = 0; i < 6; ++i) {
      lot.face(i < 3 ? "#448aa4" : "#285576", roof(i, .39), roof(i + 1, .39), roof(i + 1, -.466), roof(i, -.466));
      if (!lot.simple) for (const end of [-.463, -.146, .128, .394])
        lot.line(porcelain, roof(i, end), roof(i + 1, end), .031);
    }
    if (lot.simple) {
      lot.face(p.glass, track(u - .228, .064, .39), track(u + .228, .064, .39), track(u + .228, .54, .39),
        track(u, .847, .39), track(u - .228, .54, .39));
      for (const j of [-1, 1]) lot.face(p.stone, track(u + j * .223, .055, -.46), track(u + j * .223, .055, .39),
        track(u + j * .223, .56, .39), track(u + j * .223, .56, -.46));
      continue;
    }
    for (const d of [-.09, .09]) {
      lot.line(p.dark, track(u + d, .078, -.48), track(u + d, .078, .494), .024);
    }
    for (const j of [-1, 1]) {
      const far = track(u + .214 * j, .55, -.457), near = track(u + .214 * j, .55, .382);
      lot.line(p.roof, far, near, .049);
      for (const d of [-.451, -.052, .379]) {
        lot.line(porcelain, track(u + .214 * j, .061, d), track(u + .214 * j, .553, d), .049);
      }
    }
  }
  const gate = along ? lot.wing(0, .36, .323, .156) : lot.wing(-.36, 0, .156, .323);
  gate.course(p.stone, .056, .881, .922);
  gate.course(gilt, .86, .923, 1);
  gate.course(p.roof, .918, 1, 1, 1, 0, 0, "hip");
  gate.window(p.glass, !along, .461, 0, .57, .057, .42, true);
  gate.relief(p.roof, !along, .46, 0, .99, .427, .49, .31);
  if (!lot.simple) gate.clock(.71, .469, .672);
}

// Draw in the outsides of the peripheral lots, keeping the streets around
// the main building open. Preserve the order of even the narrowest plots.
function insideRampart(plot: Plot, limit: number): Plot {
  const inner = .3, scale = (limit - inner) / (.5 - inner);
  const fit = (v: number) => Math.abs(v) <= inner ? v : Math.sign(v) * (inner + (Math.abs(v) - inner) * scale);
  const left = fit(plot.x - plot.width / 2), right = fit(plot.x + plot.width / 2);
  const back = fit(plot.z - plot.depth / 2), front = fit(plot.z + plot.depth / 2);
  return { ...plot, x: (left + right) / 2, z: (back + front) / 2, width: right - left, depth: front - back };
}

export function cityBlocks(main: Lot, plan: CityPlan, stage: number, heritage: (lot: Lot, level: number) => void,
  limit = .5) {
  const { m, p, simple } = main;
  if (plan.district === "square") arcade(main);
  for (const plot of plan.plots) {
    const lot = lotForPlot(m, p, limit < .5 ? insideRampart(plot, limit) : plot, simple);
    switch (plot.kind) {
      case "house": {
        if (!plan.district) streetHouse(lot, stage, plot.style);
        else {
          const level = lot.height < .305 ? 2 : lot.height < .48 ? 3 : lot.height < .69 ? 4 : 6;
          streetHouse(lot.height > .55 ? onPodium(lot, lot.height * .28) : lot, level, plot.style);
        }
        break;
      }
      case "heritage": heritage(lot, plot.style); break;
      case "exchange": exchange(lot, main); break;
      case "hall":
        lot.facade(p.stone, 0, .724, .981, .952, 2, 3, true);
        lot.course(p.roof, .697, .756, 1);
        skylight(lot, .76, .227);
        break;
      case "tree": linden(lot); break;
      case "plaza": plaza(m, p, simple, lot.x, lot.z, lot.width); break;
      case "garden": garden(lot); break;
      case "conservatory": conservatory(lot); break;
      case "station": station(lot); break;
    }
  }
  if (!plan.district && !simple && limit >= .5) courtFurniture(m, p, stage);
}
