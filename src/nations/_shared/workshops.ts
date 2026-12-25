import { facilitySize, type BuildingVisualTier as Tier } from "../../scene/buildingVisualTier";
import { Miniature } from "../../scene/miniature";
import { type Shop, type Point, type XY, ink, iron, brass, cream, walnut, cedar, maple, front, sides, pin, cut } from "./facilityKit";

const axleY = .397, axleZ = .185;
export function windmillHub(tier: Tier): Point {
  const s = facilitySize(tier);
  return [axleZ*s*Math.sin(front),axleY*s,axleZ*s*Math.cos(front)];
}

function sails(m: Miniature, y: number, z: number, simple: boolean) {
  for (let i=0;i<4;i++) {
    const a = .571+i*Math.PI/2, c = Math.cos(a), s = Math.sin(a);
    const blade = (r: number, t: number): XY => [r*c-t*s, y+r*s+t*c];
    const outline = (pad: number): XY[] => [
      blade(.069+pad,-.025+pad),blade(.357-pad,-.025+pad),
      blade(.357-pad,.115-pad),blade(.11+pad,.065-pad),
    ];
    cut(m,walnut,walnut,outline(0),z,.034);
    cut(m,cream,brass,outline(.012),z+.02,.01);
    m.box(cedar,...blade(.177,-.022),z+.019,.359,.022,.022,0,0,a);
    if (!simple) for (const r of [.196,.283]) {
      m.box("#d08f40",...blade(r,.035),z+.026,.01,r*.18+.035,.005,0,0,a);
    }
  }
}

export function windmillRotor(tier: Tier) {
  const m = new Miniature();
  sails(m,0,0,false);
  const s = facilitySize(tier);
  return m.finish().rotateY(front).scale(s,s,s);
}

function mill(site: Shop, split: boolean) {
  const {m, tier, simple} = site;
  const blue = "#2776b4", shadow = "#24426a";
  m.part("octagon",shadow,0,.037,-.075,.464,.074,.464);
  m.part("octagon",cream,0,.167,-.075,.402,.246,.402);
  m.part("octagon",cream,0,.345,-.075,.344,.146,.344);
  m.part("octagon",walnut,0,.286,-.075,.426,.042,.426);
  m.part("octagon",shadow,0,.44,-.075,.411,.052,.411);
  m.part("spire",blue,0,.56,-.075,.431,.216,.431);
  m.part("octagon",walnut,0,.099,.111,.095,.15,.060);
  m.part("drum",ink,0,axleY,.135,.122,.146,.122,Math.PI/2);
  if (!split) sails(m, axleY, axleZ, simple);
  pin(site,0,axleY,axleZ+.048,.125);
  if (!simple) for (const side of sides) {
    m.box(shadow,side*.141,.198,.068,.041,.068,.022,0,side*.79);
  }
  if (tier >= 2) m.part("octagon",brass,0,.301,-.075,.432,.017,.432);
  if (tier >= 3) m.part("crown",brass,0,.664,-.075,.065,.07,.065);
}

// The disc and teeth share one centre. A log running through the feed bed
// makes the cut end visible beside the blade even at the smallest tier.
function saw(site: Shop) {
  const {m, tier, simple} = site;
  const teal = "#108878", steel = "#c9deea", edge = "#f0fcff";
  m.part("bevel",ink,0,.059,0,.702,.118,.393);
  m.part("bevel",teal,0,.128,0,.744,.137,.409);
  m.box(walnut,0,.203,0,.797,.06,.445);
  m.box(maple,0,.237,0,.798,.022,.443);
  m.box(walnut,-.075,.249,-.039,.59,.008,.105);
  const cx = -.075, cy = .329;
  const at = (i: number,r: number): XY => {
    const a = i*Math.PI/7;
    return [cx+r*Math.cos(a),cy+r*Math.sin(a)];
  };
  m.part("disc",iron,cx,cy,-.039,.482,.063,.482,Math.PI/2);
  for (let i=0;i<14;i++) {
    cut(m,edge,"#637591",[at(i,.207),at(i+.2,.308),at(i+1,.239)],-.039,.06);
  }
  m.part("disc",steel,cx,cy,-.005,.446,.014,.446,Math.PI/2);
  if (!simple) for (const i of [1,3,5]) {
    m.part("octagon",iron,...at(i+.5,.168),.003,.033,.012,.033,Math.PI/2);
  }
  m.part("drum",iron,cx,cy,.013,.218,.036,.218,Math.PI/2);
  pin(site,cx,cy,.042,.149);
  const log = (x: number,y: number,z: number,r: number) => {
    m.part("drum",cedar,x,y,z-.285,r,.57,r,Math.PI/2);
    m.part("drum",maple,x,y,z,r*.81,.011,r*.81,Math.PI/2);
    if (!simple) {
      m.part("octagon",cedar,x,y,z+.007,r*.46,.006,r*.46,Math.PI/2);
      m.part("octagon",maple,x,y,z+.011,r*.29,.005,r*.29,Math.PI/2);
    }
  };
  log(.273,.354,.318,.218);
  if (tier>=2) m.box(brass,0,.135,.207,.628,.025,.018);
  if (tier>=3) for (const side of sides) m.box(iron,.321*side,.135,.201,.05,.132,.034);
}

function factory(site: Shop) {
  const {m,tier,simple}=site;
  const brick="#b64a2c";
  m.box(ink,0,.027,0,.72,.054,.64);
  m.box(brick,0,.178,.08,.66,.25,.44);
  for(const x of [-.33,-.11,.11]) {
    cut(m,brick,iron,[[x,.30],[x+.22,.30],[x,.42]],.08,.44);
    m.box("#75bfcb",x-.003,.36,.08,.012,.105,.42);
    m.box(iron,x,.42,.08,.024,.026,.46);
    m.box(ink,x+.105,.167,.308,.142,.14,.018);
    if(!simple)m.box(tier===3?brass:"#a7d8d9",x+.105,.193,.32,.119,.058,.008);
  }
  const stack=(x:number,s:number)=>{
    const layer=(y:number,h:number,w:number,color:string)=>
      m.part("octagon",color,x,.054+y*s,-.216,w*s,h*s,w*s);
    layer(.293,.586,.17,brick);
    layer(.612,.052,.17,cream);
    layer(.676,.076,.17,brick);
    layer(.74,.054,.195,ink);
    if(!simple)layer(.77,.01,.122,iron);
  };
  stack(-.135,1);
  if(tier>=2)stack(.122,.82);
  m.box(iron,-.336,.158,.05,.02,.209,.18);
  if(tier===3) {
    for(const z of [-.11,.11])m.box(iron,-.453,.107,z,.025,.214,.025);
    m.box(iron,-.406,.233,0,.167,.038,.28);
    m.box(brass,-.49,.22,0,.014,.025,.28);
  }
  pin(site,-.224,.204,.329,.099);
}

export function workshop(site: Shop, id: "windmill" | "sawmill" | "factory", splitRotor: boolean) {
  let angle = front;
  switch (id) {
    case "windmill": mill(site,splitRotor); break;
    case "sawmill": saw(site); angle += .32; break;
    case "factory": factory(site); angle = 0; break;
  }
  const s = facilitySize(site.tier);
  return site.m.finish().rotateY(angle).scale(s,s,s);
}
