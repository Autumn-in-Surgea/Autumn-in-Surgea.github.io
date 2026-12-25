import type { MonumentId } from "../../../game/types";
import { type Shop, type XY, ink, iron, brass, cream, walnut, sides, pin, cut } from "../facilityKit";

type Shrine = "temple" | "forestTemple" | "mountainTemple" | "waterTemple";
const jade = "#109173", aqua = "#3bdedb", blue = "#23509a", gold = "#ffda5e", red = "#e54326";

function plinth(site: Shop) {
  const {m, tier, simple} = site;
  m.part("octagon",ink,0,.037,0,.64,.074,.64);
  m.part("octagon",iron,0,.083,0,.552,.069,.552);
  m.part("octagon",cream,0,.133,0,.593,.048,.593);
  if (!simple) for (const s of sides) m.part("gem",gold,s*.17,.083,.198,.044,.056,.045);
  if (tier >= 2) m.part("octagon",brass,0,.061,0,.65,.025,.65);
  if (tier >= 3) m.part("octagon",gold,0,.129,0,.61,.026,.61);
  pin(site,0,.092,.303,.123);
}

function shrine({m, simple}: Shop, type: Shrine) {
  switch (type) {
    case "temple":
      // A lotus with a single votive flame.
      for (let i=0;i<6;i++) {
        const a = Math.PI*i/3;
        const start = m.vertexCount;
        cut(m,i%2 ? "#d9497e" : "#f57fb1","#a22a68",
          [[-.128,.248],[0,.152],[.128,.248],[.119,.377],[0,.519],[-.119,.377]],.002,.09);
        m.placeFrom(start,a,1,Math.sin(a)*.205,Math.cos(a)*.205);
      }
      m.part("whorl",brass,0,.475,0,.31,.438,.31);
      m.part("whorl","#fff291",0,.465,.063,.192,.315,.192);
      break;
    case "forestTemple":
      m.part("hip",walnut,0,.269,0,.244,.289,.22);
      m.part("foliage",jade,0,.451,0,.626,.39,.473);
      m.part("foliage","#71c631",0,.596,-.038,.416,.33,.362);
      m.part("octagon",brass,0,.322,0,.22,.055,.204);
      m.part("gem",gold,0,.474,.233,.193,.261,.106);
      if (!simple) m.part("gem",cream,0,.497,.275,.068,.126,.029);
      break;
    case "mountainTemple":
      m.part("octagon",blue,0,.202,0,.437,.116,.437);
      m.part("octagon",brass,0,.269,0,.473,.045,.473);
      m.part("crystal","#2378da",0,.456,0,.324,.426,.324);
      m.part("octagon",brass,0,.591,0,.339,.04,.339);
      m.part("spire",gold,0,.698,0,.334,.199,.334);
      m.part("gem",aqua,0,.46,.143,.142,.257,.066);
      break;
    case "waterTemple":
      for (let i=-2;i<=2;i++) {
        const a = i*.368;
        m.part("crystal",i%2 ? "#2399c9" : aqua,.3*Math.sin(a),.166+.268*Math.cos(a),-.097,
          .228,.53,.126,-.32,0,-a);
      }
      m.part("octagon","#147faf",0,.206,.048,.508,.122,.448);
      m.part("crown",cream,0,.397,.088,.335,.339,.34);
      break;
  }
}

function wings({m}: Shop) {
  m.part("spire",jade,0,.285,0,.38,.331,.371);
  for (const s of sides) {
    const feather = (points: XY[], z: number, color: string) =>
      cut(m,color,"#9cbed7",s === 1 ? points : points.reverse().map(([x,y]): XY => [-x,y]),z,.081);
    feather([[0,.284],[.226,.391],[.387,.706],[.119,.58],[0,.418]],-.014,cream);
    feather([[0,.273],[.216,.345],[.336,.526],[.06,.437]],.049,"#fffcf3");
  }
  m.part("foliage",cream,0,.422,.098,.183,.359,.202);
  m.part("crown",cream,.039,.61,.08,.195,.189,.176);
  m.part("gem",brass,.142,.593,.093,.168,.098,.103);
  m.part("gem",ink,.084,.634,.155,.038,.044,.036);
}

function pyramid({m}: Shop) {
  for (let i=0;i<4;i++) {
    const w = .553-i*.112;
    m.box(blue,0,.205+i*.096,0,w,.099,w,0,.28);
    m.box(brass,0,.251+i*.096,0,w+.018,.024,w+.018,0,.28);
  }
  m.part("spire4",gold,0,.636,0,.224,.179,.224,0,.28);
  m.box(ink,-.014,.239,.266,.132,.171,.098,0,.28);
}

function eye({m}: Shop) {
  m.part("hip",blue,0,.255,0,.36,.216,.28);
  m.part("disc",brass,0,.483,0,.58,.149,.58,Math.PI/2);
  m.part("disc",ink,0,.483,.071,.501,.042,.501,Math.PI/2);
  cut(m,cream,"#c9e3fc",[[-.278,.483],[-.13,.37],[0,.34],[.13,.37],[.278,.483],[.125,.604],[0,.63],[-.125,.604]],.106,.041);
  m.part("drum",aqua,0,.483,.131,.254,.026,.254,Math.PI/2);
  m.part("drum",blue,0,.483,.147,.158,.028,.158,Math.PI/2);
  m.part("octagon",cream,-.038,.528,.166,.064,.021,.064,Math.PI/2);
  for (const s of sides) m.part("gem",gold,.33*s,.483,0,.115,.141,.111);
}

function gate({m}: Shop) {
  for (const s of sides) {
    m.box(red,.194*s,.406,0,.112,.522,.179);
    m.box(walnut,.194*s,.216,0,.148,.118,.206);
    m.box(brass,.194*s,.282,0,.142,.041,.204);
    m.box(ink,.302*s,.699,0,.149,.079,.224,0,0,.267*s);
  }
  m.box(red,0,.541,0,.621,.057,.171);
  m.box(red,0,.629,0,.657,.085,.21);
  m.box(ink,0,.682,0,.536,.081,.226);
  m.box(gold,0,.59,.115,.117,.154,.041);
}

function balance({m}: Shop) {
  m.part("hip",walnut,0,.241,0,.306,.167,.256);
  m.part("octagon",brass,0,.491,0,.076,.473,.076);
  m.box(walnut,0,.63,0,.618,.049,.064);
  m.part("gem",gold,0,.723,0,.139,.157,.139);
  for (const s of sides) {
    const x = s*.246;
    for (const k of sides) m.beam(ink,[x,.635,0],[x+.115*k,.376,0],.019);
    m.part("spire",brass,x,.324,0,.282,.116,.282,Math.PI);
    m.part("octagon",gold,x,.385,0,.306,.033,.306);
  }
}

function fortune({m}: Shop) {
  m.part("octagon","#bb4728",0,.216,0,.376,.144,.376);
  m.part("octagon",brass,0,.285,0,.433,.043,.433);
  m.part("octagon",jade,0,.385,0,.058,.171,.058);
  for (let i=0;i<4;i++) {
    const a = Math.PI/2*(i+.5);
    m.part("foliage",i%2 ? "#7ccc2d" : jade,.158*Math.sin(a),.519+.158*Math.cos(a),0,.31,.374,.186,0,0,-a);
  }
  m.part("crown",gold,0,.519,.103,.148,.149,.137);
}

function book({m, simple}: Shop) {
  m.part("hip",blue,0,.347,0,.367,.395,.321);
  m.part("octagon",brass,0,.501,0,.402,.065,.402);
  m.part("gem",gold,0,.341,.146,.117,.206,.072);
  for (const s of sides) {
    m.box("#b23725",.145*s,.558,0,.326,.049,.416,0,0,s*.342);
    m.box(cream,.125*s,.617,0,.293,.084,.382,0,0,s*.342);
    if (!simple) for (const z of [-.071,.017,.105]) m.box("#bf8053",.111*s,.662,z,.173,.008,.018,0,0,s*.342);
  }
  m.box(red,.067,.652,.132,.041,.016,.198,0,0,.342);
}

export function civicGround(site: Shop, type: Shrine | MonumentId) {
  plinth(site);
  switch (type) {
    case "altarOfPeace": return wings(site);
    case "emperorTomb": return pyramid(site);
    case "eyeOfGod": return eye(site);
    case "gateOfPower": return gate(site);
    case "grandBazaar": return balance(site);
    case "parkOfFortune": return fortune(site);
    case "towerOfWisdom": return book(site);
    default: return shrine(site,type);
  }
}
