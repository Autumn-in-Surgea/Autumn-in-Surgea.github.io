import type { NationId } from "../../types";
import type { BuildingVisualTier } from "../../../scene/buildingVisualTier";
import { Miniature } from "../../../scene/miniature";
import { gilt, glazes, Lot } from "./cityMasonry";

export { gilt };

export const metal = "#283953", pale = "#fff2cb";
export const bark = "#803e29", plank = "#d98540", sapwood = "#ffcc78";
export const stone = "#85869f", glass = "#64defb";

export function worksite(nation: NationId, coat: string, tier: BuildingVisualTier, simple: boolean) {
  const materials = glazes(nation, coat);
  return {
    m: new Miniature(), nation, coat, tier, materials, simple,
    wall: materials.stone, trim: materials.trim, ridge: materials.dark,
    light: nation === "imperia" || nation === "ida" ? gilt : materials.accent,
  };
}
export type Site = ReturnType<typeof worksite> ;
type Point = [number, number, number];

// The largest planes stay in the national glaze. The shadow on a folded
// seam is a tint of the same material, leaving the gilt for ridge hardware.
function roofJoinery(site: Site, x: number, y: number, z: number, w: number, h: number, d: number) {
  const { m, nation, ridge, light, trim, wall } = site;
  const line = Math.min(w, d) * .04;
  const at = (a: number, b: number, c: number): Point => [x+a*w, y+b*h, z+c*d];
  const full = w >= .23;
  switch (nation) {
    case "imperia":
      for (const end of [-1,1]) {
        // The curved hips meet a raised animal finial on each ridge end.
        m.part("gem",gilt,...at(.267*end,1.018,0),w*.083,h*.331,d*.095,0,0,-end*.47);
        for (const side of [-1,1]) {
          const turn = at(end*.289,.498,side*.27);
          m.beam(ridge,at(end*.222,.94,side*.037),turn,line);
          m.beam(ridge,turn,at(end*.493,.332,side*.494),line);
          m.box(trim,...at(end*.34,.048,side*.367),w*.074,h*.156,d*.183);
          if (full) {
            m.box(ridge,...at(end*.344,-.033,side*.364),w*.154,h*.107,d*.095);
            m.part("gem",light,...at(end*.456,.099,side*.46),line*1.9,h*.23,line*1.9);
          }
        }
      }
      if (full) {
        for (const side of [-1,1]) for (let i = -2; i <= 2; i++) {
          const knee = at(i*.079,.438,side*.274);
          m.beam(ridge,at(i*.055,.947,side*.036),knee,line*.42);
          m.beam(ridge,knee,at(i*.127,.112,side*.496),line*.43);
          m.box(trim,...at(i*.127,.083,side*.5),line*.82,line*.76,line*.43);
        }
      }
      break;
    case "determia":
      for (const side of [-1,1]) {
        for (const dx of [-.28,0,.28]) {
          m.box(trim,...at(dx,.893,side*.2),w*.041,h*.04,d*.155);
          if (full) m.box(ridge,...at(dx,.087,side*.50),w*.056,h*.161,d*.053);
        }
        m.box(wall,...at(side*.427,.62,0),w*.04,h*.164,d*.566);
      }
      for (const dz of [-.076,0,.076]) m.box(trim,...at(-.22,1,dz),w*.176,h*.063,d*.029);
      m.box(light,...at(.17,.686,0),w*.129,h*.087,d*.125);
      if (full) {
        m.box(ridge,...at(-.422,.516,0),w*.087,h*.167,d*.653);
        for (const tile of [-1,0,1])
          m.box(light,...at(-.466,.536,.208*tile),w*.013,h*.073,d*.126);
        for (const sign of [-1,1])
          m.box(wall,...at(.322,.68,sign*.09),w*.085,h*.212,d*.032);
      }
      break;
    case "nosta":
      for (const side of [-1,1]) {
        m.beam(wall,at(side*.485,.043,.505),at(0,.99,.505),line);
        m.beam(trim,at(side*.359,.04,.508),at(side*.087,.63,.508),line*.88);
        m.box(ridge,...at(side*.495,.068,0),line,h*.044,d*1.021);
        for (const dz of [-.306,.306])
          m.beam(trim,at(side*.47,.07,dz),at(side*.041,.932,dz),line*.67);
      }
      m.box(trim,...at(0,.322,.533),line*.52,h*.318,line*.53);
      m.box(trim,...at(0,.322,.533),w*.162,line*.62,line*.53);
      if (full) {
        // Side dormer under a white painted bargeboard.
        m.box(wall,...at(-.274,.525,.038),w*.257,h*.477,d*.286);
        m.box(ridge,...at(-.405,.508,.038),.009,h*.252,d*.163);
        for (const sign of [-1,1]) {
          m.box(trim,...at(-.27,.788,.038+sign*.102),w*.337,h*.077,d*.231,sign*.445);
          m.beam(wall,at(-.434,.84,.038),at(-.434,.749,.038+sign*.211),line*.879);
          m.beam(ridge,at(sign*.124,.731,.52),at(-sign*.073,1.041,.52),line*.853);
        }
        m.box(wall,...at(-.417,.508,.038),w*.013,h*.286,d*.018);
        m.box(wall,...at(-.417,.541,.038),w*.013,h*.043,d*.169);
      }
      break;
    case "ida":
      for (let i = 0; i < 8; i++) {
        const a = i*Math.PI/4, dx = Math.sin(a), dz = Math.cos(a);
        const point = (r: number, b: number) => at(dx*r,b,dz*r);
        m.box(wall,...point(.446,.184),line*1.42,h*.187,line*1.42,0,a);
        // Radial seams follow the cupola's drum, shoulder and crown.
        if (full && i % 2) {
          m.beam(trim,point(.111,.929),point(.319,.774),line*.72);
          m.beam(trim,point(.319,.774),point(.43,.503),line*.72);
          m.beam(trim,point(.43,.503),point(.445,.312),line*.72);
          m.part("gem",site.materials.accent,...point(.453,.342),line*1.36,h*.211,line*1.36,0,a);
          m.part("gem",gilt,...point(.431,.543),line,h*.117,line,0,a);
        }
      }
      m.part("octagon",ridge,...at(0,.967,0),w*.165,h*.105,d*.165);
      m.part("gem",gilt,...at(0,1.061,0),line*2.3,h*.252,line*2.3);
      break;
    case "rina":
      for (const side of [-1,1]) {
        for (const dir of [-1,1]) {
          const toe = at(side*.474,.183,dir*.475);
          m.beam(trim,at(side*.247,.671,dir*.207),toe,line);
          m.beam(light,toe,at(side*.494,.335,dir*.503),line*.72);
          if (full) {
            m.box(wall,...at(side*.358,.054,dir*.487),w*.114,h*.075,d*.061);
            m.beam(ridge,at(side*.254,.673,dir*.138),at(0,.87,0),line*.57);
            m.beam(trim,at(side*.076,.679,dir*.231),at(side*.123,.19,dir*.438),line*.637);
            m.part("gem",light,...at(side*.472,.236,dir*.484),line*1.414,h*.168,line*1.414);
          }
        }
        m.box(trim,...at(0,.173,side*.405),w*.551,h*.115,d*.05);
      }
      m.part("octagon",gilt,...at(0,.902,0),w*.176,h*.063,d*.182);
      break;
  }
}

// Roof pieces share the same bearing height and footprint. The outline is
// repeated at different scales on gate towers, workshops and the pier kiosks.
export function roof(site: Site, x: number, y: number, z: number, w: number, h: number, d: number) {
  const { m, nation, coat, ridge, light, trim } = site;
  if (!site.simple) roofJoinery(site,x,y,z,w,h,d);
  switch (nation) {
    case "imperia": {
      // Double-curve hips, corners curling up above the gutter and a gold ridge.
      const ring = (width: number, depth: number, elevation: number, curl: number) =>
        [[-1,-1],[-1,0],[-1,1],[0,1],[1,1],[1,0],[1,-1],[0,-1]].map(([a,b]): Point =>
          [x + a * w * width, y + h * (elevation + Math.abs(a*b) * curl), z + b * d * depth]);
      let lower = ring(.5,.5,0,.22);
      for (const [color, upper] of [
        [light, ring(.5,.5,.12,.22)], [coat, ring(.29,.27,.44,.06)], [coat, ring(.23,.035,.94,0)],
      ] as const) {
        for (let i = 0; i < 8; i++) {
          const j = (i + 1) % 8;
          m.face(color, [lower[i], lower[j], upper[j], upper[i]]);
        }
        lower = upper;
      }
      m.box(trim, x, y + h*.08, z, w*.82, h*.16, d*.82);
      m.box(light, x, y + h*.94, z, w*.57, h*.12, d*.11);
      break;
    }
    case "determia": {
      // Cantilevered plate and parallel glass light wells.
      m.box(ridge, x, y + h*.10, z, w, h*.2, d);
      m.part("hip", coat, x, y + h*.41, z, w, h*.46, d);
      for (const dir of [-1,1]) {
        m.box(coat, x, y + h*.60, z + dir*d*.20, w*.83, h*.49, d*.17);
        m.box(light, x, y + h*.85, z + dir*d*.20, w*.56, h*.06, d*.09);
      }
      m.box(ridge, x-w*.22, y+h*.78, z, w*.25, h*.44, d*.24);
      break;
    }
    case "nosta": {
      // Tall timber gable. The end faces the camera and the snow line follows the ridge.
      const a = w*.5, b = d*.5;
      for (const dir of [-1,1]) {
        const end: Point[] = [[x-a,y,z+b*dir],[x+a,y,z+b*dir],[x,y+h,z+b*dir]];
        m.face(ridge, dir === 1 ? end : end.reverse());
        const slope: Point[] = [[x,y+h,z-b],[x,y+h,z+b],[x+a*dir,y,z+b],[x+a*dir,y,z-b]];
        m.face(coat, dir === 1 ? slope : slope.reverse());
        m.box(trim, x + dir*a*.96, y+h*.055, z, w*.066, h*.11, d);
      }
      m.box(light, x, y+h*.93, z, w*.16, h*.14, d);
      m.part("octagon", light, x,y+h*.32,z+b,w*.16,.008,h*.32,Math.PI/2);
      break;
    }
    case "ida":
      // Sun-baked southern stucco drum with a bulbous coral cupola.
      m.box(trim,x,y+h*.08,z,w,h*.16,d);
      m.part("octagon",light,x,y+h*.23,z,w*.94,h*.15,d*.94);
      new Lot(m,site.materials,x,z,w,d,1).dome(coat,y+h*.25,h*.70,.89);
      m.part("octagon",gilt,x,y+h*.90,z,w*.24,h*.2,d*.24);
      break;
    case "rina":
      // Alternating folds of a sail converging on the observation finial.
      m.box(ridge,x,y+h*.065,z,w,h*.13,d);
      for (const side of [-1, 1]) {
        m.part("hip",coat,x+side*w*.222,y+h*.39,z,w*.54,h*.60,d,0,0,-side*.15);
        m.box(light,x+side*w*.244,y+h*.68,z,w*.04,h*.054,d*.53);
      }
      m.part("spire",trim,x,y+h*.56,z,w*.49,h*.70,d*.69);
      m.part("gem",light,x,y+h*.91,z,w*.12,h*.18,d*.16);
      break;
  }
}

// Strong alternating bays read as a single bright band when zoomed out.
// Local dimensions include the projecting cornice.
export function hall(site: Site, x: number, y: number, z: number, w: number, h: number, d: number) {
  const {m, wall, trim, nation, ridge, coat} = site;
  const eave = (nation === "nosta" ? .54 : nation === "determia" ? .71 : .61) * h;
  m.box(ridge,x,y+.05*h,z,w*.92,h*.10,d*.91);
  m.box(wall,x,y+(eave+.09*h)/2,z,w*.83,eave-.09*h,d*.82);
  if (nation === "ida") {
    const lot = new Lot(m,site.materials,x,z,w,d,1);
    for (const side of [-1,1]) lot.window(ridge,true,.419,side*.174,.236,y+.185*eave,y+.835*eave,true);
  }
  for (const side of [-1,1]) {
    const a = x+side*w*.377;
    m.box(trim,a,y+eave*.55,z+d*.399,w*.085,eave*.90,d*.072);
    if (nation !== "ida") m.box(ridge,x-w*.417,y+.62*eave,z+side*d*.178,.012,eave*.44,d*.24);
  }
  m.box(coat,x,y+eave*.48,z+d*.411,w*.40,eave*.73,.012);
  m.box(ridge,x,y+eave*.43,z+d*.421,w*.22,eave*.56,.013);
  if (!site.simple) {
    const full = w > .25;
    const glass = site.materials.glass;
    const fx = x-w*.425, fz = z+d*.441;
    // Bays are recessed between raised piers. Corbels carry the wide roof
    // overhang, the carriage doors open onto a separate boarding step.
    m.box(ridge,x,y+eave*.961,z,w*.923,eave*.087,d*.91);
    m.box(wall,x,y+eave*.902,z,w*.897,eave*.045,d*.89);
    m.box(trim,fx,y+eave*.288,z,w*.055,.018,d*.844);
    m.box(bark,x,y+.061*h,fz+d*.021,w*.421,.118*h,d*.133);
    m.box(wall,x,y+.113*h,fz+d*.026,w*.44,h*.034,d*.158);
    m.box(ridge,x,y+.782*eave,fz,w*.491,eave*.092,d*.109);
    for (const sign of [-1,1]) {
      const across = z + sign*d*.178;
      m.box(glass,fx-.005,y+eave*.591,across,.009,eave*.325,d*.196);
      m.box(wall,fx-.012,y+eave*.591,across,.009,eave*.38,d*.021);
      m.box(wall,fx-.012,y+eave*.632,across,.009,eave*.044,d*.209);
      m.box(trim,fx-.013,y+eave*.383,across,.027,eave*.047,d*.263);
      m.box(trim,fx,y+.56*eave,z+sign*d*.372,w*.079,eave*.826,d*.055);
      m.box(wall,x+sign*w*.122,y+.472*eave,fz,w*.043,eave*.527,d*.044);
      if (full) {
        m.box(glass,x+sign*w*.272,y+eave*.541,z+.413*d,w*.089,eave*.361,.007);
        m.box(trim,x+sign*w*.274,y+eave*.365,z+.428*d,w*.111,eave*.031,.017);
        m.box(gilt,x+sign*w*.045,y+eave*.412,fz,.014,.024,.009);
        m.beam(ridge,[fx,y+eave*.746,across],[x-w*.492,y+eave,across],.013);
        m.beam(ridge,[x+sign*w*.37,y+eave*.721,fz],[x+sign*w*.37,y+eave,z+.494*d],.013);
        m.box(bark,x+sign*w*.059,y+eave*.511,fz-.005,w*.093,eave*.42,.01);
      }
    }
  }
  roof(site,x,y+eave,z,w,h-eave,d);
}

export function crate(m: Miniature, x: number, y: number, z: number, size: number) {
  m.box(plank,x,y+size*.4,z,size,size*.8,size*.88);
  for (const side of [-1,1])
    m.box(sapwood,x+side*size*.33,y+size*.41,z,size*.12,size*.82,size*.93);
  m.beam(bark,[x-size*.28,y+size*.09,z+size*.45],[x+size*.28,y+size*.72,z+size*.45],size*.08);
}
