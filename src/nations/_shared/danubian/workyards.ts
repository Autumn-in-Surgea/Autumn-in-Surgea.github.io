import { facilitySize } from "../../../scene/buildingVisualTier";
import { orePigments } from "../../../scene/provisions";
import { Miniature } from "../../../scene/miniature";
import { type Shop, ink, iron, brass, cream, walnut, cedar, maple, front, sides, pin, cut } from "../facilityKit";

export function granary(site: Shop) {
  const { m, tier, simple } = site;
  const red = "#c73026";
  cut(m,red,"#9a2824",[[-.31,0],[.31,0],[.31,.34],[0,.59],[-.31,.34]],0,.49);
  m.box(walnut,0,.157,.25,.36,.314,.02);
  m.box("#a5221d",0,.142,.264,.302,.272,.015);
  for (const s of sides) {
    m.box(cream,.282*s,.17,.25,.04,.34,.027);
    m.box(cream,0,.148,.279,.372,.032,.019,0,0,s*.735);
    m.box(cream,s*.17,.155,.272,.034,.31,.022);
    m.box("#562633",s*.168,.476,0,.461,.066,.59,0,0,-s*.66);
    m.box("#ed4930",s*.168,.51,0,.461,.052,.59,0,0,-s*.66);
    if (!simple) m.box(cream,s*.317,.167,0,.022,.141,.131);
  }
  m.box(cream,0,.32,.263,.626,.048,.035);
  pin(site,0,.419,.264,.129);
  if (tier >= 2) m.box(brass,0,.641,0,.072,.044,.6);
  if (tier >= 3) for (const s of sides) m.box(cream,s*.348,.375,0,.045,.047,.6);
}

export function lumberHut(site: Shop) {
  const { m, tier, simple } = site;
  m.part("octagon",walnut,0,.048,0,.644,.096,.644);
  m.part("octagon",cedar,0,.194,0,.55,.284,.55);
  m.part("octagon",maple,0,.34,0,.486,.026,.486);
  m.part("octagon","#dc8638",0,.355,0,.281,.011,.281);
  m.part("octagon",maple,0,.363,0,.211,.008,.211);
  if (!simple) for (const s of sides)
    m.beam(walnut,[s*.235,.06,.179],[s*.144,.314,.201],.041);
  m.beam(walnut,[-.057,.522,0],[.359,.733,0],.079,.086);
  m.beam("#ee542a",[.22,.664,0],[.365,.736,0],.088,.094);
  cut(m,iron,ink,[[-.255,.407],[-.103,.618],[.046,.559],[.014,.343]],0,.127);
  cut(m,"#dbf3fa",iron,[[-.285,.415],[-.204,.46],[.021,.37],[.005,.316],[-.14,.326]],0,.145);
  pin(site,0,.165,.269,.133);
  if (tier >= 2) m.part("octagon",ink,0,.109,0,.575,.054,.575);
  if (tier >= 3) m.part("octagon",brass,0,.284,0,.568,.032,.568);
}

function extractedOre(m: Miniature) {
  for (const [x,h,a] of [[-.154,.22,.48],[.01,.347,-.16],[.17,.197,-.54]]) {
    m.part("crystal",x < 0 ? orePigments.gold : orePigments.sun,x,.418+h*.22,0,.199,h,.216,0,0,a);
    m.part("gem",orePigments.highlight,x,.433,.097,.097,.138,.093);
  }
}

export function mineOreSculpture() {
  const m = new Miniature();
  extractedOre(m);
  m.placeFrom(0,front+.27,facilitySize(2),-.08,.169);
  return m.finish();
}

export function mine(site: Shop) {
  const {m, tier, simple} = site;
  extractedOre(m);
  cut(m,iron,ink,[[-.235,.127],[.235,.127],[.326,.397],[-.326,.397]],0,.385);
  m.box(ink,0,.413,0,.698,.064,.442);
  for (const s of sides) {
    m.box(walnut,0,.022,s*.151,.773,.044,.056);
    m.part("octagon",ink,.175*s,.115,.184,.202,.081,.202,Math.PI/2);
    m.part("octagon",maple,.175*s,.115,.229,.083,.016,.083,Math.PI/2);
    if (!simple) m.box("#9fb4c6",.218*s,.29,.198,.033,.2,.019,0,0,s*-.31);
  }
  pin(site,0,.277,.213,.146);
  if (tier >= 2) m.box(brass,0,.396,.224,.681,.029,.022);
  if (tier >= 3) m.box("#9fb4c6",0,.18,.196,.436,.03,.023);
}
