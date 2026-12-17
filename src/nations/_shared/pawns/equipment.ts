import type { UnitType } from "../../../game/types";
import { SOLE_Y, enamel, gilt, glint, ink, iron, pearl, sides, silver, wood, type Figure, type Point } from "./sculpt";
import type { UnitFacing } from "../../../scene/unitFacing";
import type { Hands } from "./body";

// Reuse the ends of the same graphic strokes for the two animation cues.
const marksman: Record<UnitFacing, Point> = { left: [.128,.496,-.467], right: [-.116,.475,-.454] };
export const carriage: Point = [0,.523,-.463];
function grounded([x,y,z]: Point): Point { return [x,y-SOLE_Y,z]; }
export const landMuzzles: Partial<Record<UnitType, Record<UnitFacing, Point>>> = {
  archer: { left: grounded(marksman.left), right: grounded(marksman.right) },
  catapult: { left: grounded(carriage), right: grounded(carriage) },
};

export type Foot = "warrior" | "swordsman" | "archer" | "defender" | "mindBender" | "cloak" | "dagger";

const atSide: Point = [-.184,.26,-.088];

function casework(f: Figure) {
  f.block(ink,0,.317,-.204,.144,.108,.051);
  f.block(enamel,0,.273,-.217,.366,.204,.137);
  f.block(pearl,0,.273,-.227,.377,.171,.146);
  f.block("#058c87",0,.273,-.307,.133,.042,.021);
  f.block("#058c87",0,.273,-.309,.043,.135,.022);
  for (const s of sides) {
    f.block(gilt,s*.128,.313,-.298,.033,.085,.016);
    f.block(f.colors.shade,s*.128,.302,-.306,.021,.024,.014);
    f.block(gilt,s*.129,.207,-.299,.033,.023,.014);
    f.block(ink,s*.192,.271,-.23,.016,.099,.037);
  }
}

function optics(f: Figure) {
  f.block(gilt,0,.342,-.203,.226,.048,.051);
  for (const s of sides) {
    f.rod(f.colors.shade,[s*.086,.321,-.126],[s*.086,.365,-.272],.077);
    f.rod(iron,[s*.086,.346,-.209],[s*.086,.379,-.314],.129);
    f.rod(gilt,[s*.086,.377,-.308],[s*.086,.383,-.325],.134);
    f.rod("#073d69",[s*.086,.383,-.325],[s*.086,.385,-.33],.106);
    f.rod(f.nation === "determia" ? "#526979" : "#2ec5df",[s*.086,.381,-.33],[s*.086,.384,-.335],.081);
    f.bead(pearl,s*.086+.014,.397,-.339,.032);
  }
}

// A pawn faces -Z. Its own right glove is always at +X. Swing the prop
// out along the visible diagonal when the pawn turns, keeping the grip fixed.
const leather = "#783e29", brass = "#db9243";

function lineInfantry(f: Figure): Hands {
  const right: Point = [.236,.323,-.071];
  const end: Point = [.428,.759,f.facing === "left" ? -.14 : .043];
  f.along(right,end,h => {
    f.loft(wood,[[-.161,.04,.057],[-.124,.039,.056],[-.012,.031,.029],
      [.065,.038,.042],[h*.69,.031,.029]],"cut");
    f.drum(ink,0,-.154,0,.083,.019,.119);
    f.drum(iron,0,.64*h,0,.052,.72*h);
    f.drum(silver,0,.19*h,0,.073,.088,.078);
    for (const y of [.34,.69,.956]) f.drum(brass,0,y*h,0,y > .9 ? .063 : .08,.022);
  });
  return [atSide,right];
}

function assault(f: Figure): Hands {
  const right: Point = [.26,.313,-.115];
  const end: Point = [.456,.647,f.facing === "left" ? -.222 : .108];
  f.along(right,end,h => {
    // A short, blunt silhouette and a dark, banded finish contrast with
    // the slender polished wood of the line infantry.
    f.loft("#904126",[[-.168,.043,.065],[-.127,.042,.067],[-.01,.033,.042],[.12,.038,.052]],"cut");
    f.drum(ink,0,-.159,0,.092,.019,.134);
    f.drum(iron,0,h*.39,0,.099,h*.53,.113);
    f.drum(ink,0,h*.82,0,.077,h*.36);
    for (let i=0;i<4;i++) f.drum("#879db0",0,h*(.67+.081*i),0,.083,.011);
    f.drum(ink,0,h*.98,0,.092,.027);
    f.rod(ink,[0,h*.43,0],[0,h*.43,-.105],.13,12);
    f.rod(iron,[0,h*.43,-.102],[0,h*.43,-.121],.113,12);
    f.bead(brass,0,h*.43,-.125,.036,.036,.017);
  });
  f.block(leather,0,.309,.166,.318,.225,.129);
  f.rod("#9b9578",[-.211,.399,.23],[.211,.399,.23],.12,12);
  for (const s of sides) f.rod(ink,[s*.113,.399,.23],[s*.148,.399,.23],.129,12);
  return [[-.193,.292,-.149],right];
}

function engineer(f: Figure): Hands {
  const left = f.facing === "left";
  const grip: Point = [.245,.317,-.067];
  const tip: Point = [.412,.815,left ? -.173 : .132];
  f.along(grip,tip,h => {
    f.rod(wood,[0,-.143,0],[0,h-.163,0],.052);
    for (const s of sides) f.rod(brass,[0,-.07,0],[s*.042,-.155,0],.024);
    f.rod(ink,[-.052,-.155,0],[.052,-.155,0],.04);
    f.at([0,h-.224,0], () => {
      f.loft("#8297ac",[[0,.03,.021],[.043,.103,.026],[.167,.101,.026],[.222,.021,.022]],"cut");
      f.loft(silver,[[.127,.105,.029],[.182,.084,.029],[.23,.017,.024]],"cut");
      f.block(brass,0,.071,-.027,.031,.163,.02);
      for (const s of sides) f.block("#728098",s*.053,.098,-.026,.018,.087,.013);
    },[0,left ? .76 : -.76,0]);
  });
  // A broad riveted work panel with a single bright chevron. Keep the
  // emblem on the exposed edge, including when the left arm is farther away.
  const hand: Point = left ? [-.205,.285,-.061] : [-.229,.291,-.154];
  f.at([hand[0]-.041,.282,hand[2]-.03],() => {
    f.loft(leather,[[-.15,.057,.027],[-.111,.142,.038],[.126,.142,.038],[.154,.108,.031]],"cut");
    f.loft(brass,[[-.141,.057,.017,0,-.026],[-.103,.137,.02,0,-.026],[.121,.137,.02,0,-.026],[.15,.108,.017,0,-.026]],"cut");
    f.loft(enamel,[[-.12,.047,.015,0,-.042],[-.089,.117,.018,0,-.042],[.11,.117,.018,0,-.042],[.128,.092,.015,0,-.042]],"cut");
    const factory = f.nation === "determia";
    for (const s of sides) {
      const corner: Point = [s*.088,.044,-.065];
      f.rod(pearl,[0,.092,-.065],corner,factory ? .018 : .04,5);
      if (factory) {
        f.rod(pearl,[0,0,-.065],corner,.018);
        f.rod(pearl,corner,[s*.088,-.038,-.065],.018);
        f.rod(pearl,[s*.088,-.038,-.065],[0,-.081,-.065],.018);
      } else f.rod(gilt,[0,.006,-.065],[s*.088,-.042,-.065],.038,5);
      for (const y of [-.075,.099]) f.bead(glint,s*.095,y,-.059,.022);
    }
    if (factory) f.rod(pearl,[0,0,-.065],[0,-.081,-.065],.018);
  },[.09,left ? .78 : -.6,0]);
  return [hand,grip];
}

function marksmanKit(f: Figure): Hands {
  // The long profile stays below the chin. Both sleeves meet the stock.
  const left = f.facing === "left";
  const grip: Point = [.173,.297,-.106];
  const tip = left ? marksman.left : marksman.right;
  const forearm: Point = left ? [.076,.318,-.222] : [-.011,.31,-.262];
  f.along(grip,tip,h => {
    f.loft(wood,[[-.131,.047,.053],[-.084,.042,.049],[.015,.031,.028],[h*.61,.033,.03]],"cut");
    f.drum(iron,0,h*.565,0,.049,h*.87);
    f.drum(gilt,0,h*.947,0,.062,.034);
    f.drum(ink,0,h*.33,-.039,.071,h*.46);
    for (const t of [.157,.519]) f.drum(gilt,0,h*t,-.039,.078,.022);
  });
  if (f.nation === "ida") {
    for (const s of sides)
      f.loft(f.colors.scarf,[[.31,.054,.029,s*.111,.104],[.548,.076,.059,s*.197,.22],
        [.664,.004,.004,s*.268,.308]],6);
  }
  return [forearm,grip];
}

function sidearm(f: Figure): Point {
  // A boxy silhouette with a warm wooden grip. Turn the flat side
  // towards the viewer and keep the entire prop outside the cheek.
  const hand: Point = [.248,.317,-.122];
  f.at(hand,() => {
    f.loft(wood,[[-.097,.037,.032,-.031],[-.071,.044,.039,-.021],[.081,.031,.032,.008]],"cut");
    f.block(ink,.062,.086,0,.234,.084,.078);
    f.block(iron,.122,.015,0,.095,.092,.076);
    f.block(silver,.122,-.026,0,.098,.019,.08);
    f.block("#68768d",.059,.126,0,.218,.026,.078);
    f.rod(ink,[.169,.112,0],[.346,.112,0],.045);
    f.block(silver,.319,.133,0,.023,.038,.024);
    for (const s of sides) f.bead(silver,-.005,.087,s*.039,.028,.028,.009);
  },[0,f.facing === "left" ? .76 : -.75,.635]);
  return hand;
}

export function fieldKit(f: Figure, type: Foot): Hands {
  switch (type) {
    case "warrior": return lineInfantry(f);
    case "swordsman": return assault(f);
    case "archer": return marksmanKit(f);
    case "defender": return engineer(f);
    case "dagger": return [[-.173,.291,-.176],sidearm(f)];
    case "mindBender":
      casework(f);
      return [[-.149,.359,-.182],[.149,.359,-.182]];
    case "cloak":
      optics(f);
      return [[-.149,.322,-.196],[.149,.322,-.196]];
  }
}
