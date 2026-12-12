import { porcelain, type Lot } from "../_shared/danubian/cityMasonry";
import { lantern, skylight } from "../_shared/danubian/cityRoofs";

// A measuring scale runs between the buttresses. Its counterweights are
// raised independently; the stroke catches the light on the deeper notch.
function gauge(lot: Lot, y: number, h: number, span: number, d: number, count: number) {
  const { stone, dark, accent } = lot.p;
  lot.relief(dark, true, d, 0, span, y, y + h, .015);
  if (lot.simple) return;
  for (let i = 0; i < count; i++) {
    const u = span * ((i + .5) / count - .5);
    const mark = (i % 3) * h * .22;
    lot.relief(stone, true, d + .014, u, .018, y + h * .125, y + h * .861, .019);
    lot.relief(accent, true, d + .034, u, span / count * .68, y + mark + h * .149, y + mark + h * .413, .02);
  }
}

function entry(lot: Lot, offset: number, top: number) {
  const { glass, roof, accent, stone, dark } = lot.p;
  lot.steps(false, offset, 0, .375, .084, .09);
  lot.relief(dark, false, offset, 0, .239, .077, top, .021);
  if (lot.simple) return;
  const h = top - .08;
  for (const s of [-1, 1]) {
    lot.relief(glass, false, offset + .021, s * .051, .088, .084, top - h * .235, .011);
    lot.relief(stone, false, offset, s * .138, .043, .079, top, .045);
    lot.relief(accent, false, offset + .034, s * .012, .011, .087, top - h * .24, .006);
  }
  lot.relief(roof, false, offset, 0, .38, top - h * .17, top - h * .08, .092);
  lot.relief(accent, false, offset + .012, 0, .151, top - h * .074, top, .031);
}

// A calibration hall and its twin signal pylons predate the computation core.
function signalHall(lot: Lot, stage: number) {
  const { roof, stone, glass, dark, accent } = lot.p;
  lot.course(dark, 0, .09, .96, .95);
  lot.course(stone, .09, .51, .92, .91);
  lot.course(glass, .18, .375, .94, .94);
  lot.course(roof, .485, .663, 1, 1, 0, 0, "hip");
  lot.course(dark, .641, .713, .61, .597);
  if (!lot.simple) {
    for (const side of [true, false]) {
      for (const s of [-1, 1]) {
        for (const u of [.184, .313, .438]) {
          lot.relief(stone, side, .452, u * s, .037, .068, .471, .046);
          lot.relief(roof, side, .451, u * s, .056, .066, .127, .061);
        }
        for (const u of [.249, .379])
          lot.window(accent, side, .47, s * u, .088, .222, .259);
      }
      lot.relief(roof, side, .452, 0, .996, .427, .466, .047);
      lot.relief(stone, side, .438, 0, 1.02, .464, .496, .069);
      for (const u of [-.355, -.238, -.117, 0, .117, .238, .355])
        lot.line(roof, lot.wall(side, u, .497, .498), lot.wall(side, u * .43, .657, .197), .021);
    }
    gauge(lot, .137, .262, .318, .473, 4);
  }
  entry(lot, .47, .418);
  if (stage === 1) {
    lot.course(stone, .705, .885, .49, .487);
    lot.course(roof, .867, .921, .572, .556);
    lot.course(accent, .749, .846, .501, .504);
    if (lot.simple) lot.course(glass, .921, 1, .421, .372);
    else {
      for (const s of [-1, 1]) {
        for (const side of [true, false]) {
          lot.relief(roof, side, .245, s * .19, .061, .702, .882, .029);
          lot.relief(stone, side, .247, s * .061, .023, .703, .87, .023);
        }
      }
      skylight(lot.wing(0, 0, .396, .409), .927, .073);
    }
  } else {
    for (const s of [-1, 1]) {
      const x = s * .322;
      lot.course(stone, .108, .922, .173, .652, x);
      lot.course(roof, .874, 1, .235, .712, x);
      lot.course(dark, .548, .849, .121, .677, x);
      lot.course(accent, .587, .803, .067, .698, x);
      if (lot.simple) continue;
      for (const y of [.57, .689, .823]) lot.relief(glass, false, .34, x, .168, y, y + .029, .04);
      lot.course(glass, .974, 1.008, .118, .587, x);
      for (const z of [-.174, 0, .174]) lot.course(accent, .994, 1.014, .106, .121, x, z);
      if (s < 0) gauge(lot, .586, .243, .516, .41, 6);
    }
    lot.course(glass, .67, .79, .47, .47);
    lot.course(accent, .78, .884, .34, .34);
  }
}

// Cobalt curtain walls, fluted piers and the suspended computation core.
export function observatory(lot: Lot, stage: number) {
  if (stage <= 2) return signalHall(lot, stage);
  const { roof, stone, glass, dark, accent } = lot.p;
  const base = [.29, .34, .42, .46][stage - 3];
  lot.course(dark, 0, .07, .96, .93);
  lot.course(roof, .07, base, .9, .86);
  lot.course(stone, base - .044, base, 1, .96);
  lot.course(glass, base, .70, .61, .65);
  entry(lot, .43, base - .043);
  for (const side of [true, false]) {
    const depth = side ? .305 : .325;
    lot.window(accent, side, depth, 0, .089, base + .033, .655);
    if (!lot.simple) {
      for (const s of [-1, 1]) {
        lot.relief(stone, side, depth, .076 * s, .023, base, .695, .043);
        lot.relief(roof, side, depth, .178 * s, .068, base, .699, .079);
      }
      for (let i = 0; i < stage; i++) {
        const y = base + (.691 - base) * (i + .3) / stage;
        lot.relief(dark, side, depth + .006, 0, .339, y, y + .012, .013);
        lot.relief(stone, side, depth + .017, 0, .111, y + .012, y + .02, .01);
      }
    }
  }
  for (const s of [-1, 1]) {
    const top = s < 0 ? .60 : .80;
    lot.course(stone, .03, top, .182, .65, s * .36);
    lot.course(porcelain, .09, top - .067, .115, .118, s * .36, .35);
    lot.course(roof, top - .021, top + .067, .22, .59, s * .36);
    lot.course(roof, .08, top - .11, .12, .53, s * .444);
    lot.course(stone, base, top + .115, .091, .61, s * .225);
    if (stage >= 4) lot.course(dark, base, top - .03, .142, .24, s * .274, -.33);
    if (stage >= 5) lot.course(roof, top - .13, top + .15, .13, .15, s * .37, -.25);
    if (lot.simple) continue;
    lot.relief(glass, false, .41, s * .36, .065, .125, top - .129, .018);
    lot.relief(accent, false, .429, s * .36, .027, .163, top - .156, .009);
    for (const y of [.15, .297, .421]) lot.relief(roof, false, .418, s * .36, .097, y, y + .019, .023);
    lot.course(dark, top + .052, top + .077, .142, .483, s * .36);
    for (const z of [-.148, 0, .148])
      lot.course(accent, top + .073, top + .085, .091, .098, s * .36, z);
    lot.relief(roof, false, .333, s * .256, .064, base + .014, top + .054, .047);
    lot.relief(dark, false, .366, s * .252, .056, top + .052, top + .094, .016);
    lot.line(stone, [s * .228, top + .085, .274], [s * .227, top + .009, .428], .059);
  }
  gauge(lot, .129, .303, .461, .505, 6);
  lot.course(dark, .68, .734, .65, .66);
  lot.course(accent, .724, .753, .58, .57);
  lot.course(roof, .749, .829, .49, .47, 0, 0, "hip");
  if (stage === 4) {
    lantern(lot, .801, .925, .435, stone, glass);
    lot.course(dark, .908, .938, .511, .511, 0, 0, "octagon");
    lot.course(accent, .926, 1, .54, .54, 0, 0, "octagon");
    if (!lot.simple) {
      lot.course(glass, .978, 1.013, .359, .359, 0, 0, "octagon");
      lot.course(accent, 1.01, 1.021, .273, .273, 0, 0, "octagon");
    }
  } else if (stage === 6) {
    lot.course(stone, .75, .94, .35, .35);
    lot.course(roof, .855, .982, .41, .41, 0, 0, "hip");
    lot.course(accent, .95, 1, .15);
    if (!lot.simple) {
      lot.course(dark, .804, .861, .36);
      for (const s of [-1, 1]) {
        lot.line(stone, [s * .196, .861, .196], [s * .079, .982, .079], .032);
        lot.line(stone, [s * .196, .861, -.196], [s * .079, .982, -.079], .032);
        lot.course(accent, .819, .844, .102, .391, s * .079);
      }
    }
  } else {
    lot.course(accent, .794, 1, .27, .27, 0, 0, "gem");
    if (!lot.simple) {
      lot.course(glass, .889, .908, .275, .275, 0, 0, "octagon");
      for (const s of [-1, 1]) {
        lot.line(porcelain, [s * .161, .822, 0], [s * .198, .898, 0], .029);
        lot.line(porcelain, [s * .198, .898, 0], [s * .113, .952, 0], .029);
      }
    }
  }
}
