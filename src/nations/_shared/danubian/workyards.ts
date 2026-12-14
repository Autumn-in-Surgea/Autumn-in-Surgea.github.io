import { orePigments, oreVein, standingWheat } from "../../../scene/landscape";
import { Miniature } from "../../../scene/miniature";
import { bark, crate, gilt, hall, metal, pale, plank, sapwood, stone, type Site } from "./ruralKit";
import { workRoof } from "./workRoof";
import { zincRoof } from "./determiaWorks";
import { boiler, foundry, granary, lumberTools, millGallery, sawBench, threshingYard, windingGear } from "./industry";

function silo(site: Site, x: number, z: number, h: number) {
  const { m, coat, wall, ridge } = site;
  if (!site.simple) granary(site,x,z,h);
  m.part("drum",wall,x,h*.39,z,.166,h*.78,.166);
  for (const y of [.13,.63]) m.part("drum",site.nation === "determia" && y > .5 ? coat : ridge,x,h*y,z,.175,.023,.175);
  m.part("spire",site.nation === "determia" ? zincRoof : coat,x,h*.89,z,.216,h*.22,.216);
}

export function farm(site: Site, includeStock: boolean) {
  const { m, tier } = site;
  // Keep the original four stands perfectly still through the harvest exchange.
  if (includeStock) standingWheat(m,site.simple);
  for (let i = 0; i < 6; i++) {
    const x = -.32 + i*.112;
    m.box(i % 2 ? "#b26130" : "#d8893b",x,.017,.037,.109,.034,.552);
    for (const z of [-.14,.012,.164]) m.part("hip",i % 2 ? "#db9b3a" : "#efb140",x,.043,z,.084,.038,.145);
  }
  const barn = .237 + tier*.091;
  if (!site.simple) threshingYard(site,barn);
  hall(site,-.189,0,-.334,.426,barn,.256);
  if (tier > 1) {
    silo(site,.149,-.323,barn+.029);
    if (tier === 3) {
      silo(site,.348,-.312,barn*.76);
      m.box(metal,.064,barn*.54,-.32,.267,.042,.069);
      m.box(plank,-.24,.059,.356,.224,.118,.104);
      m.box(sapwood,-.24,.093,.356,.233,.019,.117);
    }
  }
  for (const x of [-.37,-.153,.05,.258]) m.box(bark,x,.055,.336,.026,.11,.026);
  m.box(sapwood,-.055,.071,.34,.66,.032,.024);
  for (const [x,z] of [[.342,.024],[.331,.183]])
    m.part("octagon","#ffd54e",x,.067,z,.127,.144,.127,Math.PI/2);
}

const millX = -.05, millZ = -.062, bearing = .179, yaw = Math.PI/4;
type Point = [number, number, number];

export function windmillHub(tier: Site["tier"]): Point {
  return [millX-bearing, .204+tier*.076, millZ+bearing];
}

// Bake the same vanes into the distant model or around a local pivot up close.
function vanes(m: Miniature, coat: string, tier: Site["tier"], [x,hub,z]: Point, simple = false) {
  const r = .197 + tier*.032;
  for (let i = 0; i < 4; i++) {
    const a = .696 + i*Math.PI/2;
    const arm = (l: number, offset: number, length: number, width: number, color: string, depth = .032) => {
      const span = Math.SQRT1_2*r*(Math.cos(a)*l-Math.sin(a)*offset);
      const height = r*(Math.sin(a)*l+Math.cos(a)*offset);
      m.box(color,x+span,hub+height,z+span,r*length,r*width,depth,0,-yaw,a);
    };
    arm(.52,0,1.04,.113,bark,.031);
    arm(.691,.218,.69,.34,"#fff9db");
    arm(.968,.218,.145,.34,coat,.035);
    if (!simple) {
      arm(.691,.388,.69,.025,bark,.036);
      for (let j = 0; j < 5; j++) arm(.357+j*.138,.216,.019,.34,j === 0 ? bark : sapwood,.037);
      arm(.211,0,.051,.16,coat,.043);
    }
  }
}

export function windmillRotor(coat: string, tier: Site["tier"]) {
  const m = new Miniature();
  vanes(m, coat, tier, [0,0,0]);
  return m.finish();
}

export function windmill(site: Site, splitRotor: boolean) {
  const { m, tier, coat, wall, ridge } = site;
  const x = millX, z = millZ, pivot = windmillHub(tier), hub = pivot[1];
  m.part("hip",wall,x,hub*.5,z,.413,hub,.408);
  m.box(ridge,x,.061,z+.17,.088,.122,.038);
  m.part("octagon",coat,x,hub*.69,z,.328,.041,.327);
  workRoof(site,x,hub,z,.356,.112+tier*.016,.352);
  if (!site.simple) millGallery(site,x,z,hub);
  if (!splitRotor) vanes(m, coat, tier, pivot, site.simple);
  m.part("octagon",ridge,x-.113,hub,z+.113,.094,.246,.094,Math.PI/2,0,yaw);
  m.part("octagon",gilt,x-.202,hub,z+.202,.085,.064,.085,Math.PI/2,0,yaw);
  for (const dx of [.214,.329])
    m.part("crystal",sapwood,dx,.069,.226,.116,.138,.119,.02,.22,dx-.32);
  if (tier > 1) {
    hall(site,.235,0,-.169,.3,.304,.274);
    crate(m,.302,0,.046,.115);
    if (tier === 3) {
      silo(site,-.329,-.264,.437);
      m.box(plank,.032,.027,.32,.39,.054,.169);
      for (const dx of [-.102,.035,.165]) crate(m,dx,.054,.32,.115);
    }
  }
}

function logs(m: Miniature, x: number, z: number, count: number) {
  for (let i = 0; i < count; i++) {
    const px = x+(i % 3-1)*.088+(i > 2 ? .044 : 0), y = .053 + (i > 2 ? .082 : 0);
    const length = i % 2 ? .266 : .237;
    m.part("octagon",i % 2 ? bark : "#a35231",px,y,z,.098,length,.098,Math.PI/2);
    m.part("octagon",sapwood,px,y,z+length*.5,.074,.008,.074,Math.PI/2);
  }
}

function chimney(site: Site, x: number, z: number, h: number) {
  const { m, coat, ridge } = site;
  const concrete = site.nation === "determia";
  if (!site.simple) boiler(site,x,z,h);
  m.part("octagon",ridge,x,h*.50,z,.119,h,.119);
  m.part("octagon",concrete ? site.wall : coat,x,h*.42,z,.137,h*.53,.137);
  m.part("octagon",concrete ? coat : pale,x,h*.742,z,.122,.032,.122);
  m.part("octagon",concrete ? site.light : "#c9452d",x,h-.048,z,.145,.054,.145);
  m.part("octagon",metal,x,h-.017,z,.096,.036,.096);
  if (concrete && !site.simple) {
    for (const side of [-1,1])
      m.box(site.trim,x+.062*side,h*.155,z,.025,h*.31,.096);
    m.box(site.wall,x,h*.298,z,.173,.024,.152);
    m.box(ridge,x,h*.293,z+.078,.09,.038,.014);
    m.box(site.light,x,h*.293,z+.087,.06,.018,.006);
  }
}

export function timberWorks(site: Site, sawing: boolean) {
  const { m, tier, coat, trim } = site;
  if (!sawing) {
    // This cabin fits in the working clearing in front of the standing grove.
    hall(site,.012,0,.114,.38,.247+tier*.085,.266);
    if (!site.simple) lumberTools(site);
    logs(m,-.235,.305,tier === 1 ? 3 : 5);
    if (tier >= 2) {
      m.box(trim,.196,.063,.354,.343,.126,.090);
      m.box(sapwood,.207,.127,.354,.394,.033,.124);
      if (tier === 3) {
        m.box(bark,.357,.26,.282,.046,.52,.046);
        m.beam(bark,[.357,.333,.282],[.209,.496,.282],.03);
        m.box(coat,.178,.52,.282,.434,.062,.078);
        m.box(metal,.022,.385,.282,.012,.216,.015);
        m.part("octagon",plank,.022,.269,.282,.074,.242,.074,0,0,Math.PI/2);
      }
    }
    return;
  }
  hall(site,-.038,0,-.152,.562,.228+tier*.064,.351);
  if (!site.simple) sawBench(site);
  logs(m,-.246,.225,5);
  // A large, exposed silver disc in the feed table separates the mill from a lumber yard.
  const x = .128, y = .191, z = .184;
  m.box(bark,x,.071,z,.36,.142,.167);
  m.box(sapwood,x,.135,z,.466,.039,.198);
  m.part("drum","#87a6b9",x,y,z,.294,.041,.294,Math.PI/2);
  for (let i = 0; i < 8; i++) {
    const a = Math.PI*i/7;
    m.box("#d7f3ff",x+.146*Math.cos(a),y+.146*Math.sin(a),z,.062,.049,.044,0,0,a-.38);
  }
  m.part("octagon",metal,x,y+.018,z+.027,.082,.056,.082,Math.PI/2);
  if (tier > 1) {
    chimney(site,.286,-.195,.283+tier*.111);
    for (let i = 0; i < tier; i++)
      m.box(i % 2 ? plank : sapwood,.097,.018+i*.037,.353,.364,.036,.107);
    if (tier === 3) {
      hall(site,-.318,0,-.116,.236,.343,.35);
      chimney(site,.283,-.03,.439);
      crate(m,.356,0,.323,.123);
    }
  }
}

function extractedOre(m: Miniature) {
  for (const [x,h,yaw] of [[.039,.117,.37],[.099,.143,-.37],[.13,.083,-.55]]) {
    m.part("gem",orePigments.copper,x,.121,.341,h*.67,h,h*.71,0,0,yaw);
    m.part("gem",orePigments.glint,x,.128,.35,h*.52,h*.73,h*.62,0,0,yaw);
  }
}

export function mineOreSculpture() {
  const m = new Miniature();
  extractedOre(m);
  return m.finish();
}

export function mine(site: Site, includeStock: boolean) {
  const { m, tier, coat, light } = site;
  const concrete = site.nation === "determia";
  if (includeStock) oreVein(m,1,site.simple);
  // The adit fits inside the landscape cut, aligned with both retained ore seams.
  const x = -.13;
  m.box("#19182c",x,.092,.124,.19,.184,.029);
  for (const side of [-1,1]) {
    m.box(concrete ? site.trim : bark,x+side*.099,.094,.115,.038,.188,.115);
    if (concrete) {
      m.box(site.wall,x+side*.109,.086,.162,.04,.172,.067);
      m.box(site.ridge,x+side*.109,.026,.163,.053,.052,.083);
      if (!site.simple) m.box(light,x+side*.109,.077,.198,.029,.026,.009);
    }
    m.beam(metal,[x+side*.055,.021,.138],[.08+side*.055,.021,.406],.018);
  }
  m.box(concrete ? site.wall : light,x,.166,.132,.243,.034,.107);
  workRoof(site,x,.183,.127,.307,.113,.167);
  m.box(metal,.08,.061,.344,.185,.077,.103);
  m.box(coat,.08,.09,.344,.198,.042,.112);
  for (const dx of [.025,.135])
    m.part("octagon",bark,dx,.044,.401,.068,.018,.068,Math.PI/2);
  extractedOre(m);
  const head = .219 + tier*.097;
  if (!site.simple) windingGear(site,x,head);
  for (const dx of [.128,.27]) m.box(metal,dx,head*.5,.158,.033,head,.068);
  for (let i = 0; i < tier; i++) {
    const y = .043+i*.15;
    m.beam(concrete ? zincRoof : plank,[.128,y,.174],[.27,y+.14,.174],.024);
    m.beam(concrete ? zincRoof : plank,[.27,y,.174],[.128,y+.14,.174],.024);
  }
  m.box(coat,.199,head-.033,.16,.234,.069,.137);
  if (concrete) {
    m.box(site.wall,.199,head-.064,.16,.244,.018,.145);
    m.box(site.materials.glass,.081,head-.028,.16,.012,.035,.096);
  }
  m.part("octagon",gilt,.2,head-.012,.237,.102,.033,.102,Math.PI/2);
  if (tier > 1) {
    m.box(metal,.224,head-.079,.265,.016,.161,.014);
    crate(m,.224,head-.221,.265,.102);
    if (tier === 3) {
      workRoof(site,.199,head,.158,.254,.104,.196);
      for (const z of [.302,.386]) m.box(bark,.344,.054,z,.208,.108,.064);
      m.box(sapwood,.344,.108,.338,.223,.023,.174);
    }
  }
}

export function forge(site: Site) {
  const { m, tier, ridge, coat } = site;
  hall(site,.017,0,.067,.354,.289+tier*.043,.286);
  const x = -.146;
  if (!site.simple) foundry(site,x);
  chimney(site,x,.08,.337+tier*.09);
  m.part("hip",ridge,x,.105,.153,.297,.21,.268);
  m.box("#ff5221",x,.079,.265,.165,.133,.052);
  m.box("#ffde46",x,.064,.287,.086,.097,.031);
  m.box(metal,x,.033,.344,.22,.066,.122);
  m.box("#ff8223",x,.067,.344,.142,.015,.112);
  for (const dx of [.054,.167]) {
    m.box(metal,dx,.045,.297,.099,.09,.137);
    m.part("hip",gilt,dx,.108,.297,.099,.041,.123);
  }
  if (tier > 1) {
    chimney(site,.246,.195,.26+tier*.082);
    m.box(coat,.288,.091,.247,.101,.182,.19);
    if (tier === 3) {
      m.box(bark,.321,.175,.216,.042,.35,.042);
      m.box(metal,.234,.321,.216,.22,.075,.081);
      m.box(stone,.151,.252,.216,.092,.103,.102);
      m.box(gilt,.151,.19,.216,.11,.036,.123);
    }
  }
}
