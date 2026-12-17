import type { UnitType } from "../../../game/types";
import { ellipse, enamel, gilt, glint, ink, pearl, sides, type Figure, type Point } from "./sculpt";

const hide = "#69372b", brass = "#df9245", copper = "#ae552d";

// Keep the distinctive edges of the national caps on the helmet straps.
function hatPin(f: Figure) {
  const side = f.facing === "left" ? -1 : 1;
  f.at([side*.205,.079,-.055],() => {
    switch (f.nation) {
      case "imperia":
        f.rod(gilt,[0,0,-.018],[side*.091,.058,-.02],.022,4);
        f.rod(gilt,[0,0,-.018],[side*.084,.021,-.02],.018,4);
        f.bead(gilt,0,0,-.013,.056);
        f.bead(f.colors.scarf,0,.005,-.033,.035);
        break;
      case "determia":
        f.rod(brass,[0,0,0],[0,0,-.025],.088,12);
        f.rod(f.colors.shade,[0,0,-.025],[0,0,-.03],.07,12);
        f.rod(glint,[0,0,-.03],[0,0,-.037],.053,4);
        break;
      case "nosta":
        f.loft("#51263a",[[-.099,.042,.016],[-.057,.062,.034],[.03,.051,.018]],"cut");
        f.bead(gilt,0,-.019,-.031,.041,.062,.027);
        f.bead(pearl,0,-.019,-.043,.022,.041,.021);
        break;
      case "ida":
        f.loft(pearl,[[0,.021,.015],[.07,.031,.023,side*.031,-.012],
          [.121,.004,.002,side*.087,-.015]],8);
        f.bead(gilt,0,0,-.025,.065);
        f.bead(f.colors.scarf,0,0,-.048,.036);
        break;
      case "rina":
        f.rod(pearl,[0,.026,-.02],[side*.045,0,-.021],.016,6);
        f.rod(pearl,[side*.045,0,-.021],[side*.112,.043,-.013],.016,6);
        f.bead(gilt,0,.009,-.019,.056);
        f.bead(pearl,0,.009,-.041,.039);
    }
  },[0,-side*1.25,0]);
}

// A rolled, shallow brim, pressed ribs across the crown and a large lamp.
function sapper(f: Figure) {
  f.loft(hide,[[-.019,.267,.237],[-.007,.283,.249],[.008,.281,.248]],24);
  f.loft(brass,[[-.007,.285,.251],[.008,.285,.251],[.036,.217,.197]],24);
  f.loft(enamel,[[.028,.219,.199],[.089,.206,.181],[.139,.171,.152],
    [.167,.116,.107],[.172,.063,.059]],24);
  f.loft(copper,[[.024,.23,.207],[.066,.214,.194]],24);
  f.drum(gilt,0,.029,0,.461,.013,.418,24);
  for (const s of sides) {
    for (const a of [.86,1.57,2.28]) {
      f.bead(gilt,s*.22*Math.sin(a),.049,.197*Math.cos(a),.028);
    }
    f.loft(brass,[[.068,.015,.173,s*.09],[.131,.015,.144,s*.076],
      [.169,.014,.099,s*.05],[.182,.012,.038,s*.039]],10);
  }
  hatPin(f);
  f.loft(brass,[[.089,.021,.188],[.147,.021,.158],[.177,.021,.115],[.19,.021,.054]],12);
  f.at([0,.104,-.19],() => {
    f.drum(ink,0,0,0,.177,.065,.177,16);
    f.drum(brass,0,.034,0,.186,.032,.186,16);
    f.drum(gilt,0,.052,0,.169,.014,.169,16);
    f.drum(hide,0,.06,0,.147,.012,.147,16);
    f.bead(glint,0,.065,0,.128,.042,.128);
    f.bead("#fffef7",.01,.077,-.009,.098,.029,.097);
  },[-1.31,0,0]);
}

// Lift the front over the eyebrows while the sides wrap behind the temples.
function helmetRim(f: Figure, steel: string) {
  const ring = (y: number, x: number, z: number, drop: number): Point[] =>
    ellipse(0,y,0,x,z,32).map(([u,v,w]) =>
      [u,v-drop*Math.min(1,Math.max(0,1.75+2.6*w/z)),w]);
  const rim = ring(.016,.249,.222,.076);
  f.band(ink,ring(-.002,.25,.223,.076),rim);
  f.band(steel,rim,ring(.035,.224,.199,.035));
}

function assault(f: Figure) {
  const steel = "#475462";
  helmetRim(f,steel);
  f.loft(steel,[[.003,.225,.2],[.093,.212,.189],[.137,.175,.157],
    [.162,.122,.112],[.171,.075,.066]],24);
  f.loft(enamel,[[.032,.226,.203],[.077,.221,.197]],24);
  f.loft(hide,[[.075,.222,.197],[.105,.207,.184]],24);
  for (const s of sides) {
    f.bead(ink,s*.181,.111,.072,.037,.048,.05);
    f.bead("#96a5ae",s*.195,.111,.078,.019,.028,.029);
    f.at([s*.082,.093,-.17],() => {
      f.drum(ink,0,0,0,.162,.062,.143,16);
      f.drum(brass,0,.033,0,.153,.021,.136,16);
      f.drum(gilt,0,.046,0,.145,.009,.126,16);
      f.drum("#361f2b",0,.052,0,.126,.007,.108,16);
      f.drum("#8f3f28",0,.056,.008,.111,.005,.083,16);
      f.bead("#ed8e35",0,.058,.029,.086,.006,.037);
      f.bead(pearl,.025,.059,-.015,.042,.011,.02);
    },[-1.16,-s*.39,0]);
  }
  hatPin(f);
  f.block(hide,0,.094,-.21,.058,.029,.029);
  f.block(brass,0,.1,-.221,.046,.014,.016);
}

function capBadge(f: Figure, y: number, z: number, scale: number) {
  f.at([0,y,z],() => {
    f.drum(brass,0,0,0,.131,.026,.131,16);
    for (let i=0;i<4;i++) f.at([0,.015,0],() =>
      f.drum(gilt,0,0,0,.18,.014,.056,4),[0,i*Math.PI/4,0]);
    f.drum(f.colors.shade,0,.026,0,.092,.015,.092,16);
    f.drum(glint,0,.037,0,.065,.012,.077,4);
  },[-1.37,0,0],scale);
}

function officerCap(f: Figure) {
  // Patent leather peak with one reflected line round the outer lip.
  f.loft("#101622",[[-.019,.17,.095,0,-.146],[.002,.191,.111,0,-.143],
    [.021,.174,.093,0,-.123]],24);
  f.drum("#52647c",0,.001,-.143,.386,.009,.225,24);
  f.loft(enamel,[[-.004,.207,.184],[.106,.224,.204]],24);
  f.drum("#17232c",0,.005,0,.424,.016,.379,24);
  f.drum(gilt,0,.092,0,.45,.013,.41,24);

  // The raised front and swept back keep the band visible from above.
  f.at([0,.104,-.012],() => {
    f.loft("#1c2a33",[[-.04,.204,.182],[.025,.265,.231],[.046,.267,.234]],24);
    f.drum(gilt,0,.045,0,.538,.012,.472,24);
    f.loft("#32434b",[[.05,.266,.233],[.067,.243,.212],[.08,.129,.113]],24);
  },[.154,0,0]);
  for (const s of sides) {
    f.rod(gilt,[0,.035,-.205],[s*.116,.042,-.175],.023,6);
    f.rod(gilt,[s*.116,.042,-.175],[s*.202,.068,-.086],.023,6);
    f.bead(gilt,s*.202,.068,-.086,.051);
  }
  capBadge(f,.111,-.228,.95);
}

export const serviceHats: Partial<Record<UnitType, (f: Figure) => void>> = {
  defender: sapper,
  swordsman: assault,
  giant: officerCap,
};
