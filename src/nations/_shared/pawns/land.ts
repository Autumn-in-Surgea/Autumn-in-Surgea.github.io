import type { UnitType } from "../../../game/types";
import { pairedCrew, soldier, type Hands } from "./body";
import { fieldKit, landMuzzles, saber } from "./equipment";
import { ellipse, enamel, gilt, glint, ink, iron, pearl, sides, silver, wood, type Figure } from "./sculpt";

export { landMuzzles };

const handles: Hands = [[-.146,.32,-.149],[.146,.32,-.149]];
const bronze = "#c77b39", leather = "#743b2e";

// The footprint follows the existing combat contact distances.
function plinth(f: Figure, radius: number, depth = radius) {
  f.loft(enamel, [[.004,radius-.021,depth-.021],[.024,radius,depth],
    [.081,radius,depth],[.117,radius-.012,depth-.012]],24);
  const ring = (height: number, inset: number) => ellipse(0,height,0,radius-inset,depth-inset,24);
  f.band("#c46a1d",ring(.096,.002),ring(.107,-.001));
  f.band(gilt,ring(.107,-.001),ring(.117,.006));
  f.band(glint,ring(.117,.006),ring(.118,.018));
}

function cavalry(f: Figure, type: "knight" | "rider") {
  const heavy = type === "knight", winter = f.heroId === "tangxu" || (heavy && f.nation === "nosta");
  const coat = winter ? pearl : heavy ? "#493046" : "#b95533";
  const mane = winter ? "#c49057" : ink;

  // Two advanced legs, arched neck, swept tail, and chamfron.
  f.loft(coat,[[.251,.084,.132],[.287,.113,.212],[.342,.124,.231],
    [.406,.113,.22],[.44,.093,.188]],14);
  f.loft(mane,[[.198,.013,.026,0,.308],[.242,.036,.039,0,.313],
    [.31,.049,.048,0,.284],[.374,.045,.052,0,.238],[.397,.036,.039,0,.179]],10);
  f.loft(coat,[[.315,.098,.098,0,-.148],[.401,.107,.116,0,-.182],
    [.507,.093,.098,0,-.211],[.55,.082,.079,0,-.219]],14);
  f.loft(mane,[[.411,.041,.067,0,-.067],[.536,.045,.086,0,-.145],
    [.585,.042,.084,0,-.179],[.619,.032,.071,0,-.206]],12);
  f.loft(coat,[[.438,.051,.05,0,-.333],[.467,.078,.093,0,-.316],
    [.518,.099,.126,0,-.29],[.562,.096,.113,0,-.287],
    [.593,.078,.088,0,-.274],[.607,.047,.058,0,-.267]],14);
  f.bead(winter ? "#f2c697" : "#d58657",0,.468,-.374,.166,.098,.148);
  f.loft(f.heroId ? f.colors.shade : enamel,[[.47,.083,.078,0,-.364],[.491,.087,.085,0,-.349]],14);
  f.loft(heavy ? silver : pearl,[[.538,.026,.034,0,-.379],[.587,.043,.07,0,-.317],
    [.608,.027,.053,0,-.283]],10);
  f.bead(gilt,0,.578,-.384,.034);
  for (const s of sides) {
    for (const end of sides) {
      const z = end*.132+s*.042;
      f.loft(coat,[[.168,.037,.039,s*.069,z],[.242,.043,.049,s*.072,z+.006],
        [.301,.052,.062,s*.071,end*.123],[.327,.047,.054,s*.073,end*.115]],10);
      f.loft(ink,[[.119,.047,.058,s*.069,z-.014],[.145,.049,.06,s*.069,z-.014],
        [.183,.041,.048,s*.069,z]],10);
      f.drum(heavy ? gilt : pearl,s*.069,.188,z,.086,.015,.099,10);
    }
    f.loft(coat,[[.578,.031,.044,s*.05,-.233],[.614,.023,.026,s*.063,-.242],
      [.657,.006,.009,s*.075,-.244]],8);
    f.bead(ink,s*.092,.542,-.324,.032,.051,.048);
    f.bead(pearl,s*.104,.553,-.335,.013);
    f.bead(mane,s*.041,.455,-.435,.017,.016,.015);
    f.bead(gilt,s*.091,.481,-.349,.031,.042,.046);
    f.rod(f.colors.shade,[s*.091,.481,-.349],[s*.128,.503,-.014],.016);
    f.block(f.heroId ? f.colors.shade : enamel,s*.107,.395,.051,.064,.141,.258);
    f.block(gilt,s*.119,.335,.051,.048,.028,.258);
    if (f.nation === "determia" && !f.heroId) {
      f.block(leather,s*.14,.382,.147,.063,.111,.114);
      f.block(wood,s*.148,.404,.147,.069,.069,.114);
      f.block(gilt,s*.182,.387,.147,.012,.028,.031);
    }
    f.block(ink,s*.136,.369,.04,.074,.147,.083);
    f.bead(ink,s*.141,.314,.009,.095,.083,.142);
    f.bead(gilt,s*.179,.369,.031,.014,.029,.039);
    if (winter && heavy) {
      f.loft(gilt,[[.526,.027,.039,s*.085,-.251],[.593,.03,.05,s*.117,-.233],
        [.701,.006,.005,s*.146,-.16]],6);
    }
  }
  f.at([0,.293,.061],() => {
    if (f.heroId) return soldier(f,type,handles,true);
    if (heavy) saber(f,true);
    else {
      f.rod(wood,[-.121,.21,-.089],[-.306,.466,-.112],.092);
      f.rod(iron,[-.266,.411,-.107],[-.429,.62,-.126],.059);
    }
    soldier(f,type,[[-.218,.359,-.091],[.111,.288,-.161]],true);
  },[0,0,0],.78);
}

function artillery(f: Figure) {
  for (const s of sides) {
    f.rod(wood,[s*.092,.323,-.085],[s*.11,.161,.221],.076);
    f.at([s*.184,.285,-.113], () => {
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
  f.rod(iron,[0,.351,.033],landMuzzles.catapult!,.143,12);
  f.rod(gilt,[0,.516,-.358],[0,.547,-.429],.177,12);
  f.rod(ink,[0,.54,-.416],[0,.556,-.453],.111,12);
  f.at([-.068,.104,.094],() => soldier(f,"catapult",handles),[0,0,0],.75);
}

function armoredCar(f: Figure) {
  const factory = f.nation === "determia";
  f.loft(f.colors.shade,[[.191,.166,.223],[.316,.209,.314],[.414,.192,.264]],"cut");
  f.block(factory ? f.colors.shade : enamel,0,.392,0,.43,.092,.56);
  for (const s of sides) {
    f.block(iron,s*.197,.349,0,.138,.064,.551);
    f.block(factory ? bronze : f.colors.trim,s*.22,.394,0,.053,.023,.485);
    f.block(factory ? bronze : silver,s*.149,.315,-.269,.079,.094,.073);
    f.bead(glint,s*.149,.32,-.309,.067,.067,.029);
    for (const z of [-.181,0,.181]) {
      f.at([s*.209,.224,z], () => {
        f.loft(ink,[[-.043,.093,.093],[-.027,.101,.101],[.034,.101,.101],[.05,.083,.083]],16);
        f.drum(factory ? bronze : enamel,0,.048,0,.137,.022,.137,12);
        f.drum(f.colors.shade,0,.059,0,.093,.012);
        f.bead(factory ? gilt : silver,0,.064,0,.063,.029);
      },[0,0,-s*Math.PI/2]);
    }
    f.block(ink,s*.177,.537,.01,.027,.047,.146);
    f.block(silver,s*.183,.538,.016,.026,.019,.118);
    f.block(f.colors.trim,s*.147,.603,.018,.019,.019,.191);
    f.bead(gilt,s*.176,.512,.131,.024);
    if (factory) {
      // Leather tool trunks and the factory's dotted brass coach line.
      f.block(leather,s*.202,.418,.18,.103,.109,.16);
      f.block(wood,s*.202,.456,.18,.11,.042,.162);
      for (const end of sides)
        f.block(gilt,s*.203,.425,.18+end*.051,.114,.113,.015);
      for (const z of [-.161,-.096,-.031,.034,.099,.164])
        f.bead(gilt,s*.176,.486,z,.025);
    }
  }
  f.drum(iron,0,.452,.009,.332,.074);
  f.loft(enamel,[[.463,.163,.193],[.478,.178,.207],[.55,.185,.211],
    [.607,.157,.154],[.627,.136,.14]],"cut");
  f.block(iron,0,.346,-.292,.181,.079,.039);
  for (const x of [-.056,-.028,0,.028,.056]) f.block(silver,x,.345,-.314,.014,.054,.012);
  f.rod(iron,[0,.534,-.166],[0,.583,-.469],.107);
  f.rod(silver,[0,.572,-.41],[0,.583,-.475],.132);
  f.rod(ink,[0,.58,-.463],[0,.585,-.488],.084);
  if (factory) {
    f.drum(bronze,0,.62,.035,.298,.038,.298,16);
    f.drum(leather,0,.644,.035,.274,.018,.274,16);
  } else f.drum(f.colors.shade,0,.617,.035,.268,.052);
  f.at([0,.507,.031],() => soldier(f,"giant",handles,true),[0,0,0],.589);
}

export function groundUnit(f: Figure, type: UnitType) {
  if (f.paired) {
    f.at([0,0,0], () => plinth(f,.433,.245), [0,f.facing === "left" ? Math.PI/4 : -Math.PI/4,0]);
    return pairedCrew(f,type,.118);
  }
  if (f.heroId) {
    plinth(f, f.heroId === "tangxu" ? .324 : .259);
    if (f.heroId === "tangxu") return cavalry(f,"rider");
    return soldier(f,type,handles);
  }
  switch (type) {
    case "rider":
    case "knight":
      plinth(f,.324);
      return cavalry(f,type);
    case "catapult":
      plinth(f,.31);
      return artillery(f);
    case "giant":
      plinth(f,.30);
      return armoredCar(f);
    case "warrior":
    case "archer":
    case "defender":
    case "swordsman":
    case "mindBender":
    case "cloak":
    case "dagger": {
      plinth(f,.245);
      const hands = fieldKit(f,type);
      return soldier(f,type,hands);
    }
    default: throw new Error("Unknown land sculpture: " + type);
  }
}
