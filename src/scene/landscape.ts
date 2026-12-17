import type { Resource, Tile } from "../game/types";
import type { NationId } from "../nations/types";
import { Miniature } from "./miniature";
import { orePigments } from "./provisions";
import { wildWheat } from "./wildWheat";

type Point = [number, number, number];
type Site = "forestEdge" | "forestShrine" | "quarry" | "ridge";
type LandscapePart = "developed" | "standing" | "removed" | "worked";

type Part = LandscapePart | "native";

// Keep the same cut of the hillside before, during and after construction.
export function terrainLayout(tile: Pick<Tile, "id" | "x" | "y">) {
  return Math.imul(tile.id ^ (tile.x * 313 + tile.y * 617), 0x9e3779b1) >>> 30;
}

export function siteLandscape(tile: Tile): Site | null {
  if (!tile.building || tile.cityId || tile.lighthouse) return null;
  if (tile.terrain === "forest") return tile.building === "forestTemple" ? "forestShrine" : "forestEdge";
  if (tile.terrain === "mountain") return tile.building === "mine" ? "quarry" : "ridge";
  return null;
}

export function resourceTurn(kind: Resource, tile: Tile) {
  return kind === "fruit" || kind === "starfish" ? terrainLayout(tile) * Math.PI / 2 : 0;
}

// Short rows of broad planes give the trees and ridges the same carved edge.
// The camera looks across the tile from (-x, +z), leaving that corner free
// for a single large resource or the front of the workshop.
const regions = {
  imperia:  { wood: ["#276158", "#348360", "#79a653", "#d68138", "#f6ba53"], stone: ["#657282", "#8795a3", "#b1b8ba", "#fcf5df"] },
  determia: { wood: ["#2c5265", "#33797b", "#6aaca8", "#c8e4dd", "#eef8f4"], stone: ["#526987", "#7092ae", "#a5c7db", "#f5fcff"] },
  nosta:    { wood: ["#52643e", "#768541", "#aec05f", "#d78731", "#f2c359"], stone: ["#786878", "#98878c", "#c2aea3", "#fcf0d7"] },
  ida:      { wood: ["#366850", "#668f43", "#a6be4d", "#df6740", "#ffac58"], stone: ["#925e51", "#bc7b5d", "#e9a372", "#ffd098"] },
  rina:     { wood: ["#235c5a", "#328367", "#68b471", "#91bd5a", "#b9d477"], stone: ["#416475", "#678989", "#9eb9aa", "#d1e3c2"] },
} satisfies Record<NationId, { wood: string[]; stone: string[] }>;

const bark = "#79513a";
const tau = 2 * Math.PI;

type Ring = [height: number, radius: number, ink: string];

// Split the hard shoulders of a profile into narrow bevels. At a distance
// keep the original edge, which reads the same without a subpixel highlight.
function canopy(m: Miniature, x: number, z: number, yaw: number, sides: number,
  layers: Ring[], bevel = 0) {
  const contour = !bevel ? layers : layers.flatMap((ring,i): Ring[] => {
    if (!i || i === layers.length-1) return [ring];
    const [h,r,c] = ring;
    const cut = ([y,w]: Ring): Ring => [h+(y-h)*bevel,r+(w-r)*bevel,c];
    return [cut(layers[i-1]),cut(layers[i+1])];
  });
  let last: Point[] = [];
  for (const [height, radius, ink] of contour) {
    const ring: Point[] = Array.from({length:sides}, (_,i) => {
      const a = yaw + i * tau / sides;
      return [x + Math.cos(a)*radius, height, z + Math.sin(a)*radius];
    });
    if (!last.length) m.face(ink, ring);
    else for (let i = 0; i < sides; i++) {
      const j = (i+1) % sides;
      m.face(ink, [last[i], ring[i], ring[j], last[j]]);
    }
    last = ring;
  }
  m.face(layers.at(-1)![2], last.reverse());
}

function tree(m: Miniature, region: NationId, x: number, z: number, s: number,
  yaw: number, accent: boolean, simple: boolean) {
  const c = regions[region].wood;
  const sides = simple ? 5 : 9;
  const bevel = simple ? 0 : .145;
  const trunk = (height: number) => {
    if (simple) m.part("octagon", bark, x, height*s/2, z, .079*s, height*s, .079*s);
    else canopy(m,x,z,yaw,7,[
      [0,.072*s,"#684638"], [.042*s,.051*s,"#684638"], [.087*s,.041*s,bark],
      [.164*s,.037*s,bark], [height*s,.046*s,"#734730"],
    ]);
  };
  if (region === "ida" && !accent) {
    const h = .391*s;
    m.beam(bark, [x-.031*s,0,z], [x,h,z], .052*s);
    if (!simple) {
      for (const k of [0,.29,.57,.81])
        m.part("hip",bark,x-.031*s*(1-k),h*(k+.112),z,.084*s,h*.236,.078*s,.03,0,-.08);
    }
    for (let i=0; i<6; i++) {
      const a = yaw + i*tau/6;
      const p = (r: number, y: number, w=0): Point =>
        [x+s*(r*Math.cos(a)-w*Math.sin(a)), h+y*s, z+s*(r*Math.sin(a)+w*Math.cos(a))];
      const tip = p(.234, -.039+.061*(i%2)), center = p(.1, .082+.043*(i%2));
      for (const d of [-1,1]) {
        const edge = p(.107,.032+.043*(i%2),d*.076);
        const tipFold = p(.171,.056+.056*(i%2));
        const side = p(.178,.009+.053*(i%2),d*.048);
        const faces = simple ? [[p(0,0),center,edge], [center,tip,edge]] :
          [[p(0,0),center,edge], [center,tipFold,edge], [tipFold,side,edge], [tipFold,tip,side]];
        for (const face of faces) {
          m.face(c[d > 0 ? 1 : 2], d < 0 ? face : face.reverse());
          m.face(c[0], face.reverse());
        }
      }
    }
    m.part("crystal", c[2], x,h+.07*s,z,.1*s,.21*s,.1*s);
  } else if (region === "rina") {
    trunk(.48);
    const [lo,hi] = accent ? [c[2],c[3]] : [c[0],c[1]];
    for (const d of [0,1]) {
      const y = (.32+.145*d)*s, r = (.217-.055*d)*s;
      canopy(m, x+(d ? .036 : -.019)*s, z, yaw+.55*d, sides, [
        [y-.094*s, r*.62,lo], [y-.045*s,r,lo], [y+.032*s,r*.87,d ? hi : lo],
        [y+.091*s,r*.46,d ? (accent ? c[4] : c[2]) : hi],
      ],bevel);
    }
  } else if (accent || region === "nosta") {
    trunk(.31);
    const [lo,hi] = accent ? [c[3],c[4]] : [c[1],c[2]];
    const r = (region === "nosta" ? .194 : .224)*s;
    canopy(m,x,z,yaw,sides,[
      [.188*s,.45*r,lo], [.271*s,.96*r,lo], [.409*s,.945*r,lo], [.526*s,.65*r,hi], [.583*s,.28*r,hi],
    ],bevel);
  } else {
    trunk(.26);
    canopy(m,x,z,yaw,sides,[
      [.18*s,.118*s,c[0]], [.249*s,.205*s,c[0]], [.45*s,.056*s,c[1]],
    ],bevel);
    canopy(m,x,z,yaw+.24,sides,[
      [.31*s,.14*s,c[0]], [.344*s,.169*s,c[0]], [.637*s,.012*s,c[region === "determia" ? 3 : 2]],
    ],bevel);
  }
}

function forest(m: Miniature, region: NationId, simple: boolean, layout: number, part: Part) {
  // Keep three silhouettes apart even at the distant zoom. A front-side
  // sapling is cleared during construction, opening the view of the building.
  const sizes = [[.85,1,.81],[.97,.855,.7],[.74,.98,.91],[.82,1.02,.9]][layout];
  const slots = [[-.206,-.195],[.208,-.153],[.236,.173]];
  for (const [i,[x,z]] of slots.entries()) {
    const cut = i === 2;
    if (part === "native" || (cut ? part === "removed" : part === "standing" || part === "developed")) {
      tree(m,region,x,z,sizes[i],.4*i+layout*.73,i === [1,0,2,1][layout],simple);
    } else if (cut && (part === "worked" || part === "developed")) {
      m.part("octagon",bark,x,.029,z,.087,.058,.087);
      if (!simple) m.part("octagon","#eac587",x,.058,z,.069,.005,.069);
    }
  }
}

function ridge(m: Miniature, region: NationId, simple: boolean, layout: number, part: Part) {
  const stone = regions[region].stone;
  const table = region === "rina" || region === "ida";
  function peak(x: number,z: number,r: number,h: number,lean: number,low=false) {
    const sides = simple ? 5 : 9;
    const edge = table ? .46 : .066;
    const ring = (y: number, jag=0, overhang=0): Point[] => Array.from({length:sides},(_,i) => {
      const a = (i+.12*layout)*tau/sides;
      const drift = simple ? 0 : Math.cos(i*2.3+layout);
      const t = y+jag*((i%2 ? .72 : -1)+.21*drift);
      const w = r*(1-t*(1-edge)+overhang+.065*drift*(1-t));
      return [x+w*Math.cos(a)+lean*t, h*t, z+.93*w*Math.sin(a)-.029*t];
    });
    let previous = ring(0);
    const rise = (points: Point[], hue?: string) => {
      for (let i=0; i<sides; i++) {
        const j=(i+1)%sides;
        const ink = hue ?? stone[i > sides/2 ? 0 : 1];
        m.face(ink, [previous[i],points[i],points[j],previous[j]]);
      }
      previous = points;
    };
    if (!simple) rise(ring(.157,.046,.036));
    if (!low) {
      // Separate the snow from the underlying rock by a projecting lip.
      // Warm mesas use the same lip for a shallow cap of pale sediment.
      const y = table ? .72 : region === "determia" ? .48 : .64;
      const jag = table ? .033 : .093;
      const cap = stone[table ? 2 : 3];
      rise(ring(y, jag));
      if (!simple) {
        rise(ring(y+.024,jag,.044),stone[2]);
        rise(ring(.947,.013,.028),cap);
      }
      rise(ring(1),cap);
    } else {
      if (!simple) rise(ring(.83, .09, .053));
      rise(ring(1));
    }
    m.face(stone[low ? 2 : 3],previous.reverse());
  }
  if (part === "native" || part === "standing" || part === "developed") {
    const [a,b] = [[.52,.32],[.36,.53],[.49,.37],[.38,.495]][layout];
    peak(-.134,-.141,.304,a,.063);
    peak(.202,-.087,.246,b,.019);
    if (!simple) {
      // Two outcrops follow the front edge of the massif, clear of the mine.
      for (const [x,z,r,h] of [[-.355,.046,.094,.127],[-.299,.119,.067,.068],[.308,.074,.09,.082]])
        canopy(m,x,z,layout*.51+x,5,[
          [0,r,stone[1]], [.61*h,r*.72,stone[1]], [h,r*.4,stone[2]],
        ]);
    }
  }
  if (part === "native" || part === "removed") peak(-.126,.105,.166,.171,.036,true);
}

export function grove(simple: boolean, layout=0, region: NationId="imperia") {
  const m = new Miniature();
  forest(m,region,simple,layout,"native");
  return m.finish();
}

export function mountain(simple: boolean, layout=0, region: NationId="imperia") {
  const m = new Miniature();
  ridge(m,region,simple,layout,"native");
  return m.finish();
}

export function developedLandscape(site: Site, simple: boolean, part: Part="developed",
  layout=0, region: NationId="imperia") {
  const m = new Miniature();
  if (site === "forestEdge" || site === "forestShrine") forest(m,region,simple,layout,part);
  else ridge(m,region,simple,layout,part);
  return m.finish();
}

// Resources use one compact motif each, with a warmer accent than the terrain.
// The produce is the same in each country so a horizon of tiles reads as a map.
function leafBlade(m: Miniature, at: Point, yaw: number, length: number,
  width: number, lift: number, paint: string) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const p = (t: number, v: number, fold: number): Point => [
    at[0]+c*length*t+s*width*v, at[1]+lift*t+fold*width, at[2]-s*length*t+c*width*v,
  ];
  const tip = p(1,0,0), spine = p(.48,0,.275);
  for (const d of [-1,1]) {
    const a = p(.33,d*.45,.06), b = p(.64,d*.37,.14);
    for (const triangle of [[at,spine,a],[spine,b,a],[spine,tip,b]]) {
      m.face(paint, d>0 ? triangle.reverse() : triangle);
      m.face("#235f44",triangle.reverse());
    }
  }
}

function orchard(m: Miniature, simple: boolean) {
  const leaf = "#37814a";
  for (const [x,z,s,color] of [[-.114,.031,1,"#de4626"], [.129,-.016,.79,"#ef8227"]] as const) {
    const d = Math.sign(x), h = .214*s;
    m.part("octagon",bark,x,h+.023,z,.024,.088*s,.026,0,0,d*.18);
    if (simple) {
      m.part("foliage",color,x,h*.57,z,.302*s,h*1.09,.303*s);
      m.part("gem",leaf,x-.038*d,.024,z+.087,.268*s,.068,.224*s,0,.21*d);
      m.part("gem","#64a142",x+.06*d,.052,z-.113,.179*s,.075,.293*s,-.24,-.57*d);
      m.part("gem","#215f41",x+.044*d,h+.016,z-.022,.178*s,.039,.108*s,0,.34*d,.32*d);
      continue;
    }
    // A persimmon has broad shoulders and a shallow dimple under its calyx.
    const blush = d<0 ? "#f26027" : "#f39a30";
    canopy(m,x,z,.41*d,12,[
      [.01*h,.059*s,color], [.18*h,.117*s,color], [.46*h,.146*s,color],
      [.706*h,.153*s,color], [.883*h,.142*s,color], [1.037*h,.109*s,blush],
      [1.075*h,.078*s,blush],[1.015*h,.035*s,color],
    ]);
    const angle = d<0 ? Math.PI : 0;
    leafBlade(m,[x,.025,z],angle+d*1.12,s*.267,s*.164,.053,"#64a142");
    leafBlade(m,[x,.019,z],angle-d*.89,s*.229,s*.189,.029,leaf);
    for (let i=0; i<4; i++)
      leafBlade(m,[x,h*1.04,z],angle+i*Math.PI/2+.362*d,
        (i===0 ? .137 : .094)*s,.08*s,i===0 ? .044 : 0,i%2 ? leaf : "#215f41");
    m.part("gem","#ffd788",x-.086*s,h*.951,z+.083*s,.062*s,.017,.037*s,.478,.786,.537);
  }
}

// The two outer seams stay in place when the middle of the vein is excavated.
export function oreVein(m: Miniature,simple: boolean,section?: "remaining" | "extracted") {
  for (const [x,z,h,w,a] of [[-.239,.213,.194,.152,.46],[-.094,.251,.298,.182,-.09],[.113,.307,.179,.135,-.56]]) {
    const center = h > .2;
    if (section && center !== (section === "extracted")) continue;
    if (simple) m.part("crown","#534b57",x,.046,z,w*1.53,.097,w*1.22);
    else canopy(m,x,z,.44+a,7,[
      [0,w*.64,"#443f50"], [.038,w*.745,"#534b57"], [.083,w*.598,"#68555a"], [.1,w*.31,"#89706b"],
    ]);
    const sin = Math.sin(a), cos = Math.cos(a);
    const p = (d:number,y:number,v:number): Point => [x+d*cos-y*sin, .04+y*cos+d*sin, z+v];
    const count = simple ? 5 : 6;
    const row = (r:number,t:number,v:number) => Array.from({length:count},(_,i) =>
      p(Math.cos(i*tau/count)*w*r,h*t,h*v+Math.sin(i*tau/count)*w*r));
    const foot = row(.468,0,0), rim = row(.52,.765,.155);
    const cut = row(.461,.828,.16), table = row(.186,.98,.183);
    for (let i=0;i<count;i++) {
      const j = (i+1)%count;
      m.face(i===1 ? orePigments.sun : orePigments.gold,[foot[i],rim[i],rim[j],foot[j]]);
      const face = i===2 ? orePigments.highlight : orePigments.glint;
      if (simple) m.face(face,[rim[i],p(.012,h,.185*h),rim[j]]);
      else {
        m.face(orePigments.sun,[rim[i],cut[i],cut[j],rim[j]]);
        m.face(face,[cut[i],table[i],table[j],cut[j]]);
      }
    }
    if (!simple) m.face(orePigments.highlight,table.reverse());
    if (!simple && center)
      m.part("gem","#fffad4",x-.052,.207,z+.09,.032,.079,.022,.17,0,.1);
  }
}

// A single stag stands in the foreground clearing. The antlers project
// against the canopy, the legs and lighter muzzle against the ground.
function stag(m: Miniature, simple: boolean) {
  const coat="#ba5c2c", hoof="#533731", cream="#ffdfac", yaw=-.47;
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const p=(x:number,y:number,z:number): Point => [-.14+x*c+z*s,y,.205+z*c-x*s];
  const round = simple ? "crown" : "foliage";
  m.part(round,coat,...p(.029,.147,0),.291,.153,.151,0,yaw);
  m.part("crown",cream,...p(.023,.104,0),.21,.079,.123,0,yaw);
  m.part("gem",cream,...p(.182,.195,0),.092,.048,.064,0,yaw,.5);
  m.part(round,coat,...p(-.079,.207,0),.109,.205,.109,0,yaw,.35);
  m.part("crown",cream,...p(-.117,.21,0),.056,.121,.089,0,yaw,.33);
  m.part(round,"#dc8040",...p(-.124,.269,0),.162,.128,.125,0,yaw);
  m.part(round,cream,...p(-.183,.255,0),.117,.082,.099,0,yaw);
  m.part("crown",hoof,...p(-.237,.259,0),.045,.044,.057,0,yaw);
  for (const d of [-1,1]) {
    for (const leg of [-1,1]) {
      const x = .026+leg*.083, foot = x+leg*d*.027;
      if (simple) m.beam(coat,p(x,.153,.039*d),p(foot,.014,.051*d),.033);
      else {
        const knee = p(x+.013*leg,.073,.045*d);
        m.part("crystal",coat,...p(x,.122,d*.043),.064,.11,.051,0,yaw);
        m.beam(coat,p(x,.129,.043*d),knee,.032);
        m.beam("#8d4529",knee,p(foot,.018,.051*d),.022);
      }
      m.part("octagon",hoof,...p(foot,.014,.051*d),.04,.03,.042);
    }
    m.part("gem",coat,...p(-.069,.31,d*.065),.079,.121,.045,.44*d,yaw,-.71);
    m.part("crown","#342a30",...p(-.156,.284,d*.052),.032,.04,.021,0,yaw);
    if (!simple) {
      m.part("gem",cream,...p(-.067,.312,d*.076),.045,.068,.038,.44*d,yaw,-.71);
      m.part("crown","#fffdf0",...p(-.161,.293,d*.063),.013,.014,.012);
      for (const x of [-.018,.03,.079]) m.part("gem",cream,...p(x,.19,d*.061),.031,.027,.03);
    }
    const root=p(-.116,.304,d*.032), fork=p(-.113,.364,d*.071);
    m.beam(hoof,root,fork,.023);
    m.beam(hoof,fork,p(-.069,.419,d*.093),.021);
    m.beam(hoof,fork,p(-.142,.411,d*.092),.018);
    if (!simple) m.beam(hoof,p(-.091,.39,d*.082),p(-.057,.389,d*.106),.014);
  }
}

function koi(m: Miniature, simple: boolean) {
  for (const [x,z,scale,yaw] of [[.064,-.133,1,-.44],[-.101,.174,.74,-.21]]) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const p = (u: number,y: number,v: number): Point => [x+scale*(u*c+v*s), y*scale, z+scale*(v*c-u*s)];
    const body = simple ? "crown" : "foliage";
    m.part(body,"#eff6ec",...p(-.032,.068,0),.38*scale,.139*scale,.195*scale,0,yaw);
    m.part(body,"#2778a1",...p(.004,.091,0),.305*scale,.129*scale,.158*scale,0,yaw);
    m.part("gem","#ff9349",...p(.03,.15,0),.164*scale,.091*scale,.064*scale,0,yaw);
    for (const d of [-1,1]) {
      m.part("gem","#ed7244",...p(.179,.062,d*.04),.208*scale,.095*scale,.123*scale,0,yaw-d*.57);
      m.part("crown","#1d3749",...p(-.147,.097,d*.064),.044*scale,.045*scale,.029*scale,0,yaw);
      if (!simple) {
        m.part("gem","#ffc068",...p(-.02,.059,d*.106),.126*scale,.041*scale,.096*scale,0,yaw-d*.54);
        m.part("gem","#ffaf54",...p(.185,.083,d*.048),.133*scale,.051*scale,.069*scale,0,yaw-d*.57);
        m.part("gem","#fffbd8",...p(-.153,.109,d*.075),.017*scale,.017*scale,.015*scale);
        m.part("crystal","#f5b352",...p(-.102,.084,d*.081),.031*scale,.067*scale,.021*scale,0,yaw,.21);
      }
    }
  }
}

function seaStar(m: Miniature, simple: boolean) {
  const p=(a:number,r:number,y:number): Point => [Math.cos(a)*r,y,Math.sin(a)*r];
  for (let i=0; i<5; i++) {
    const a = i*tau/5+.275;
    const tip=p(a,.322,.038), ridge=p(a,.13,.103), center:Point=[0,.128,0];
    for (const d of [-1,1]) {
      const b = a+d*tau/10;
      const joint=p(b,.132,.029), root=p(b,.129,.003), end = p(a,.317,.004);
      const paint = d > 0 ? "#f3793c" : "#ffae50";
      const face = (ink: string,...points: Point[]) => m.face(ink,d===1 ? points.reverse() : points);
      face(paint,center,ridge,joint);
      if (simple) {
        face(paint,ridge,tip,joint);
        face("#be4937",tip,end,root,joint);
      } else {
        // A raised spine falls away into the curved arms and a darker rim.
        const shoulder = p(a+d*.211,.21,.047), foot = p(a+d*.211,.21,.006);
        const spine = p(a,.223,.078), nose = p(a+d*.07,.298,.033);
        const base = p(a+d*.065,.298,.009);
        face(paint,ridge,spine,shoulder,joint);
        face(paint,spine,tip,nose,shoulder);
        face("#e55f37",shoulder,foot,root,joint);
        face("#df4d34",nose,base,foot,shoulder);
        face("#e55f37",tip,end,base,nose);
        m.part("gem","#ffcf6d",...p(a+d*.099,.184,.086),.026,.018,.024);
      }
    }
    if (!simple) m.part("crown","#ffed9f",...p(a,.139,.104),.041,.027,.041);
  }
  if (simple) m.part("octagon","#ffce63",0,.118,0,.12,.046,.12);
  else canopy(m,0,0,.275,10,[
    [.108,.077,"#ed7f35"], [.125,.07,"#f9af4f"], [.145,.045,"#ffce63"], [.148,.022,"#ffe398"],
  ]);
}

export function mineSeams(section: "remaining" | "extracted", simple=false) {
  const m = new Miniature();
  oreVein(m,simple,section);
  return m.finish();
}

export function resourceModel(kind: Resource, simple=false) {
  const m = new Miniature();
  switch(kind) {
    case "fruit": orchard(m,simple); m.scaleFrom(0,1.23); break;
    case "crop": return wildWheat(simple);
    case "ore": oreVein(m,simple); break;
    case "animal": stag(m,simple); m.scaleFrom(0,1.11); break;
    case "fish": koi(m,simple); break;
    case "starfish": seaStar(m,simple); break;
  }
  return m.finish();
}
