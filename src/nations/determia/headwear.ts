import type { UnitType } from "../../game/types";
import { enamel, gilt, glint, ink, pearl, sides, type Figure, type Paint } from "../_shared/pawns/sculpt";

const hide = "#824631", brass = "#db9641", slate = "#365172";

// The lozenge on the top face of the national seal doubles as a cap badge.
function cockade(f: Figure, y: number, z: number) {
  f.at([0,y,z],() => {
    f.drum(brass,0,0,0,.09,.021,.09,16);
    f.drum(gilt,0,.011,0,.079,.009,.079,16);
    f.drum(f.colors.shade,0,.017,0,.066,.009,.066,16);
    f.drum(glint,0,.023,0,.053,.007,.043,4);
  },[-1.36,0,0]);
}

function peak(f: Figure, edge: Paint) {
  f.loft(ink,[[-.014,.169,.089,0,-.135],[-.002,.186,.104,0,-.134],[.013,.185,.105,0,-.13]],24);
  f.loft(edge,[[.009,.187,.107,0,-.134],[.016,.185,.105,0,-.133]],24);
  f.loft(ink,[[.016,.184,.102,0,-.132],[.026,.16,.089,0,-.118]],24);
}

function serviceCap(f: Figure, riding: boolean) {
  peak(f,riding ? gilt : f.colors.trim);
  f.drum(f.colors.shade,0,.038,0,.428,.093,.384,24);
  f.drum(riding ? gilt : pearl,0,.066,0,.433,.012,.39,24);
  // A full cloth top tipped forward, with a piped seam round its edge.
  f.at([0,.071,-.013],() => {
    f.loft(enamel,[[-.008,.207,.184],[.032,.244,.217],[.049,.248,.22],[.064,.226,.202],[.077,.166,.159]],24);
    f.drum(riding ? gilt : pearl,0,.046,0,.499,.01,.443,24);
  },[.13,0,0]);
  for (const s of sides) {
    f.rod(hide,[s*.183,.047,-.106],[s*.102,.032,-.172],.022);
    f.rod(hide,[s*.102,.032,-.172],[0,.03,-.2],.022);
    f.bead(gilt,s*.19,.043,-.094,.04);
  }
  cockade(f,.083,-.221);
}

function workCap(f: Figure, driver: boolean) {
  const leather = driver ? "#58322c" : hide;
  // Padded winter driving cap. The brass-rimmed goggles rest on the
  // forehead so both painted eyes remain legible when seen from above.
  f.loft(driver ? leather : enamel,[[0,.218,.194],[.068,.218,.191],[.117,.192,.172],
    [.15,.143,.131],[.17,.067,.06]],24);
  f.loft(leather,[[.009,.221,.198],[.056,.222,.196]],24);
  f.drum(driver ? enamel : brass,0,.063,0,.441,.016,.391,24);
  for (const s of sides) {
    f.loft(leather,[[-.068,.016,.032,s*.215,.008],[-.05,.027,.064,s*.21,.009],
      [.008,.033,.076,s*.204,.009],[.054,.021,.073,s*.195,.008]],12);
    f.bead(brass,s*.236,-.019,.005,.023,.04,.04);
    const welt = driver ? hide : f.colors.shade;
    f.rod(welt,[s*.216,.071,0],[s*.193,.118,0],.014,6);
    f.rod(welt,[s*.193,.118,0],[s*.144,.151,0],.014,6);
    f.rod(welt,[s*.144,.151,0],[s*.067,.17,0],.014,6);
    f.rod(welt,[s*.067,.17,0],[0,.17,0],.014,6);
    f.at([s*.079,.063,-.188],() => {
      f.drum(leather,0,0,0,.153,.053,.139,16);
      f.drum(brass,0,.028,0,.136,.018,.128,16);
      f.drum(gilt,0,.038,0,.124,.009,.115,16);
      f.drum("#392b37",0,.044,0,.107,.009,.098,16);
      f.drum("#744630",0,.049,.006,.095,.005,.078,16);
      f.drum("#bc7444",0,.052,.023,.076,.004,.038,12);
      f.bead(pearl,.018,.055,-.019,.03,.007,.016);
    },[-1.25,-s*.31,0]);
  }
  f.block(brass,0,.071,-.223,.055,.021,.025);
  f.drum(brass,0,.173,0,.048,.012);
}

// Rounded pressed-steel crown with a rolled skirt and a low centre rib.
function serviceHelmet(f: Figure, mounted: boolean) {
  f.loft(slate,[[-.013,.247,.22],[.009,.239,.214],[.029,.211,.193],
    [.085,.205,.181],[.139,.156,.143],[.164,.092,.092],[.173,.036,.047]],24);
  f.drum(mounted ? brass : f.colors.trim,0,-.009,0,.498,.011,.445,24);
  f.loft(enamel,[[.023,.223,.203],[.063,.213,.191]],24);
  f.loft(mounted ? brass : f.colors.shade,[[.101,.031,.181],[.156,.027,.15],[.183,.024,.093],[.187,.022,.045]],12);
  for (const s of sides) f.bead(gilt,s*.214,.044,-.027,.024,.034,.034);
  cockade(f,.078,-.185);
}

function feltHat(f: Figure, hunter: boolean) {
  const felt = hunter ? "#536970" : "#4f4147";
  f.loft(felt,[[-.008,.235,.222],[.004,.254,.237],[.023,.254,.236]],24);
  f.loft(felt,[[.018,.211,.187],[.127,.183,.155],[.151,.164,.132],[.133,.108,.078]],20);
  f.loft(hunter ? enamel : ink,[[.018,.215,.19],[.069,.202,.179]],20);
  if (hunter) {
    const s = f.facing === "left" ? -1 : 1;
    f.loft(pearl,[[.041,.016,.014,s*.196,-.067],[.119,.039,.029,s*.217,-.051],
      [.181,.023,.021,s*.227,-.017],[.221,.003,.002,s*.215,.027]],10);
    f.rod(brass,[s*.205,.059,-.072],[s*.233,.159,-.053],.009,5);
    f.bead(gilt,s*.205,.059,-.072,.052);
  } else f.drum(enamel,0,.028,0,.433,.013,.385,24);
}

function whiteCap(f: Figure, sailor: boolean) {
  f.drum(f.colors.shade,0,.023,0,.428,.064,.39,24);
  f.drum(enamel,0,sailor ? .028 : .01,0,.432,sailor ? .034 : .021,.394,24);
  if (sailor) {
    f.loft(pearl,[[.058,.211,.191],[.093,.249,.219],[.112,.244,.216],[.134,.205,.186],[.146,.113,.109]],24);
    f.drum(enamel,0,.144,0,.094,.018);
    for (const s of sides) {
      f.loft(f.colors.shade,[[-.185,.018,.012,s*.208,.139],[-.145,.027,.016,s*.199,.154],
        [-.052,.031,.022,s*.193,.14],[.029,.027,.018,s*.17,.099]],8);
    }
    cockade(f,.046,-.201);
  } else {
    f.loft(pearl,[[.02,.21,.203],[.111,.212,.202],[.137,.182,.156],[.148,.13,.098]],"cut");
    f.block("#058c87",0,.082,-.206,.092,.031,.013);
    f.block("#058c87",0,.082,-.207,.031,.092,.013);
  }
}

export function determia(f: Figure, type: UnitType) {
  switch (type) {
    case "defender":
    case "giant": return workCap(f,type === "giant");
    case "swordsman":
    case "knight": return serviceHelmet(f,type === "knight");
    case "archer":
    case "cloak": return feltHat(f,type === "archer");
    case "mindBender":
    case "raft":
    case "dinghy": return whiteCap(f,type !== "mindBender");
    case "dagger":
      peak(f,hide);
      f.drum(enamel,0,.024,0,.429,.036,.39,24);
      f.loft(f.colors.shade,[[.033,.213,.193],[.066,.244,.221,0,-.022],
        [.097,.22,.202,0,-.019],[.134,.138,.115],[.148,.064,.059]],24);
      f.bead(hide,0,.146,0,.048,.023,.047);
      return;
    default: return serviceCap(f,type === "rider");
  }
}
