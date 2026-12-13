import type { Site } from "./ruralKit";

// The upper surfaces catch the sky. The vertical panes below them use the
// same smoked glass as the city. The tops of the teeth stay at the old ridge.
export const zincRoof = "#687781";

export function northLights(site: Site, x: number, y: number, z: number, w: number, h: number, d: number) {
  const { m, wall, trim, ridge, materials, simple } = site;
  const count = w < .23 ? 1 : 2;
  const pitch = d * .49 / count, rise = h * .23;
  const slope = -Math.atan2(rise, pitch);
  m.box(trim, x, y+h*.547, z, w*.603, h*.354, d*.482);
  for (let i = 0; i < count; i++) {
    const center = z + pitch * (i - (count - 1) / 2);
    const front = center + pitch*.483;
    m.box(materials.glass,x,y+h*.83,front,w*.597,h*.247,d*.021);
    m.box(count > 1 && i === 0 ? site.coat : wall,x,y+h*.855,center,w*.654,h*.06,Math.hypot(pitch,rise)*1.046,slope);
    for (const side of [-1,1]) {
      const end = x+side*w*.301;
      const back: [number,number,number] = [end,y+h*.7,center-pitch*.5];
      const sill: [number,number,number] = [end,y+h*.7,front];
      const tip: [number,number,number] = [end,y+h*.967,front];
      m.face(ridge,side < 0 ? [back,sill,tip] : [back,tip,sill]);
    }
    if (simple) continue;
    m.box(ridge,x,y+h*.708,front,w*.624,h*.046,d*.043);
    for (const u of [-.29,-.095,.095,.29])
      m.box(trim,x+w*u,y+h*.829,front+d*.012,w*.018,h*.23,d*.016);
  }
}

// Thin wall panels sit behind the concrete frame. A loading canopy projects
// over the doors, leaving the openings clear for carts and machinery.
export function factoryFront(site: Site, x: number, y: number, z: number, w: number, eave: number, d: number) {
  const { m, wall, ridge, trim, light, coat, materials, simple } = site;
  const left = x-w*.427, front = z+d*.436;
  m.box(materials.glass,left,y+eave*.598,z,w*.036,eave*.367,d*.68);
  m.box(wall,left,y+eave*.382,z,w*.091,eave*.073,d*.795);
  m.box(coat,x,y+eave*.788,front,w*.559,eave*.09,d*.204);
  for (const sign of [-1,1]) {
    m.box(wall,left,y+eave*.529,z+sign*d*.366,w*.094,eave*.837,d*.079);
  }
  if (simple) return;
  m.box(ridge,left-w*.021,y+eave*.807,z,w*.04,eave*.061,d*.686);
  m.box(trim,left-w*.021,y+eave*.633,z,w*.038,eave*.025,d*.686);
  for (const bay of [-1,0,1])
    m.box(wall,left-w*.029,y+eave*.591,z+bay*d*.168,w*.046,eave*.373,d*.021);
  m.box(trim,x,y+eave*.122,front,w*.48,eave*.079,d*.157);
  m.box(ridge,x,y+eave*.731,front+d*.064,w*.566,eave*.039,d*.066);
  m.box(light,x-w*.118,y+eave*.787,front+d*.105,w*.172,eave*.068,d*.019);
  for (const sign of [-1,1]) {
    const dx = x+sign*w*.231;
    m.box(wall,dx,y+eave*.472,front,w*.074,eave*.729,d*.097);
    m.box(materials.glass,x+sign*w*.297,y+eave*.586,front-.014*d,w*.063,eave*.368,d*.043);
    m.box(ridge,x+sign*w*.081,y+eave*.396,front,w*.15,eave*.511,d*.051);
    m.box(trim,x+sign*w*.081,y+eave*.442,front+d*.029,w*.134,eave*.404,d*.014);
    if (w > .25) {
      m.box(light,x+sign*w*.027,y+eave*.349,front+d*.039,w*.018,eave*.124,d*.014);
      m.beam(ridge,[dx,y+.57*eave,front],[dx,y+.731*eave,front+d*.089],.011);
    }
  }
}

// A stepped lantern over a projecting concrete slab. Repeating this section
// on smaller spans ties the gatehouses and the shrines to the public halls.
export type CivicRoof = "pavilion" | "gate" | "exchange" | "tablet" | "plinth";
export function civicCanopy(site: Site, x: number, y: number, z: number, w: number, h: number, d: number, kind: CivicRoof) {
  const { m, wall, trim, ridge, coat, light, materials, simple } = site;
  const full = w >= .23;
  m.box(ridge,x,y+h*.089,z,w*.926,h*.178,d*.922);
  m.box(wall,x,y+h*.236,z,w,h*.165,d);
  if (kind === "plinth") {
    // Leave a flat bearing surface for the bronze or stone figure above.
    m.box(trim,x,y+h*.455,z,w*.816,h*.275,d*.808);
    m.box(coat,x,y+h*.581,z,w*.852,h*.103,d*.849);
    m.box(wall,x,y+h*.799,z,w*.682,h*.402,d*.668);
    m.box(ridge,x,y+h*.917,z,w*.717,h*.059,d*.707);
    for (const side of [-1,1]) {
      m.box(ridge,x+w*.379*side,y+h*.456,z,w*.13,h*.344,d*.561);
      if (!simple) m.box(light,x+w*.377*side,y+h*.469,z+d*.307,w*.079,h*.193,d*.073);
    }
    return;
  }
  m.box(trim,x,y+h*.347,z,w*.85,h*.065,d*.816);
  m.box(materials.glass,x,y+h*.535,z,w*.78,h*.338,d*.745);
  m.box(coat,x,y+h*.701,z,w*.855,h*.13,d*.842);
  m.box(wall,x,y+h*.792,z,w*.871,h*.059,d*.858);
  if (kind === "exchange") {
    northLights(site,x,y+h*.272,z,w*1.166,h*.728,d*1.394);
  } else if (kind === "gate") {
    m.box(trim,x,y+h*.872,z,w*.796,h*.112,d*.638);
    m.box(ridge,x,y+h*.943,z,w*.723,h*.045,d*.421);
    for (const side of [-1,1]) {
      m.box(wall,x+w*.256*side,y+h*.904,z,w*.14,h*.189,d*.671);
      m.box(coat,x+w*.256*side,y+h*.954,z,w*.08,h*.092,d*.688);
      m.box(ridge,x+w*.19*side,y+h*.145,z+d*.491,w*.261,h*.23,d*.053);
      m.box(light,x+w*.19*side,y+h*.152,z+d*.527,w*.184,h*.067,d*.024);
    }
  } else if (kind === "tablet") {
    m.box(ridge,x,y+h*.91,z,w*.237,h*.18,d*.71);
    for (const side of [-1,1]) m.box(wall,x+side*w*.229,y+h*.89,z,w*.265,h*.138,d*.478);
  } else {
    m.box(trim,x,y+h*.891,z,w*.542,h*.156,d*.493);
    m.box(coat,x,y+h*.927,z,w*.436,h*.147,d*.358);
    if (!simple && full)
      for (const side of [-1,1]) m.box(wall,x+w*.147*side,y+h*.935,z,w*.04,h*.138,d*.412);
  }
  for (const side of [-1,1]) {
    m.box(wall,x+side*w*.349,y+h*.511,z,w*.074,h*.364,d*.781);
  }
  if (simple || !full) return;
  m.box(ridge,x,y+h*.681,z,w*.807,h*.053,d*.765);
  m.box(ridge,x,y+h*.394,z,w*.809,h*.051,d*.764);
  m.box(light,x-w*.219,y+h*.526,z+d*.381,w*.136,h*.179,d*.034);
  for (const bay of [-1,0,1]) {
    m.box(trim,x+bay*w*.163,y+h*.539,z+d*.373,w*.018,h*.254,d*.039);
    m.box(trim,x-w*.392,y+h*.539,z+bay*d*.191,w*.017,h*.285,d*.04);
  }
  for (const side of [-1,1]) {
    m.box(wall,x+side*w*.319,y+h*.101,z,w*.127,h*.209,d*.959);
  }
}

// Each floor is a narrow reading room with a projecting slab. The stair
// tower continues through the setbacks rather than restarting at every floor.
export function libraryFloor(site: Site, w: number, y: number, index: number) {
  const { m, wall, ridge, trim, coat, light, materials, simple } = site;
  m.box(trim,0,y+.022,0,w*.834,.044,w*.812);
  m.box(materials.glass,0,y+.088,0,w*.781,.093,w*.76);
  m.box(ridge,0,y+.124,0,w*.893,.016,w*.871);
  m.box(wall,0,y+.146,0,w,.034,w);
  m.box(coat,0,y+.14,w*.493,w*.548,.023,.014);
  m.box(wall,-.094,y+.081,-.056,.089,.162,.113);
  m.box(ridge,-.138,y+.082,-.056,.013,.152,.039);
  m.box(index % 2 ? light : coat,-.146,y+.087,-.056,.009,.063,.032);
  for (const end of [-1,1]) {
    m.box(wall,w*.347*end,y+.072,w*.36,w*.09,.127,w*.125);
    if (simple) continue;
    m.box(trim,-w*.39,y+.079,w*.206*end,w*.061,.096,w*.038);
    m.box(trim,w*.124*end,y+.078,w*.386,w*.029,.096,w*.062);
  }
  if (!simple) {
    m.box(ridge,0,y+.046,0,w*.827,.009,w*.828);
    m.box(trim,0,y+.097,w*.389,w*.633,.009,.016);
    m.box(trim,-w*.393,y+.097,0,.016,.009,w*.676);
  }
}
