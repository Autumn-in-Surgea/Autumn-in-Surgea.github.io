import type { UnitType } from "../../../game/types";
import { pairedCrew, soldier, type Hands } from "./body";
import { cavalry } from "./cavalry";
import { infantryTank } from "./infantryTank";
import { fieldKit, carriage } from "./equipment";
import { SOLE_Y, ellipse, enamel, gilt, glint, ink, iron, sides, silver, wood, type Figure } from "./sculpt";

const handles: Hands = [[-.146,.32,-.149],[.146,.32,-.149]];
const bronze = "#c77b39";

function artillery(f: Figure) {
  const tip = carriage;
  for (const s of sides) {
    f.rod(wood,[s*.092,.323,-.085],[s*.11,.161,.221],.076);
    f.at([s*.184,SOLE_Y+.161,-.113], () => {
      const outer = ellipse(0,0,0,.161,.161,16);
      const rim = (y: number,r: number) => ellipse(0,y,0,r,r,16);
      f.band(iron,rim(-.041,.161),outer);
      f.band(ink,outer,rim(.029,.161));
      f.band(f.nation === "determia" ? bronze : gilt,rim(.029,.161),rim(.029,.135));
      f.band(wood,rim(.029,.135),rim(-.041,.135));
      f.band(iron,rim(-.041,.135),rim(-.041,.161));
      for (let i = 0; i < 8; i+=2)
        f.rod(f.nation === "determia" ? f.colors.shade : wood,outer[i],outer[i+8],.023,4);
      f.drum(enamel,0,0,0,.102,.113);
      f.drum(gilt,0,.062,0,.062,.019);
      f.bead(glint,0,.072,0,.037,.014);
      for (let j=1;j<16;j+=2) {
        const [x,,z] = outer[j];
        f.bead(silver,x*.922,.03,z*.922,.016);
      }
    },[0,0,-s*Math.PI/2]);
  }
  f.block(enamel,0,.296,-.085,.323,.148,.339);
  f.rod(iron,[0,.351,.033],tip,.143,12);
  f.rod(gilt,[0,.484,-.352],[0,.51,-.423],.177,12);
  f.rod(ink,[0,.509,-.42],tip,.115,12);
  // Seat the crew on the upper side of the carriage in either projection.
  const side = f.facing === "left" ? -1 : 1;
  f.at([side*.079,.108,.134],() => soldier(f,"catapult",handles),[0,0,0],.75);
}

export function groundUnit(f: Figure, type: UnitType) {
  if (f.paired) return pairedCrew(f,type,0);
  // Bake a common ground plane into the cached meshes. Ship decks keep
  // their own frame and passengers keep their seated proportions.
  f.at([0,-SOLE_Y,0],() => drawLand(f,type));
}

function drawLand(f: Figure, type: UnitType) {
  if (f.heroId) {
    if (f.heroId === "tangxu") return cavalry(f,"rider");
    return soldier(f,type,handles);
  }
  switch (type) {
    case "giant": return infantryTank(f);
    case "rider":
    case "knight":
      return cavalry(f,type);
    case "catapult":
      return artillery(f);
    case "warrior":
    case "archer":
    case "defender":
    case "swordsman":
    case "mindBender":
    case "cloak":
    case "dagger": {
      const hands = fieldKit(f,type);
      return soldier(f,type,hands);
    }
    default: throw new Error("Unknown land sculpture: " + type);
  }
}
