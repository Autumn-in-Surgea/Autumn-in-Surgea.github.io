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

function ironclad(f: Figure, dreadnought: boolean) {
  const w = dreadnought ? .407 : .295;
  const h = dreadnought ? .193 : .158;
  const steam = f.nation === "determia";
  hull(f,w,dreadnought ? .994 : .972,h,steam ? oak : iron,ink);
  const z = dreadnought ? -.084 : -.058;
  const y = h + (dreadnought ? .275 : .185);
  f.block(f.colors.shade,0,h+.047,.045,w*.801,.098,.425);
  f.block(enamel,0,h+.11,.045,w*.729,.042,.453);
  f.block(steam ? pearl : silver,0,(h + y)/2,z,w*.619,y-h,.149);
  f.block(ink,0,y-.026,z,w*.705,.043,.15);
  for (const s of sides) {
    for (const u of [-.044,0,.044])
      f.block(steam ? "#ecb667" : "#87d3f8",s*w*.353,y-.025,z+u,.013,.02,.029);
    for (const u of [-.08,-.026,.028,.082,.136,.19]) {
      if (steam) {
        f.bead(gilt,s*w*.403,h+.052,u,.017,.039,.039);
        f.bead(ink,s*w*.409,h+.052,u,.016,.024,.024);
      } else f.block(silver,s*w*.403,h+.052,u,.015,.024,.031);
    }
    f.block(silver,s*w*.304,h+.138,.16,.022,.021,.176);
    f.rod(iron,[s*w*.44,h+.03,.116],[s*w*.441,h+.038,.265],.016);
  }
  f.at([0,y,z],() => ports[f.nation].deckhouse(f));
  for (const stack of dreadnought ? [.064,.224] : [.123]) {
    f.at([0,h+.072,stack], () => {
      const height = dreadnought ? .326 : .271;
      f.drum(ink,0,height/2,0,.115,height,.127);
      f.drum(steam ? "#bb6331" : enamel,0,height-.095,0,.121,.101,.135);
      f.drum(gilt,0,height-.044,0,.124,.024,.139);
      f.drum(steam ? ink : silver,0,height-.008,0,.119,.021,.131);
      f.drum(ink,0,height+.004,0,.086,.009,.095);
    },[.245,0,0]);
  }
  for (const end of dreadnought ? [-1,1] : [-1]) {
    f.drum(f.colors.shade,0,h+.049,end*.288,w*.662,.098);
    f.block(enamel,0,h+.109,end*.288,w*.606,.062,.165);
    f.drum(silver,0,h+.142,end*.288,w*.269,.01);
    f.drum(f.colors.shade,0,h+.149,end*.288,w*.184,.009);
    for (const x of dreadnought ? [-.049,.049] : [0]) {
      f.rod(silver,[x,h+.09,end*.323],[x,h+.143,end*.462],.047);
      f.rod(gilt,[x,h+.121,end*.405],[x,h+.13,end*.427],.061);
      f.rod(iron,[x,h+.13,end*.427],[x,h+.143,end*.462],.055);
      f.rod(ink,[x,h+.143,end*.462],[x,h+.145,end*.468],.033);
    }
  }
  if (dreadnought) {
    for (const s of sides)
      f.rod(silver,[s*.112,h+.118,.122],[0,.706,-.053],.027);
    f.drum(iron,0,.719,-.062,.119,.035);
    signal(f,-.062,.578,.843,1.03);
  } else signal(f,-.061,.302,.605,.871);
}

export function fleetUnit(f: Figure, type: Vessel) {
  switch (type) {
    case "raft": return raft(f);
    case "dinghy": return dinghy(f);
    case "scout": return sailing(f,false);
    case "pirate": return sailing(f,true);
    case "rammer": return rammer(f);
    case "bomber": return ironclad(f,false);
    case "juggernaut": return ironclad(f,true);
  }
}
