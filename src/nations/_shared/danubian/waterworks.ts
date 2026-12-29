import { bridgeDeckHeight, bridgePierOffset, mooringDeck, scaleOf } from "../../../scene/buildingVisualTier";
import { type Shop, type XY, ink, iron, brass, cream, walnut, maple, sides, pin, cut } from "../facilityKit";

export function port(site: Shop) {
  const { m, tier, simple } = site;
  const first = m.vertexCount, scale = scaleOf(tier), y = mooringDeck/scale;
  const navy = "#245881", red = "#dd4232", corner = -.38;
  // Both 14-wide arms run from the office platform to +22 in atlas units.
  // The berth stays open and the planks are flush with the shore gangway.
  const start = corner+.115, length = .22-start, center = start+length/2;
  m.box(walnut,center,y-.03,corner,length,.034,.14);
  m.box(walnut,corner,y-.03,center,.14,.034,length);
  const planks = simple ? 1 : 6;
  for (let i=0; i<planks; i++) {
    const at = start+length*(i+.5)/planks, wood = i%2 ? "#e3a45b" : "#f1bb73";
    m.box(wood,at,y-.0065,corner,length/planks,.013,.14);
    m.box(wood,corner,y-.0065,at,.14,.013,length/planks);
  }
  m.box(walnut,corner,y/2,corner,.23,y,.23);
  for (const [x,z] of [[-.428,.19],[-.332,.19],[.19,-.428],[.19,-.332],[-.428,-.125],[-.125,-.428]]) {
    const h = y+.038;
    m.box(walnut,x,h/2,z,.044,h,.044);
    m.part("octagon",cream,x,h,z,.046,.014,.046);
    if (!simple) m.box(ink,x,h-.016,z,.046,.011,.046);
  }

  // Harbour office with an enamel plate on the side and a life ring out front.
  m.box(cream,corner,y+.08,corner,.18,.16,.18);
  m.box(navy,corner,y+.025,corner,.19,.03,.19);
  m.box("#15384b",corner,y+.095,-.289,.16,.09,.01);
  if (!simple) for (const s of sides)
    m.box("#9adae2",corner+s*.037,y+.095,-.282,.046,.057,.008);
  const plate = m.vertexCount;
  pin(site,0,y+.095,0,.085);
  m.placeFrom(plate,-Math.PI/2,1,-.48,corner);
  m.box(ink,corner,y+.16,corner,.249,.012,.249);
  m.part("hip",navy,corner,y+.21,corner,.25,.10,.25);
  m.box(iron,corner,y+.27,corner,.06,.02,.06);
  function rim(i: number, r: number): XY {
    const angle = (i-.5)*Math.PI/6;
    return [corner+r*Math.cos(angle),y+.062+r*Math.sin(angle)];
  }
  for (let i=0; i<12; i++) {
    const color = i%3 ? cream : red;
    cut(m,color,color,[rim(i,.068),rim(i+1,.068),rim(i+1,.034),rim(i,.034)],-.267,.025);
  }

  if (tier === 3) {
    m.box("#ffcb51",corner,y+.33,corner,.11,.1,.11);
    m.part("hip",red,corner,y+.405,corner,.15,.05,.15);
  }
  const top = y+(tier === 3 ? .60 : .46);
  m.box(ink,corner,(top+y+.27)/2,corner,.018,top-y-.27,.018);
  const flag = m.vertexCount;
  cut(m,site.coat,cream,[[0,top-.11],[.19,top-.05],[0,top-.01]],0,.012);
  if (tier >= 2) m.box(cream,.025,top-.059,0,.018,.083,.015);
  m.placeFrom(flag,-Math.PI/4,1,corner,corner);
  m.part("octagon",brass,corner,top,corner,.035,.032,.035);
  m.scaleFrom(first,scale);
}

export function bridge(site: Shop) {
  const { m, tier, simple } = site;
  const x = bridgePierOffset(tier), y = bridgeDeckHeight, h = y+.035+.025*tier;
  m.box(walnut,0,y-.033,0,x*2+.044,.052,1);
  m.box(maple,0,y-.009,0,x*2+.014,.018,1);
  for (const s of sides) {
    const a = x*s;
    for (const z of [-.376,.376]) {
      m.box(ink,a,h/2,z,.069,h,.09);
      m.box(brass,a,h,z,.073,.03,.093);
    }
    for (const k of sides) {
      m.beam("#087b82",[a,y+.018,.48*k],[a,h+.062,0],.046,.05);
      m.beam(iron,[a,.049,.385*k],[a,.135,.138*k],.058,.038);
      if (!simple) m.box(iron,a,y+.044,.187*k,.023,.097,.027);
    }
    if (tier >= 2) m.box(ink,a,h-.017,0,.066,.164,.066);
    if (tier >= 3) m.part("octagon",brass,a,h+.078,0,.082,.033,.082);
  }
  const first = m.vertexCount;
  pin(site,0,h+.021,x+.035,.103);
  m.placeFrom(first,-Math.PI/2,1,0,0);
}
