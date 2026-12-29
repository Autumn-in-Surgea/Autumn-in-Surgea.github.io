import type { UnitType } from "../../../game/types";
import * as imperia from "../../imperia/fleet";
import * as determia from "../../determia/fleet";
import * as nosta from "../../nosta/fleet";
import * as ida from "../../ida/fleet";
import * as rina from "../../rina/fleet";
import { pairedCrew, soldier } from "./body";
import { enamel, gilt, glint, ink, iron, pearl, sides, silver, wood, type Figure, type Paint, type Point } from "./sculpt";

const ports = { imperia, determia, nosta, ida, rina };
const vessels = ["raft","dinghy","pirate","scout","rammer","bomber","juggernaut"] as const;
type Vessel = typeof vessels[number];
export function isVessel(type: UnitType): type is Vessel {
  return vessels.some(entry => entry === type);
}
export function hasCrew(type: UnitType) {
  return !isVessel(type) || type === "raft" || type === "dinghy";
}

const timber = "#753627", oak = "#e09859";

function signal(f: Figure, z: number, low: number, high: number, scale = 1) {
  f.rod(ink,[0,low,z],[0,high+.07*scale,z],.021);
  f.bead(gilt,0,high+.075*scale,z,.039*scale);
  f.at([0,high,z],() => ports[f.nation].pennant(f),[0,0,0],scale);
}

function deckhand(f: Figure, type: Vessel, z: number, y: number, scale: number) {
  if (f.paired) return pairedCrew(f, type, type === "raft" ? .114 : .15, true);
  f.at([0,y,z],() => soldier(f,type,[[-.132,.31,-.138],[.132,.31,-.138]],true),[0,0,0],scale);
}

// Layered hull sections share a common waterline and a tapered bow.
function hull(f: Figure, width: number, length: number, deck: number, top: Paint, side: Paint = iron) {
  function section(r: number,h: number): Point[] {
    const w = width*r/2, l = length*r/2;
    return [[-.74*w,h,l],[.74*w,h,l],[w,h,.66*l],[w,h,-.39*l],[.63*w,h,-.8*l],
      [0,h,-l],[-.63*w,h,-.8*l],[-w,h,-.39*l],[-w,h,.66*l]];
  }
  f.band(side,section(.71,0),section(.97,deck*.53));
  f.band(enamel,section(.97,deck*.53),section(1,deck*.91));
  f.band(f.colors.trim,section(1,deck*.91),section(1,deck));
  f.facet(top,section(1,deck));
  // Peaked gunwales expose the inside of the open boats from both diagonals.
  const lip = deck + .029;
  const rail = top === oak || top === timber || f.nation === "determia" ? wood : silver;
  f.band(rail,section(1,deck),section(1,lip));
  f.band(rail,section(.85,lip),section(.85,deck));
  f.band(f.colors.trim,section(1,lip),section(.85,lip));
  if (width > .2) {
    // Mooring posts, planks in the open bow and inset bronze side lights.
    for (const s of sides) {
      f.drum(rail,s*width*.318,lip+.003,length*.431,.033,.044);
      f.drum(gilt,s*width*.318,lip+.022,length*.431,.041,.009);
      for (const u of [-.1,.006,.112,.218]) {
        f.bead(gilt,s*(width*.5-.004),deck*.716,u*length,.016,.036,.036);
        f.bead(ink,s*width*.5,deck*.716,u*length,.011,.021,.023);
      }
    }
    if (top === oak || top === timber) {
      for (let j=0;j<5;j++) {
        const z = -.032-j*.079;
        f.block(wood,0,deck+.001,z*length,width*(j===4 ? .46 : j===3 ? .586 : .78),.005,.009);
      }
    }
  }
}

function raft(f: Figure) {
  const width = f.paired ? 3 : 2;
  for (let i=-width;i<=width;i++) {
    const z = (f.paired ? .316 : .236) - Math.abs(i)*.009;
    f.rod(i%2 ? timber : wood,[i*.085,.048,z],[i*.085,.048,-z],.092);
    f.rod(oak,[i*.085,.048,-z],[i*.085,.048,-z-.006],.071);
  }
  for (const s of sides) {
    const edge = f.paired ? .265 : .181;
    f.rod(ink,[-edge-.025,.089,s*.16],[edge+.025,.089,s*.16],.033);
    f.rod(enamel,[s*edge,.095,-.169],[s*edge,.095,.177],.039);
    for (const end of sides) {
      f.drum(gilt,s*edge,.098,end*.161,.044,.051);
      f.bead(glint,s*edge,.122,end*.161,.027,.015);
    }
  }
  deckhand(f,"raft",-.06,.017,.52);
  const mast = f.paired ? .224 : .163;
  f.at([f.facing === "left" ? -mast : mast,0,0],() => signal(f,f.paired ? .258 : .194,.085,.359,.89));
}

function dinghy(f: Figure) {
  hull(f,f.paired ? .465 : .358,f.paired ? .666 : .537,.113,timber,wood);
  f.block(oak,0,.135,0,.329,.023,.113);
  f.block(oak,0,.131,-.139,.249,.023,.055);
  for (const s of sides) {
    f.rod(gilt,[s*.07,.193,-.062],[s*.277,.058,.135],.028);
    f.rod(oak,[s*.265,.061,.121],[s*.323,.029,.20],.059,6);
  }
  deckhand(f,"dinghy",-.027,.043,.52);
  f.at([f.facing === "left" ? -.137 : .137,0,0],() => signal(f,.221,.109,.384,.87));
}

// Rounded outward belly and a shallow dip between the ends of the sail.
// Use two winding orders so both headings keep the same crest and stripe.
function canvas(f: Figure, color: Paint, size: number, stripe: Paint) {
  const reef = (t: number, r: number): Point => [
    size*((.212*(1-t*t)*(1+.82*r)+.029*t)*(1-r)), size*(r-.063*(1-r)*(1-t*t)), size*t*(1-r)*.49,
  ];
  const cloth = (paint: Paint, heights: number[]) => {
    const rows = heights.map(h => Array.from({ length: 13 }, (_,i) => reef(i/6-1,h)));
    f.panel(paint, rows);
    f.panel(paint, rows.reverse());
  };
  cloth(stripe,[0,.08,.151]);
  cloth(color,[.151,.32,.53,.71,.86,.98]);
  for (const s of sides) f.rod(gilt,reef(s,0),reef(s,.98),.009,5);
}

function sailing(f: Figure, pirate: boolean) {
  hull(f,pirate ? .334 : .309,pirate ? .607 : .756,.143,oak,timber);
  f.block(timber,0,.172,.198,.273,.081,.152);
  f.block(enamel,0,.22,.199,.288,.023,.162);
  for (const s of sides) {
    f.block(gilt,s*.124,.231,.205,.021,.021,.138);
    if (f.nation !== "determia" || pirate)
      f.rod(timber,[s*.123,.17,.152],[0,pirate ? .547 : .648,.04],.011,5);
  }
  if (pirate) {
    if (f.nation === "determia") determia.sternLights(f);
    signal(f,.013,.12,.671,.92);
    f.rod(wood,[-.171,.571,.041],[.171,.571,.041],.028);
    // The black sail has a flared lower edge and a crossed ivory device.
    for (const s of sides) {
      const rows = [
        [[0,.233,-.099],[s*.109,.22,-.081],[s*.199,.213,-.043]],
        [[0,.377,-.068],[s*.104,.367,-.051],[s*.193,.35,-.025]],
        [[0,.457,-.034],[s*.102,.449,-.022],[s*.183,.436,.006]],
        [[0,.567,.04],[s*.096,.567,.04],[s*.169,.567,.04]],
      ] as Point[][];
      f.panel(ink,rows);
      f.panel(ink,rows.slice().reverse());
      f.rod(pearl,[s*.089,.313,-.094],[-s*.09,.489,-.025],.031,6);
      f.rod(enamel,rows[0][0],rows[0][1],.037,6);
      f.rod(enamel,rows[0][1],rows[0][2],.037,6);
      f.bead(gilt,s*.17,.571,.041,.042);
    }
    f.bead(pearl,0,.419,-.078,.101,.086,.049);
  } else {
    signal(f,.037,.123,.758,.91);
    f.rod(wood,[0,.237,-.402],[0,.661,.038],.012);
    if (f.nation !== "determia") f.rod(wood,[0,.658,.038],[0,.295,.331],.016);
    f.rod(wood,[0,.166,-.219],[0,.218,-.429],.029);
    f.at([0,.221,-.196],() => canvas(f,pearl,.432,enamel),[.22,0,0]);
    if (f.nation === "determia") determia.surveyBoat(f);
    else f.at([0,.277,.123],() => canvas(f,enamel,.426,pearl),[-.11,0,0]);
    if (f.nation === "rina") {
      // Two high stabilising outriggers distinguish the island survey fleet.
      for (const s of sides) {
        f.rod(gilt,[0,.138,.144],[s*.212,.081,.144],.031);
        f.rod(gilt,[0,.138,-.115],[s*.212,.081,-.115],.031);
        f.rod(pearl,[s*.212,.081,-.185],[s*.212,.081,.213],.059);
        f.rod(enamel,[s*.212,.081,-.185],[s*.212,.163,-.27],.047);
      }
    }
  }
}

function rammer(f: Figure) {
  for (const lane of [-1,0,1]) {
    f.at([lane*.214,0,lane ? .117 : -.109],() => {
      hull(f,.179,.479,.088,enamel);
      if (f.nation === "determia") determia.launch(f);
      else {
        f.block(silver,0,.117,.039,.122,.059,.146);
        f.block(ink,0,.158,.034,.095,.027,.114);
        f.block(enamel,0,.184,.044,.081,.032,.082);
        f.block(silver,0,.159,-.026,.074,.016,.018);
        f.drum(gilt,0,.201,.048,.032,.019);
      }
      for (const s of sides) f.rod(f.colors.trim,[s*.051,.1,-.09],[0,.1,-.139],.012);
      f.at([0,.046,-.135], () => {
        f.loft(gilt,[[0,.034,.032],[.069,.042,.032],[.119,.005,.01]],6);
        f.drum(iron,0,.025,0,.077,.024,.068,6);
      },[-Math.PI/2,0,0]);
    });
  }
  signal(f,f.nation === "determia" ? -.126 : .014,.09,.284,.764);
}

// Both steel hulls stay inside the original berth. The high bow and the
// brighter deck edge frame the main gun even at the smallest board zoom.
const navy = "#1c2d4a", blueSteel = "#506784", deck = "#d49a60", oxide = "#cf3d2b";
const glass = "#122c46", windowBlue = "#77d6df";

function steelHull(f: Figure, heavy: boolean) {
  const half = heavy ? .242 : .144, bow = heavy ? .497 : .486;
  const top = heavy ? .23 : .121;
  function station(r: number, height: number): Point[] {
    const w = half * r, z = bow * r;
    const lift = height / top * (heavy ? .037 : .095);
    const cheek = (heavy ? .88 : .62)*w, stem = (heavy ? .54 : .268)*w;
    return [
      [-.63*w,height,z], [.63*w,height,z], [.95*w,height,.84*z],
      [w,height,.51*z], [w,height,-.35*z], [cheek,height+lift*.19,-.68*z],
      [stem,height+lift*.56,-.88*z], [0,height+lift,-z],
      [-stem,height+lift*.56,-.88*z], [-cheek,height+lift*.19,-.68*z],
      [-w,height,-.35*z], [-w,height,.51*z], [-.95*w,height,.84*z],
    ];
  }
  const keel = station(.91,0), belt = station(.96,heavy ? .042 : .025);
  const rail = station(.99,top-.064), lip = station(1,top-.018), edge = station(1,top);
  f.band(oxide,keel,belt);
  f.band(navy,belt,rail);
  f.band(enamel,rail,lip);
  f.band(pearl,lip,edge);
  const inner = station(.93,top);
  f.band(pearl,edge,inner);
  f.facet(oxide,keel.reverse());
  // Follow the sheer with short transverse planks. This keeps the highlights
  // symmetric across the bow from both camera-facing sides.
  const port = [inner[0], ...inner.slice(8).reverse()];
  for (let i=0; i+1<port.length; i++)
    f.facet(deck,[port[i],inner[i+1],inner[i+2],port[i+1]]);
  f.facet(deck,[port.at(-1)!,inner[6],inner[7]]);
  const winchZ = heavy ? -.397 : -.299;
  f.drum(navy,0,top+.024,winchZ,.069,.037);
  f.drum(gilt,0,top+.046,winchZ,.043,.013);
  // Brass hawse pipes at the bow, short casemate windows amidships.
  for (const side of sides) {
    const x = side*half;
    f.rod(iron,[0,top+.033,winchZ],[x*.32,top+(heavy ? .022 : .034),-bow*.799],.012,5);
    const hawse = x * (heavy ? .79 : .56);
    f.rod(gilt,[x*.35,top-.016,-bow*.76],[hawse,top-.016,-bow*.76],.047);
    f.rod(navy,[hawse,top-.016,-bow*.76],[hawse+side*.003,top-.016,-bow*.76],.027);
    for (const z of [-.117,-.036,.045,.126,.207]) {
      const y = top-.042;
      f.rod(navy,[x*.97,y,z],[x*1.01,y,z],.029,6);
    }
  }
  return top;
}

// The projectile and the barrel share the same local coordinates, before
// either board heading is applied by unitMotion.
export const gunboatMuzzle: Point = [0,.423,-.465];

function gunBarrel(f: Figure, base: Point, tip: Point, diameter: number) {
  f.along(base,tip,length => {
    function sleeve(paint: Paint, start: number, end: number, width: number) {
      f.drum(paint,0,length*(start+end)/2,0,width*diameter,length*(end-start));
    }
    sleeve(blueSteel,0,.33,1.28);
    sleeve(silver,.33,.8,1);
    sleeve(gilt,.74,.815,1.13);
    sleeve(navy,.815,.992,1.18);
    sleeve(ink,.985,1,.74);
  });
}

function battery(f: Figure, top: number, tier: "single" | "main" | "upper") {
  const twin = tier !== "single", upper = tier === "upper";
  const z = twin ? (upper ? -.089 : -.248) : -.083;
  const radius = twin ? (upper ? .138 : .17) : .097;
  const y = top + (upper ? .231 : .031);
  f.drum(navy,0,y,z,2*radius,.071);
  f.drum(gilt,0,y+.032,z,1.96*radius,.014);
  f.loft(enamel,[
    [y+.037,radius,.086,0,z],
    [y+.103,radius*.97,.091,0,z],
    [y+.139,radius*.77,.066,0,z+.014],
  ],"cut");
  f.loft(upper ? pearl : silver,[
    [y+.138,radius*.78,.067,0,z+.014],
    [y+.149,radius*.72,.061,0,z+.014],
  ],"cut");
  // A raised sighting hood across the rear of the turret.
  f.block(navy,0,y+.157,z+.042,radius*1.18,.028,.04);
  f.block(gilt,0,y+.173,z+.042,radius*.49,.014,.027);
  if (!twin) {
    gunBarrel(f,[0,y+.085,z-.055],gunboatMuzzle,.069);
    return;
  }
  for (const side of sides) {
    const x = side*(upper ? .076 : .096);
    gunBarrel(f,[x,y+.088,z-.042],[x,y+(upper ? .219 : .167),upper ? -.42 : -.478],upper ? .065 : .076);
  }
}

function funnel(f: Figure, z: number, y: number, h: number, raked = false) {
  f.at([0,y,z], () => {
    f.loft(blueSteel,[[0,.09,.075],[.057,.075,.056]]);
    f.drum(enamel,0,h*.5,0,.14,h,.107);
    f.drum(pearl,0,h-.053,0,.144,.021,.112);
    f.drum(navy,0,h-.022,0,.156,.048,.121);
    f.drum(blueSteel,0,h+.003,0,.132,.008,.099);
    f.drum("#0f1729",0,h+.008,0,.106,.005,.078);
  },[raked ? .36 : .082,0,0],raked ? 1 : 1.12);
}

function wheelhouse(f: Figure, y: number, z: number, width: number) {
  f.at([0,y,z], () => {
    f.block(pearl,0,0,0,width,.033,.157);
    f.block(glass,0,.044,0,width*.9,.074,.139);
    for (const s of sides) {
      f.block(windowBlue,s*width*.45,.047,-.018,.011,.033,.064);
      f.block(windowBlue,s*width*.202,.047,-.07,width*.272,.033,.009);
    }
    f.block(pearl,0,.09,0,width,.028,.16);
    f.block(enamel,0,.108,0,width*.926,.018,.149);
    f.at([0,.116,0],() => ports[f.nation].deckhouse(f),[0,0,0],.77);
  });
}

function gunboat(f: Figure) {
  const top = steelHull(f,false);
  battery(f,top,"single");
  // Set the bridge well aft to open a long, unbroken foredeck.
  f.loft(blueSteel,[[top,.113,.134,0,.169],[.218,.102,.129,0,.169]],"cut");
  f.block(enamel,0,.221,.177,.234,.044,.286);
  wheelhouse(f,.246,.089,.243);
  funnel(f,.244,.227,.22,true);
  for (const side of sides) {
    const x = side*.098;
    f.rod(navy,[x,.17,.1],[x,.17,.37],.027);
    f.rod(pearl,[x,.205,.126],[x,.205,.314],.052);
    f.rod(oxide,[x,.206,.207],[x,.206,.247],.058);
  }
  f.drum(navy,0,.164,.38,.108,.052);
  f.drum(gilt,0,.192,.38,.081,.021);
  signal(f,.091,.405,.585,1.02);
}

function dreadnought(f: Figure) {
  const top = steelHull(f,true);
  // A stepped barbette carries a superfiring pair of twin turrets forward.
  f.loft(blueSteel,[[top,.198,.268,0,.103],[.334,.195,.256,0,.103]],"cut");
  f.block(enamel,0,.351,.101,.411,.049,.526);
  f.block(pearl,0,.382,.106,.423,.024,.529);
  f.drum(navy,0,.409,-.085,.285,.083);
  battery(f,top,"main");
  battery(f,top,"upper");
  // The barbette, bridge and stacks form three steps up from the bow.
  f.block(blueSteel,0,.473,.026,.283,.164,.148);
  f.block(gilt,0,.54,.026,.331,.017,.17);
  f.loft(navy,[[.542,.135,.089,0,.026],[.638,.094,.068,0,.026]],"cut");
  wheelhouse(f,.634,.026,.341);
  for (const s of sides) {
    const x = s*.174;
    f.drum(navy,x,.423,.133,.098,.053);
    f.drum(enamel,x,.464,.133,.11,.059);
    f.drum(silver,x,.498,.133,.102,.013);
    f.rod(navy,[x,.467,.112],[s*.213,.506,-.036],.047);
    f.rod(gilt,[s*.206,.498,-.008],[s*.21,.502,-.024],.054);
    f.rod(pearl,[x,.408,.218],[x,.408,.324],.047);
    f.rod(oxide,[x,.408,.251],[x,.408,.282],.051);
    for (const z of [-.051,.056,.163,.27]) {
      f.rod(navy,[s*.173,.286,z],[s*.209,.286,z],.049);
      f.rod(silver,[s*.199,.286,z],[s*.216,.286,z],.031);
    }
    f.rod(iron,[s*.158,.395,.054],[0,.924,.026],.031);
    f.rod(pearl,[s*.144,.55,-.041],[s*.102,.736,-.019],.021);
  }
  funnel(f,.168,.385,.389);
  funnel(f,.346,.385,.34);
  // The long cross-arm above the bridge makes the director legible in profile.
  f.drum(navy,0,.886,.026,.16,.078);
  f.block(silver,0,.94,.026,.266,.065,.068);
  for (const s of sides) f.rod(navy,[s*.13,.94,.084],[s*.13,.94,-.039],.068);
  f.block(gilt,0,.978,.026,.081,.021,.058);
  signal(f,.026,.938,1.071,1.1);
}

export function fleetUnit(f: Figure, type: Vessel) {
  switch (type) {
    case "raft": return raft(f);
    case "dinghy": return dinghy(f);
    case "scout": return sailing(f,false);
    case "pirate": return sailing(f,true);
    case "rammer": return rammer(f);
    case "bomber": return gunboat(f);
    case "juggernaut": return dreadnought(f);
  }
}
