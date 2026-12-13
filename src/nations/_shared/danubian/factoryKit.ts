import type { Miniature } from "../../../scene/miniature";
import { bark, gilt, metal, pale, plank, sapwood, stone, type Site } from "./ruralKit";

export type Point = [number, number, number];
export const zinc = "#697f96", patina = "#367e7a", russet = "#ac5238", rope = "#734e39";
export const strut = "#465168";

// Spoked wheels leave the transmission visible through the rim. The shaft
// always runs along Z, with the painted hub on the exposed side of the machine.
export function flywheel(m: Miniature, x: number, y: number, z: number, r: number, rim = metal) {
  const ring = (i: number): Point => [x+r*Math.sin(i*Math.PI/6), y+r*Math.cos(i*Math.PI/6), z];
  for (let i = 0; i < 12; i++) {
    m.beam(rim,ring(i),ring(i+1),r*.196,r*.271);
    if (i % 2 === 0) m.beam(zinc,[x,y,z],ring(i),r*.116);
  }
  m.part("octagon",rim,x,y,z,.54*r,r*.44,.54*r,Math.PI/2);
  m.part("octagon",gilt,x,y,z+.257*r,.316*r,r*.117,.316*r,Math.PI/2);
}

export function gantry(m: Miniature, a: Point, b: Point, rise: number, bays: number, color = zinc) {
  const at = (i: number,h: number): Point => [
    a[0]+(b[0]-a[0])*i/bays, a[1]+(b[1]-a[1])*i/bays+rise*h, a[2]+(b[2]-a[2])*i/bays,
  ];
  for (const level of [0,1]) m.beam(color,at(0,level),at(bays,level),.014,.019);
  for (let i = 0; i < bays; i++) {
    m.beam(strut,at(i,0),at(i,1),.009);
    m.beam(color,at(i,i % 2),at(i+1,1-i % 2),.01);
  }
  m.beam(strut,at(bays,0),at(bays,1),.009);
}

export function handrail(m: Miniature, a: Point, b: Point, h = .07, posts = 4, paint = zinc) {
  for (let i = 0; i < posts; i++) {
    const t = i/(posts-1);
    m.box(paint,a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+h/2,a[2]+(b[2]-a[2])*t,.013,h,.013);
  }
  for (const height of [h*.4,h])
    m.beam(paint,[a[0],a[1]+height,a[2]],[b[0],b[1]+height,b[2]],.011);
}

export function ladder(m: Miniature, x: number, z: number, low: number, high: number) {
  for (const dx of [-.031,.031]) m.box(metal,x+dx,(low+high)/2,z,.011,high-low,.013);
  for (let y = low+.022; y < high; y += .037) m.box(zinc,x,y,z,.062,.009,.011);
}

// Wind a cable over a hoist or between mooring posts. Sag is in world units.
export function catenary(m: Miniature, a: Point, b: Point, sag: number, color = rope, gauge = .008) {
  const point = (t: number): Point => [
    a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t - 4*t*(1-t)*sag, a[2]+(b[2]-a[2])*t,
  ];
  for (let i = 0; i < 4; i++) m.beam(color,point(i*.25),point((i+1)*.25),gauge);
}

// An open service bay. The glass monitor faces the board, below a folded
// zinc skin with a lip, a gutter and overlapping standing seams.
export function serviceBay(site: Site, x: number, y: number, z: number, w: number, h: number, d: number) {
  const { m, coat, ridge, materials } = site;
  const eave = y+h*.717;
  for (const dx of [-w*.41,w*.41]) {
    for (const dz of [-d*.4,d*.4]) {
      m.box(ridge,x+dx,y+h*.362,z+dz,.019,h*.724,.019);
      m.box(stone,x+dx,y+.017,z+dz,.033,.034,.033);
      m.beam(strut,[x+dx,eave-.058,z+dz],[x+dx*.46,eave,z+dz],.012);
    }
    m.box(zinc,x+dx,eave,z,.023,.025,d*.941);
  }
  m.box(ridge,x,eave,z+.401*d,w*.933,.025,.021);
  m.box(materials.glass,x,y+h*.834,z+d*.372,w*.88,h*.157,.02);
  m.box(site.nation === "determia" ? materials.stone : patina,x,y+h*.899,z,w,.021,d,-Math.atan2(h*.159,d));
  m.box(coat,x,y+h*.972,z+d*.483,w,.037,.019);
  for (const dx of [-.42,-.14,.14,.42]) {
    m.box(pale,x+w*dx,y+h*.834,z+d*.39,.012,h*.171,.009);
    m.beam(zinc,[x+w*dx,y+h*.82+.012,z-d*.48],[x+w*dx,y+h*.977+.012,z+d*.48],.011);
  }
}

// Bundled cargo has a hoisting hook, iron corner braces and a stamped paper manifest.
export function cargoStraps(m: Miniature, x: number, y: number, z: number, s: number) {
  for (const side of [-1,1]) {
    m.box(strut,x,y+s*(.4+side*.282),z+s*.458,s*.931,s*.079,s*.035);
    m.box(bark,x-s*.503,y+s*(.4+side*.276),z,s*.038,s*.091,s*.856);
    m.box(strut,x+side*s*.327,y+s*.827,z,s*.044,s*.025,s*.861);
  }
  m.beam(sapwood,[x-.497*s,y+.126*s,z-.35*s],[x-.497*s,y+.694*s,z+.35*s],s*.097);
  m.box(pale,x-.533*s,y+.418*s,z+.177*s,.004,s*.22,s*.276);
}

export function barrel(m: Miniature, x: number, y: number, z: number, w: number) {
  m.part("octagon",plank,x,y+w*.58,z,w,w*1.16,w);
  for (const dy of [.22,.94]) m.part("octagon",strut,x,y+dy*w,z,w*1.057,w*.133,w*1.057);
  m.part("octagon",sapwood,x,y+w*1.169,z,w*.809,w*.038,w*.809);
}

// Delivery trolley with a slatted load bed, axle and paired handles.
export function handcart(m: Miniature, x: number, y: number, z: number, size: number) {
  const r = size*.221;
  m.box(bark,x,y+r,z,.023,.015,size*.79);
  m.box(plank,x,y+size*.35,z,size,.022,size*.597);
  for (const side of [-1,1]) {
    m.box(bark,x,y+r*1.198,z+side*size*.203,size*.91,.023,.018);
    m.box(plank,x+side*size*.451,y+size*.48,z,.014,size*.222,size*.609);
    m.beam(bark,[x-size*.4,y+size*.31,z+side*size*.226],[x-size*.934,y+size*.244,z+side*size*.226],.014);
  }
  for (const dz of [-.34,.34]) {
    m.part("octagon",metal,x,y+r,z+size*dz,r*2,r*.321,r*2,Math.PI/2);
    m.part("octagon",sapwood,x,y+r,z+size*dz,r*1.4,r*.417,r*1.4,Math.PI/2);
  }
}
