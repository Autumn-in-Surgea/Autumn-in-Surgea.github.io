import { bridgeDeckHeight, bridgePierOffset, mooringDeck } from "../../../scene/buildingVisualTier";
import { type Shop, ink, iron, brass, cream, walnut, maple, sides, pin } from "../facilityKit";

// Keep the shore end of the deck at z=-.148 whatever the orientation of the crane.
export function port(site: Shop) {
  const {m, tier, simple} = site;
  const y = mooringDeck, h = .364+tier*.051, w = .538+tier*.035;
  m.part("bevel",iron,0,.064,.063,w,.11,.418);
  m.box(maple,0,y-.018,.063,w+.015,.036,.422);
  for (const s of sides) for (const z of [-.11,.234]) {
    m.part("octagon",ink,s*(w*.5-.03),.084,z,.066,.168,.066);
    if (!simple) m.part("octagon",cream,s*(w*.5-.03),.172,z,.057,.018,.057);
  }
  m.part("octagon",ink,.137,y+.048,.079,.221,.096,.221);
  m.box(brass,.137,(y+h)/2,.079,.104,h-y,.101);
  m.beam("#e27a19",[.133,y+.101,.079],[-.099,h,.079],.041,.068);
  m.box(brass,-.014,h,.079,.522,.078,.106);
  m.box(iron,.21,h,.079,.119,.111,.136);
  m.box(ink,-.175,h-.094,.079,.017,.19,.017);
  m.box("#ce552c",-.175,h-.197,.079,.156,.129,.137);
  m.box(cream,-.175,h-.197,.079,.035,.133,.143);
  pin(site,.134,h,.14,.106);
  if (tier >= 2) m.box(ink,-.175,h+.035,.079,.052,.04,.118);
  if (tier >= 3) for (const s of sides) m.box(brass,.14,y+.042,.079+s*.105,.092,.029,.021);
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
