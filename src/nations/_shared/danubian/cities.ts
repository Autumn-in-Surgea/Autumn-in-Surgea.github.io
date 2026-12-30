import { cityRoofHeight, cityStage } from "../../../scene/buildingVisualTier";
import { Miniature } from "../../../scene/miniature";
import type { NationId } from "../../types";
import { imperialLandmarks } from "../../imperia/landmark";
import { depot, gatehouse } from "../../determia/blocks";
import { civicLandmark } from "../../determia/landmark";
import { guildhall } from "../../nosta/landmark";
import { arcades } from "../../ida/landmark";
import { tideTower } from "../../rina/landmark";
import { onPodium } from "./cityBlocks";
import { cityBlocks, lotForPlot } from "./districts";
import { cityPlan, type District } from "./cityPlan";
import { skylineLandmark, skylineVariant, type SkylineStyle } from "./skylineLandmark";
import { earlyLandmark } from "./earlyLandmarks";
import { civicLandmarkVariant } from "./civicLandmarks";
import { bundLandmark } from "./bundLandmarks";
import { Lot, gilt, glazes, porcelain, type Glazes } from "./cityMasonry";

const landmarks: Record<NationId, (lot: Lot, level: number) => void> = {
  imperia: (lot, level) => imperialLandmarks[level - 1](lot),
  determia: civicLandmark, nosta: guildhall, ida: arcades, rina: tideTower,
};

function landmark(lot: Lot, stage: number, style: SkylineStyle) {
  if (stage >= 7) return skylineLandmark(lot, stage, style);
  if (style === 0) return landmarks[lot.p.country](lot, stage);
  if (stage <= 2) return earlyLandmark(lot, stage, style);
  if (stage <= 4) return civicLandmarkVariant(lot, stage, style);
  return bundLandmark(lot, stage, style);
}

function village(lot: Lot) {
  const { country, roof, stone, trim, dark } = lot.p;
  if (country === "determia") return depot(lot);
  lot.facade(stone, 0, .526, .826, .858, 1, 3);
  lot.course(dark, 0, .093, .873, .871);
  lot.course(trim, .43, .537, .912, .883);
  lot.window(dark, false, .462, 0, .253, .079, .433);
  if (!lot.simple) {
    for (const x of [-.391, -.133, .133, .391]) {
      lot.course(dark, .071, .483, .041, .072, x, .451);
      lot.course(roof, .394, .453, .077, .108, x, .46);
    }
    for (const z of [-.392, -.132, .132, .392])
      lot.course(dark, .071, .478, .045, .055, -.423, z);
    lot.relief(roof, false, .47, 0, .316, .38, .456, .103);
    lot.steps(false, .441, 0, .325, .109, .126, 2);
    lot.course(dark, .486, .541, .97, .968);
  }
  if (country === "ida") {
    lot.course(stone, .53, .596, 1, 1);
    lot.dome(roof, .596, .404, .94);
  } else if (country === "rina") {
    lot.course(roof, .523, .81, 1, 1, 0, 0, "hip");
    lot.course(stone, .81, .91, .34, .36);
    lot.course(roof, .91, 1, .49, .48, 0, 0, "hip");
  } else {
    lot.gable(roof, .521, 1, 1, 1, trim);
    lot.window(stone, false, .501, 0, .16, .58, .784);
    const x = country === "nosta" ? .271 : -.251;
    lot.course(dark, .583, .964, .14, .169, x, -.16);
    lot.course(trim, .917, .976, .177, .211, x, -.16);
    if (!lot.simple) {
      for (const z of [-.385, -.128, .128, .385])
        lot.line(roof, [-.494, .531, z], [0, .985, z], .034);
      lot.course(dark, .967, .986, .114, .14, x, -.16);
      lot.relief(dark, false, .485, 0, .821, .526, .578, .044);
    }
    if (country === "nosta") {
      for (const s of [-1, 1])
        lot.line(porcelain, [s * .48, .534, .489], [0, .97, .489], .035);
      lot.course(porcelain, .96, 1, .108, .99);
    }
  }
}

// The flag is folded in two planes across the viewing diagonal. Its light
// device stays legible on both faces of the fold, clear of a garrison.
function standard(m: Miniature, p: Glazes, stage: number, height: number, simple: boolean) {
  // Stand in the rear lane, then at the crossroads between the tower blocks.
  const highRise = stage > 4;
  const x = highRise ? -.303 : -.293;
  const z = highRise ? -.302 : -.434;
  const shaft = highRise ? .016 : .024;
  const top = height + (highRise ? .015 : .086);
  m.part("octagon", gilt, x, top / 2, z, shaft, top, shaft);
  m.part("gem", gilt, x, top + .018, z, .058, .089, .058);
  const flag = (u: number, v: number): [number, number, number] => {
    const fold = Math.sin(u * 1.72 * Math.PI);
    return [x - u * (highRise ? .157 : .19) + fold * .018, top - .011 - v * .16 - .015 * fold,
      z - u * (highRise ? .157 : .09) - fold * .018];
  };
  const band = (color: string, low: number, high: number) => {
    const count = simple ? 2 : 7;
    for (let i = 0; i < count; i++)
      m.face(color, [flag(i / count, low), flag((i + 1) / count, low), flag((i + 1) / count, high), flag(i / count, high)]);
  };
  band(p.roof, 0, .8);
  band(porcelain, .8, .921);
  band(gilt, .921, 1);
  if (!simple) {
    for (const y of [top - .024, top - .154, top - .18]) m.part("octagon", p.dark, x, y, z, .035, .014, .035);
    m.beam(gilt, flag(.055, .008), flag(.055, .915), .012);
  }
  const mark = { imperia: "gem", determia: "box", nosta: "spire4", ida: "crown", rina: "octagon" } as const;
  m.part(mark[p.country], p.country === "nosta" ? p.dark : gilt,
    ...flag(.34, .41), .06, .078, .06);
}

// The corner towers reach .0655 inwards and the gate ornaments project .067.
const wallEdge = .568;
const walledScale = .499 / (wallEdge + .067);

function fortifications(m: Miniature, p: Glazes, simple: boolean) {
  const stone = p.country === "determia" ? p.trim : "#afb2bc";
  const edge = wallEdge;
  const wallHeight = .14 - .025 / 2;
  for (const s of [-1, 1]) {
    m.box(stone, s * edge, wallHeight / 2, 0, .045, wallHeight, edge * 2);
    m.box(p.dark, s * edge, .14, 0, .050, .025, edge * 2);
    m.box(stone, 0, wallHeight / 2, s * edge, edge * 2, wallHeight, .046);
    m.box(p.dark, 0, .14, s * edge, edge * 2, .025, .050);
    if (p.country === "determia") continue;
    for (const t of [-1, 1]) {
      const x = s * edge, z = t * edge;
      m.part("octagon", porcelain, x, .096, z, .114, .192, .114);
      m.part("octagon", p.dark, x, .17, z, .119, .024, .119);
      m.part("hip", p.roof, x, .225, z, .126, .074, .126);
      if (simple) continue;
      // A corbelled upper gallery leaves a dark reveal between the crown
      // and the arrow loops. Facets follow the octagonal faces of the tower.
      m.part("octagon", stone, x, .021, z, .128, .042, .128);
      m.part("octagon", p.stone, x, .139, z, .13, .022, .13);
      m.part("gem", gilt, x, .269, z, .036, .043, .036);
      for (const i of [0, 1, 2, 3]) {
        const a = (i + .5) * Math.PI / 4;
        m.box(p.dark, x - .053 * Math.sin(a), .091, z + .053 * Math.cos(a),
          .012, .048, .009, 0, -a);
      }
    }
  }
  if (p.country === "determia") return gatehouse(new Lot(m, p, 0, 0, 1, 1, 1, simple), edge);
  m.box(porcelain, 0, .091, edge, .229, .182, .071);
  m.box(p.dark, 0, .067, edge + .037, .118, .134, .006);
  m.part("hip", p.roof, 0, .209, edge, .272, .066, .109);
  if (simple) return;
  const wall = new Lot(m, p, 0, 0, 1, 1, 1);
  for (const side of [false, true]) {
    wall.relief(p.stone, side, edge + .021, 0, .957, .017, .046, .014);
    for (const sign of [-1, 1]) {
      wall.relief(porcelain, side, edge + .023, sign * .281, .047, .038, .157, .016);
      for (const x of [.156, .216, .276, .336, .396, .456]) {
        wall.relief(p.stone, side, edge - .015, sign * x, .044, .15, .18, .045);
        wall.relief(stone, side, edge - .018, sign * x, .049, .178, .186, .051);
      }
      for (const x of [.14, .241, .335, .439])
        wall.relief(p.dark, side, edge + .022, sign * x, .012, .079, .113, .004);
    }
  }
  wall.arcade(false, edge + .048, .158, 1, 0, .158, .029);
  for (const x of [-.037, 0, .037])
    wall.relief(p.trim, false, edge + .04, x, .012, 0, .106, .007);
  wall.relief(gilt, false, edge + .044, 0, .101, .145, .17, .014);
  for (const s of [-1, 1]) {
    wall.course(stone, .17, .22, .032, .032, .109 * s, edge);
    wall.course(gilt, .189, .235, .017, .017, .109 * s, edge);
    wall.course(p.roof, .23, .266, .042, .042, .109 * s, edge, "spire4");
    for (const dy of [.02, .118])
      wall.relief(p.stone, true, edge + .022, s * .276, .109, dy, dy + .021, .019);
  }
}

const widths = [.64, .774, .83, .891, .946, .978, .978, .978, .978];

function cityScale(stage: number, walls: boolean) {
  return stage && walls ? Math.min(walledScale, widths[stage]) : widths[stage];
}

// The roof can be behind or to either side of the geographical tile centre.
// Use the same footprint, including the clearance inside the rampart.
export function cityLotOffset(layoutSeed: number, level: number, walls: boolean) {
  const stage = cityStage(level);
  const { x, z } = cityPlan(layoutSeed, stage).landmark;
  const scale = cityScale(stage, walls);
  return { x: x * scale, z: z * scale };
}

const thatch = { stone: "#ffdc9c", roof: "#b95c38", trim: "#db914c", dark: "#674044", glass: "#63393a" };

type Companions = (model: Miniature, stage: number, enamel: string) => void;

export function citySculpture(country: NationId, color: string, level: number, capital: boolean,
  walls: boolean, layoutSeed: number, simple: boolean,
  options?: { district?: District; skyline?: SkylineStyle; companions?: Companions }) {
  const stage = cityStage(level);
  const m = new Miniature();
  const p = stage ? glazes(country, color) : { country, ...thatch, accent: porcelain };
  const h = cityRoofHeight(stage);
  const plan = cityPlan(layoutSeed, stage, options?.district);
  const lot = lotForPlot(m, p, plan.landmark, simple);
  if (stage) {
    const main = stage === 5 || stage === 6 ? onPodium(lot, h * .21) : lot;
    landmark(main, stage, options?.skyline ?? skylineVariant(layoutSeed, stage));
  } else village(lot);
  if (options?.companions) options.companions(m, stage, color);
  // A preserved building keeps the design the site had at that earlier level.
  else cityBlocks(lot, plan, stage, (old, past) => landmark(old, past, skylineVariant(layoutSeed, past)));
  if (stage && walls) fortifications(m, p, simple);
  if (stage && capital) standard(m, p, stage, h, simple);
  // Leave a strip outside the lots for the rampart, keeping each roof and
  // watchtower distinct without encroaching on the neighbouring square.
  const w = cityScale(stage, walls);
  return m.finish().scale(w, 1, w);
}

export function nationalCity(country: NationId) {
  return (color: string, level: number, capital: boolean, walls: boolean, layoutSeed = 0, simple = false) =>
    citySculpture(country, color, level, capital, walls, layoutSeed, simple);
}

export function danubianCity(color: string, level: number, capital: boolean, walls: boolean,
  layout?: { companions: Companions; seed?: number }) {
  return citySculpture("imperia", color, level, capital, walls, layout?.seed ?? 0, false, layout);
}
