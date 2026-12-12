import type { Site } from "./ruralKit";
import { gilt, porcelain } from "./cityMasonry";

type Point = [number, number, number];

// The same hipped roof and clerestory sit on every production hall. In the
// board view the near pitch shows the owner's colour even behind machinery.
// Only the ridge cap and its hardware change their shape between nations.
export function workRoof(site: Site, x: number, y: number, z: number, w: number, h: number, d: number) {
  const { m, coat, ridge, light, materials, simple } = site;
  const at = (u: number, v: number, t: number): Point => [x+w*u, y+h*v, z+d*t];
  const sides = [-1, 1];
  const gauge = Math.min(w,d)*.04;
  const wide = w >= .23;
  m.box(ridge,...at(0,.044,0),w,h*.088,d);
  m.box(porcelain,...at(0,.107,0),w*.993,h*.048,d*.992);
  for (const s of sides) {
    const a = at(-.5,.13,s*.5), b = at(.5,.13,s*.5);
    const c = at(.32,.69,s*.091), e = at(-.32,.69,s*.091);
    m.face(coat,s>0 ? [a,b,c,e] : [b,a,e,c]);
    const hip = [at(.5*s,.13,.5),at(.5*s,.13,-.5),at(.32*s,.69,-.091),at(.32*s,.69,.091)];
    m.face(coat,s>0 ? hip : hip.reverse());
    if (!simple) {
      // Bargeboards, folded seams and the projecting gutter all end on
      // the same pitch. Keep the gutter legible on the smallest mine sheds.
      m.box(materials.dark,...at(0,.14,s*.496),w,h*.066,gauge);
      for (const end of sides) {
        m.beam(materials.dark,at(.5*end,.13,s*.5),at(.32*end,.69,s*.091),gauge*.84);
        m.box(light,...at(.428*end,.106,s*.495),gauge*1.23,h*.133,gauge*1.28);
      }
      if (wide) for (const u of [-.26,-.13,.13,.26]) {
        m.beam(coat,at(u,.14,s*.49),at(u,.693,s*.089),gauge*.74);
        m.box(porcelain,...at(u,.782,s*.098),gauge*.87,h*.184,gauge);
      }
    }
  }
  m.box(ridge,...at(0,.755,0),w*.65,h*.16,d*.193);
  if (!simple && wide) for (const s of sides)
    m.box("#64adc9",...at(0,.757,s*.096),w*.566,h*.092,d*.011);

  // A single, low national crest. All five bear on the same ridge, and
  // the crest survives in the distant mesh without the fine metalwork.
  switch (site.nation) {
    case "imperia":
      m.box(gilt,...at(0,.872,0),w*.672,h*.102,d*.248);
      for (const s of sides) {
        m.beam(gilt,at(.29*s,.865,0),at(.392*s,1,0),h*.113,d*.127);
        if (!simple) m.part("gem",materials.trim,...at(.347*s,.977,0),w*.074,h*.23,d*.117);
      }
      break;
    case "determia":
      m.box(materials.trim,...at(0,.878,0),w*.714,h*.121,d*.252);
      for (const s of sides) {
        m.box(light,...at(s*.163,.958,0),w*.236,h*.064,d*.182);
        if (!simple) m.box(ridge,...at(s*.163,.987,0),gauge,h*.03,d*.186);
      }
      break;
    case "nosta":
      for (const s of sides) {
        const end = [at(.369*s,.827,.15),at(.369*s,.827,-.15),at(.369*s,1,0)];
        m.face(materials.trim,s>0 ? end : end.reverse());
        const slope = [at(-.369,.827,s*.15),at(.369,.827,s*.15),at(.369,1,0),at(-.369,1,0)];
        m.face(porcelain,s>0 ? slope : slope.reverse());
        if (!simple) {
          m.beam(materials.trim,at(s*.313,.674,.091),at(s*.313,.993,0),gauge);
          m.beam(porcelain,at(s*.484,.151,.477),at(s*.316,.69,.091),gauge);
        }
      }
      break;
    case "ida":
      m.box(materials.trim,...at(0,.848,0),w*.68,h*.075,d*.221);
      m.part("octagon",gilt,...at(0,.889,0),w*.257,h*.101,d*.33);
      m.part("crown",coat,...at(0,.949,0),w*.275,h*.35,d*.36);
      if (!simple) m.part("gem",gilt,...at(0,1.135,0),gauge*1.36,h*.171,gauge*1.36);
      break;
    case "rina":
      for (const s of sides) {
        m.part("hip",materials.trim,...at(.16*s,.898,0),w*.365,h*.174,d*.275,0,0,s*.155);
        if (!simple) m.beam(light,at(.02*s,.907,.063),at(.341*s,1.042,.067),gauge);
      }
      m.part("gem",light,...at(0,.969,0),w*.108,h*.26,d*.15);
      break;
  }
}
