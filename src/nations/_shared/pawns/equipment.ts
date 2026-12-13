import type { UnitType } from "../../../game/types";
import { enamel, gilt, glint, ink, iron, pearl, sides, silver, wood, type Figure, type Point } from "./sculpt";
import type { Hands } from "./body";

// Reuse the ends of the same graphic strokes for the two animation cues.
const marksman: Point = [-.116,.456,-.448];
const carriage: Point = [0,.55,-.438];
export const landMuzzles: Partial<Record<UnitType, Point>> = { archer: marksman, catapult: carriage };

export type Foot = "warrior" | "swordsman" | "archer" | "defender" | "mindBender" | "cloak" | "dagger";

const atSide: Point = [.184,.26,-.088];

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

function engineer(f: Figure) {
  f.rod(wood,[-.147,.187,-.084],[-.329,.541,-.104],.046);
  f.at([-.321,.528,-.104], () => {
    f.loft(iron, [[0,.037,.018],[.055,.091,.024],[.189,.091,.024],[.237,.015,.023]], "cut");
    f.loft(silver,[[.186,.092,.026],[.221,.054,.026],[.244,.012,.02]],"cut");
    f.block(gilt,0,.096,-.023,.029,.162,.018);
  },[-.21,-.24,.395]);
  if (f.nation === "determia") {
    // The opening engineers wear Determia's enamelled seal on brass edging.
    const left = f.facing === "left";
    f.at(left ? [.189,.306,-.153] : [.196,.319,-.09], () => {
      f.loft("#9e522c",[[-.159,.029,.02],[-.095,.122,.032],[.119,.122,.032],[.151,.032,.029]],"cut");
      f.loft(gilt,[[-.151,.029,.016,0,-.025],[-.093,.119,.016,0,-.025],
        [.115,.119,.016,0,-.025],[.146,.032,.016,0,-.025]],"cut");
      f.loft(enamel,[[-.136,.026,.015,0,-.034],[-.082,.105,.015,0,-.034],
        [.106,.105,.015,0,-.034],[.133,.03,.015,0,-.034]],"cut");
      for (const s of sides) {
        const corner: Point = [s*.071,.047,-.051];
        const base: Point = [s*.071,-.034,-.051];
        f.rod(pearl,[0,.089,-.051],corner,.015);
        f.rod(pearl,[0,.007,-.051],corner,.015);
        f.rod(pearl,corner,base,.015);
        f.rod(pearl,base,[0,-.081,-.051],.015);
        f.bead(gilt,s*.089,.095,-.044,.019);
        f.bead(gilt,s*.089,-.077,-.044,.019);
      }
      f.rod(pearl,[0,.009,-.051],[0,-.081,-.051],.015);
      f.rod(gilt,[0,.047,-.05],[0,.047,-.056],.056,4);
    },[.08,left ? -.18 : -.85,0]);
  } else {
    f.block(f.colors.shade,0,.3,.146,.233,.241,.122);
    f.rod(wood,[-.154,.397,.195],[.154,.397,.195],.092);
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

export function saber(f: Figure, long: boolean) {
  const h = long ? .433 : .23;
  f.at([-.233,.376,-.091],() => {
    f.rod(ink,[0,-.125,0],[0,.04,0],.056);
    f.block(gilt,0,.022,0,.074,.048,.192);
    f.loft(silver,[[.042,.019,.05],[h-.062,.021,.051,0,-.035],[h,.011,.003,0,-.113]],"cut");
    f.facet(pearl,[[.021,.043,-.039],[.021,h-.062,-.081],[.011,h,-.115],
      [.021,h-.055,-.032],[.021,.043,.004]],true);
  },[-.118,0,.44]);
}

export function fieldKit(f: Figure, type: Foot): Hands {
  switch (type) {
    case "warrior":
      f.rod(wood,[-.146,.187,-.041],[-.313,.529,-.085],.083,6);
      f.rod(iron,[-.255,.415,-.07],[-.402,.722,-.109],.047);
      f.rod(gilt,[-.3,.503,-.081],[-.318,.539,-.087],.085);
      f.rod(glint,[-.384,.683,-.104],[-.395,.706,-.107],.056);
      return [[-.211,.321,-.058],atSide];
    case "swordsman":
      f.rod(wood,[-.142,.189,-.042],[-.309,.562,-.1],.077,6);
      f.rod(ink,[-.257,.446,-.082],[-.36,.681,-.119],.063);
      f.rod(gilt,[-.335,.622,-.109],[-.348,.652,-.114],.113);
      f.loft(silver,[[.657,.037,.064,-.35,-.114],[.806,.035,.055,-.417,-.138],
        [.929,.004,.004,-.47,-.156]],"cut");
      f.block(enamel,0,.303,.157,.313,.225,.119);
      if (f.nation === "imperia") {
        f.rod(gilt,[.184,.236,.156],[.184,.897,.156],.023);
        f.bead(gilt,.184,.92,.156,.048,.092);
        f.block(enamel,.184,.728,.292,.017,.31,.276);
        f.block(gilt,.185,.59,.292,.026,.015,.263);
        f.block(gilt,.185,.86,.292,.026,.015,.263);
        f.bead(gilt,.184,.736,.306,.03,.166,.143);
        f.bead(f.colors.scarf,.184,.736,.306,.037,.085,.087);
      }
      return [[-.217,.365,-.065],atSide];
    case "archer":
      f.rod(wood,[-.157,.283,.053],[-.127,.396,-.283],.077,6);
      f.rod(iron,[-.141,.333,-.104],marksman,.045);
      f.rod(ink,[-.145,.385,-.041],[-.133,.439,-.214],.063);
      f.rod(gilt,[-.136,.431,-.191],[-.133,.444,-.23],.079);
      f.rod(gilt,[-.119,.437,-.399],[-.117,.449,-.433],.059);
      if (f.nation === "ida") {
        for (const s of sides)
          f.loft(f.colors.scarf,[[.31,.054,.029,s*.111,.104],[.548,.076,.059,s*.197,.22],
            [.664,.004,.004,s*.268,.308]],6);
      }
      return [[-.16,.304,-.107],[-.072,.339,-.238]];
    case "defender":
      engineer(f);
      return [[-.224,.337,-.093],atSide];
    case "mindBender":
      casework(f);
      return [[-.149,.359,-.182],[.149,.359,-.182]];
    case "cloak":
      optics(f);
      return [[-.149,.322,-.196],[.149,.322,-.196]];
    case "dagger":
      saber(f,false);
      return [[-.21,.345,-.091],[.173,.291,-.176]];
  }
}
