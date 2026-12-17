import type { Miniature } from "../../../scene/miniature";
import { gilt, metal, pale, stone, type Site } from "./ruralKit";

export type Point = [number, number, number];
export const zinc = "#697f96", patina = "#367e7a", russet = "#ac5238", rope = "#734e39";
export const strut = "#465168";

// Spoked wheels leave the transmission visible through the rim. The shaft
// always runs along Z, with the painted hub on the exposed side of the machine.
export function flywheel(m: Miniature, x: number, y: number, z: number, r: number, rim = metal) {
  const ring = (i: number): Point => [x+r*Math.sin(i*Math.PI/4), y+r*Math.cos(i*Math.PI/4), z];
  for (let i = 0; i < 8; i++) {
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
  m.beam(paint,[a[0],a[1]+h,a[2]],[b[0],b[1]+h,b[2]],.011);
}

// Wind a cable over a hoist or between mooring posts. Sag is in world units.
export function catenary(m: Miniature, a: Point, b: Point, sag: number, color = rope, gauge = .008) {
  const point = (t: number): Point => [
    a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t - 4*t*(1-t)*sag, a[2]+(b[2]-a[2])*t,
  ];
  for (let i = 0; i < 4; i++) m.beam(color,point(i*.25),point((i+1)*.25),gauge);
}

// An open service bay with a glazed front below a folded zinc roof.
export function serviceBay(site: Site, x: number, y: number, z: number, w: number, h: number, d: number) {
  const { m, coat, ridge, materials } = site;
  const eave = y+h*.717;
  for (const dx of [-w*.41,w*.41]) {
    for (const dz of [-d*.4,d*.4]) {
      m.box(ridge,x+dx,y+h*.362,z+dz,.019,h*.724,.019);
      m.box(stone,x+dx,y+.017,z+dz,.033,.034,.033);
    }
    m.box(zinc,x+dx,eave,z,.023,.025,d*.941);
  }
  m.box(ridge,x,eave,z+.401*d,w*.933,.025,.021);
  m.box(materials.glass,x,y+h*.834,z+d*.372,w*.88,h*.157,.02);
  m.box(site.nation === "determia" ? materials.stone : patina,x,y+h*.899,z,w,.021,d,-Math.atan2(h*.159,d));
  m.box(coat,x,y+h*.972,z+d*.483,w,.037,.019);
  for (const dx of [-.155,.155]) {
    m.box(pale,x+w*dx,y+h*.834,z+d*.39,.012,h*.171,.009);
  }
}

// Metal bands on hoisted cargo.
export function cargoStraps(m: Miniature, x: number, y: number, z: number, s: number) {
  for (const side of [-1,1]) {
    m.box(strut,x,y+s*(.4+side*.282),z+s*.458,s*.931,s*.079,s*.035);
    m.box(strut,x+side*s*.327,y+s*.827,z,s*.044,s*.025,s*.861);
  }
}
