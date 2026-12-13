import type { MonumentId } from "../../../game/types";
import { bark, crate, gilt, glass, hall, pale, plank, roof, stone, type Site } from "./ruralKit";
import { cascade, ceremonialGate, foldedWings, gallery, orrery, tombWalk, tradeCourt, vendor } from "./civicCraft";
import { bellCourt, cliffTablet, pearlBasin, templeApproach } from "./templeCourts";
import { libraryFloor } from "./determiaWorks";

type Shrine = "temple" | "forestTemple" | "mountainTemple" | "waterTemple";
type Civic = "market" | Shrine | MonumentId;
const jade = "#139477", leaves = "#77c251", blossom = "#ff787f";

function cypress({ m }: Site, x: number, z: number, h: number) {
  m.part("octagon",bark,x,h*.15,z,h*.13,h*.30,h*.13);
  m.part("whorl",jade,x,h*.53,z,h*.36,h*.75,h*.36);
  m.part("spire",leaves,x,h*.78,z,h*.26,h*.44,h*.26);
}

function canopy(site: Site, x: number, y: number, z: number, w: number, d: number) {
  const { m, coat, ridge } = site;
  if (!site.simple) vendor(site,x,y,z,w,d);
  for (const dir of [-1,1]) m.box(ridge,x+dir*w*.42,y*.5,z,.019,y,.024);
  for (let i = -2; i <= 2; i++) {
    const dx = x+i*w*.20, color = i % 2 ? pale : coat;
    m.box(color,dx,y,z,w*.20,.033,d,.223);
    m.box(color,dx,y-d*.149,z+d*.469,w*.20,.05,.021);
  }
  m.box(plank,x,.043,z+.022,.91*w,.086,.65*d);
  for (const dir of [-1,0,1])
    m.part("crown",dir ? gilt : jade,x+dir*w*.26,.098,z+.052,w*.22,.066,.44*d);
}

function market(site: Site, grand: boolean) {
  const { m, tier, coat, wall, ridge } = site;
  const h = (grand ? .362 : .25)+tier*.088;
  if (!site.simple) tradeCourt(site,grand,h);
  if (grand) {
    // A pair of silk awnings at the foot of a vaulted exchange.
    m.part("octagon",wall,.016,h*.234,-.103,.406,h*.468,.383);
    m.part("octagon",coat,.016,h*.391,-.103,.418,.045,.398);
    roof(site,.016,h*.464,-.103,.458,h*.536,.401,"exchange");
    m.part("octagon",gilt,.016,h,-.103,.045,.026,.045);
    m.part("gem",gilt,.016,h+.034,-.103,.067,.075,.067);
    canopy(site,-.163,.21,.17,.309,.182);
    canopy(site,.17,.21,.17,.309,.182);
  } else {
    hall(site,.025,0,-.091,.45,h,.31);
    canopy(site,.013,.176,.132,.45,.225);
    crate(m,-.318,0,.034,.126);
    m.part("octagon",gilt,.026,h*.517,.081,.127,.038,.127,Math.PI/2);
  }
  if (tier > 1) {
    // Quiet zinc roofs on the wings keep the striped market awning in focus.
    const wing = { ...site, coat: "#7390a1" };
    const x = grand ? -.306 : .32;
    hall(wing,x,0,-.113,.188,h*.69,.326);
    crate(m,x,0,.095,.103);
    if (tier === 3) {
      hall(wing,-x,0,-.202,.177,h*.58,.283);
      m.box(ridge,.191,.025,.315,.289,.05,.118);
      for (const dx of [.126,.252]) crate(m,dx,.05,.311,.119);
      crate(m,-.229,0,.307,.123);
    }
  }
}

function shrine(site: Site, type: Shrine) {
  const { m, tier, coat, wall, ridge, trim } = site;
  const concrete = site.nation === "determia";
  const mountain = type === "mountainTemple", forest = type === "forestTemple", sea = type === "waterTemple";
  const x = mountain ? .084 : forest ? -.061 : 0;
  const z = mountain ? .231 : forest ? .096 : -.033;
  const h = .319+.103*tier, w = mountain || forest ? .305 : .456;
  const base = .061;
  if (sea) {
    if (!site.simple) pearlBasin(site,z,h);
    // Temple on piles with a circumferential pearl basin.
    for (const dir of [-1,1]) for (const end of [-1,1]) {
      m.part("octagon",ridge,dir*.19,.058,z+end*.19,.067,.116,.067);
      if (concrete) m.box(wall,dir*.19,.143,z+end*.19,.064,.096,.064);
      else m.part("gem",glass,dir*.19,.158,z+end*.19,.087,.134,.087);
    }
    m.part("octagon",coat,x,.067,z,.57,.071,.57);
    m.part("octagon",wall,x,.101,z,.629,.022,.629);
    // Pearl held by a rising fan of shell segments. The pendant crest and
    // the colour of the reflected canopy still identify the owner.
    roof(site,x,.105,z,.386,.112,.383,"plinth");
    m.part("octagon",gilt,x,.194,z,.215,.051,.217);
    for (let i = 0; i < 8; i++) {
      const a = Math.PI*i/4;
      const dx = Math.sin(a), dz = Math.cos(a);
      const top = h - (i > 4 || i < 2 ? .211 : .086);
      if (concrete) {
        const angle = Math.PI*i/4;
        m.beam(wall,[dx*.113,.138,z+dz*.113],[dx*.222,top,z+dz*.222],.077);
        m.box(ridge,dx*.222,top,z+dz*.222,.089,.072,.084,0,angle);
        m.box(site.light,dx*.222,top+.026,z+dz*.222,.079,.04,.09,0,angle);
        m.box(coat,dx*.222,top+.056,z+dz*.222,.113,.022,.113,0,angle);
      } else {
        m.beam(i % 2 ? coat : trim,[dx*.069,.173,z+dz*.069],[dx*.222,top,z+dz*.222],.058);
        m.part("gem",i % 2 ? glass : wall,dx*.222,top,z+dz*.222,.125,.163,.124);
      }
    }
    m.part("crown",glass,x,.19+h*.22,z,.216,.245,.216);
    m.part("crown",pale,x-.018,.198+h*.22,z+.018,.202,.219,.202);
    if (tier > 1) for (const side of [-1,1]) {
      const dx = side*.314;
      m.part("octagon",ridge,dx,.099,z,.099,.198,.099);
      m.part("gem",gilt,dx,.215,z,.074,.114,.074);
      if (tier === 3) roof(site,dx,.266,z,.155,.082,.161);
    }
    return;
  } else {
    m.box(stone,x,.023,z,w,.046,w*.8);
    m.box(wall,x,.052,z,w*.94,.022,w*.774);
  }
  if (!site.simple) templeApproach(site,x,z,w,mountain);
  if (mountain) {
    if (!site.simple) cliffTablet(site,x,z,h);
    // The split stone tablet rises above two squat lamp piers.
    m.part("hip",ridge,x,(base+h*.739)/2,z,w*.51,h*.739-base,.144);
    m.part("gem",gilt,x,h*.426,z+.065,w*.263,h*.35,.065);
    roof(site,x,h*.739,z,w*.8,h*.261,.187,"tablet");
    for (const side of [-1,1]) {
      m.box(wall,x+.121*side,.093,z+.063,.057,.186,.069);
      if (concrete) {
        m.box(wall,x+.077*side,h*.409,z,.046,h*.706,.152);
        m.box(ridge,x+.121*side,.214,z+.063,.05,.058,.058);
        m.box(site.light,x+.121*side,.215,z+.094,.031,.039,.011);
        m.box(coat,x+.121*side,.247,z+.063,.069,.021,.081);
      } else m.part("gem",coat,x+.121*side,.206,z+.063,.059,.104,.063);
    }
  } else {
    const lintel = h*(forest ? .69 : .735);
    const chain = site.simple || forest ? 0 : .061*(tier-1);
    if (!site.simple) bellCourt(site,x,z,w,lintel,forest,chain);
    for (const side of [-1,1]) for (const dir of [-1,1]) {
      m.box(trim,x+w*.301*side,(base+lintel)/2,z+w*.239*dir,w*.098,lintel-base,w*.095);
      m.box(concrete ? ridge : gilt,x+w*.301*side,base+.03,z+w*.239*dir,w*.119,.06,w*.115);
      if (concrete) {
        m.box(wall,x+w*.343*side,(base+lintel)/2,z+w*.239*dir,w*.06,lintel-base,w*.133);
        m.box(coat,x+w*.301*side,lintel-.042,z+w*.239*dir,w*.151,.03,w*.143);
      }
    }
    roof(site,x,lintel,z,w,h-lintel,w*.85);
    if (forest) {
      for (const side of [-1,1]) {
        m.beam(bark,[x,.098,z],[x+.144*side,lintel-.006,z],.043);
        m.part("crown",jade,x+.155*side,lintel-.028,z,.147,.109,.15);
      }
      m.part("hip",ridge,x,.114,z,.126,.11,.127);
      m.part("crystal",jade,x,.232,z,.12,.183,.123);
      m.part("gem",gilt,x,.228,z+.053,.076,.143,.051);
    } else {
      // On a tall bell tower the chain grows with the clearance, keeping
      // the bell and clapper visible below the eaves from the board camera.
      const bearing = lintel-chain;
      m.part("octagon",gilt,x,bearing-.089,z,.151,.171,.147);
      m.part("octagon","#f99023",x,bearing-.169,z,.191,.037,.193);
      m.part("gem",ridge,x,bearing-.205,z,.036,.063,.037);
    }
  }
  if (tier > 1) {
    const front = z+w*.375;
    m.box(stone,x,.019,front+.029,w*.59,.038,.092);
    m.box(pale,x,.033,front,w*.59,.036,.049);
    if (tier === 3) {
      if (forest || mountain) {
        m.box(ridge,x,h*.662,z,w*.78,.055,w*.571);
        for (const side of [-1,1]) m.part("gem",gilt,x+side*w*.33,h*.59,z+.076,.036,.098,.033);
      } else for (const side of [-1,1]) {
        const dx = side*.292;
        m.part("octagon",ridge,dx,.111,.003,.092,.222,.092);
        m.part("octagon",pale,dx,.241,.003,.11,.09,.11);
        roof(site,dx,.281,.003,.165,.074,.155);
      }
    }
  }
}

function gate(site: Site) {
  const {m,tier,wall,coat,ridge} = site;
  const h = .266+tier*.103;
  if (!site.simple) ceremonialGate(site,h);
  for (const side of [-1,1]) {
    const x = side*.183;
    m.box(ridge,x,.042,0,.197,.084,.28);
    m.box(wall,x,(h+.081)/2,0,.141,h-.081,.184);
    m.box(coat,x,h*.49,.093,.072,h*.47,.018);
    m.box(gilt,x,h-.072,0,.158,.042,.213);
    if (tier >= 2) {
      m.box(ridge,x,.101,0,.205,.052,.245);
      m.part("gem",gilt,x,h*.5,.11,.056,.098,.022);
      if (tier === 3) hall(site,x*1.735,0,-.089,.182,h*.6,.21);
    }
  }
  m.box(ridge,0,h-.023,0,.594,.071,.238);
  roof(site,0,h,0,.715,.131,.293,"gate");
  m.part("octagon",gilt,0,h-.05,.124,.131,.048,.131,Math.PI/2);
}

function cenotaph(site: Site) {
  const { m, tier, wall, coat, ridge } = site;
  const h = .169+tier*.07;
  if (!site.simple) tombWalk(site,h);
  for (let i = 0; i < 3; i++) {
    const s = .509-i*.058;
    m.box(i === 1 ? coat : wall,0,h*(i+.5)/3,-.039,s,h/3,s);
  }
  m.box(ridge,0,h*.48,.159,.12,h*.96,.112);
  roof(site,0,h,-.039,.399,.125,.398,"plinth");
  m.part("gem",gilt,0,h+.145,-.039,.117,.10,.117);
  if (tier >= 2) {
    for (let i = 0; i < 4; i++)
      m.box(pale,0,.019+i*.039,.289-i*.035,.184,.038,.047);
    if (tier === 3) for (const dir of [-1,1]) {
      cypress(site,dir*.302,-.221,.361);
      cypress(site,dir*.296,.147,.252);
    }
  }
}

// A national base supports each of the three ceremonial figures.
function dais(site: Site, h: number) {
  const { m, coat, wall } = site;
  m.part("octagon",wall,0,h*.215,0,.396,h*.43,.396);
  m.part("octagon",coat,0,h*.365,0,.401,.034,.401);
  roof(site,0,h*.424,0,.319,h*.576,.285,"plinth");
  m.part("octagon",gilt,0,h-.018,0,.16,.038,.16);
}

function peace(site: Site) {
  const { m, tier, coat } = site;
  const h = .08+.094*tier;
  if (!site.simple) foldedWings(site,h);
  dais(site,h);
  // Wide ivory dove with golden beak and two stepped fans of feathers.
  m.part("crown",pale,0,h+.096,0,.167,.157,.283,-.331);
  m.part("crown",pale,0,h+.146,.126,.129,.126,.12);
  m.part("spire",gilt,0,h+.148,.213,.064,.092,.062,Math.PI/2);
  for (const dir of [-1,1]) {
    for (let i = 0; i < 3; i++) {
      const a = .130+.024*i;
      m.part("gem",i === 2 ? "#cce8ff" : "#fffbee",dir*a,h+.149,.066-i*.074,.104,a*2.12,.129,-.28,0,-dir*(.84+.079*i));
    }
    if (tier >= 2) {
      m.part("gem",jade,dir*.12,.093,.162,.083,.157,.083,0,0,dir*.45);
      if (tier === 3) {
        m.box(coat,dir*.241,.092,-.173,.069,.184,.089);
        m.part("gem",gilt,dir*.241,.211,-.173,.103,.109,.105);
      }
    }
  }
}

function eye(site: Site) {
  const { m, tier, coat, ridge } = site;
  const h = .062+.103*tier;
  dais(site,h);
  const y = h+.167;
  if (!site.simple) orrery(site,h,y);
  // Brass meridian rings around the suspended blue lens.
  for (let ring = 0; ring < tier; ring++) {
    const radius = .176+.032*ring, yaw = -.64+ring*1.13;
    const point = (i: number): [number,number,number] => {
      const a = i*Math.PI/7;
      return [radius*Math.cos(a)*Math.cos(yaw),y+radius*Math.sin(a),-radius*Math.cos(a)*Math.sin(yaw)];
    };
    for (let i = 0; i < 14; i++) m.beam(ring % 2 ? coat : gilt,point(i),point(i+1),.025);
  }
  m.part("crown",glass,0,y,0,.246,.246,.246);
  m.part("octagon",ridge,-.071,y+.041,.079,.113,.057,.113,1.22,-.71);
  m.part("gem",pale,-.099,y+.063,.097,.047,.057,.059);
}

function park(site: Site) {
  const { m, tier, coat, wall } = site;
  const h = .237+.085*tier;
  if (!site.simple) cascade(site,h);
  m.part("octagon",wall,-.035,.045,.083,.402,.09,.336);
  m.part("octagon",glass,-.035,.093,.083,.357,.011,.277);
  m.part("octagon",coat,-.035,.167,.083,.064,.156,.068);
  m.part("octagon",wall,-.035,.237,.083,.222,.033,.192);
  m.part("spire",glass,-.035,(h+.246)/2,.083,.066,h-.246,.061);
  roof(site,.136,.175,-.156,.221,.099,.214);
  for (const dir of [-1,1]) m.box(bark,.136+.067*dir,.091,-.153,.031,.182,.039);
  for (let i = 0; i < tier; i++) {
    const x = [-.202,.271,-.017][i], z = [-.111,.109,-.229][i];
    m.box(bark,x,h*.268,z,.049,h*.536,.049);
    m.part("crown",i === 1 ? jade : blossom,x,h*.652,z,.239,h*.619,.23);
    m.part("crown",i === 1 ? leaves : "#ffb2a3",x-.071,h*.574,z+.075,.151,h*.361,.161);
  }
}

function tower(site: Site) {
  const { m, tier, coat, wall, ridge } = site;
  const stories = tier+1;
  for (let i = 0; i < stories; i++) {
    const w = .324-.037*i, y = i*.157;
    if (site.nation === "determia") {
      libraryFloor(site,w,y,i);
      continue;
    }
    if (!site.simple) gallery(site,w,y);
    m.box(i % 2 ? wall : ridge,0,y+.063,0,w*.69,.126,w*.69);
    m.box(i % 2 ? ridge : wall,0,y+.063,w*.348,w*.34,.071,.018);
    roof(site,0,y+.116,0,w,.071,w);
  }
  const h = stories*.157;
  if (site.nation === "determia") {
    m.box(wall,-.047,h+.031,-.027,.141,.063,.116);
    m.box(coat,-.047,h+.062,-.027,.149,.016,.122);
    m.box(ridge,-.036,h+.102,-.017,.015,.131,.015);
    m.box(site.light,-.003,h+.135,-.017,.062,.028,.013);
  } else {
    m.part("spire",coat,0,h+.066,0,.11,.131,.11);
    m.part("gem",gilt,0,h+.131,0,.074,.094,.074);
  }
  if (tier === 3) for (const dir of [-1,1]) hall(site,dir*.224,0,-.189,.214,.28,.226);
}

export function civicGround(site: Site, type: Civic) {
  switch (type) {
    case "market": case "grandBazaar": return market(site,type === "grandBazaar");
    case "temple": case "forestTemple": case "waterTemple": case "mountainTemple": return shrine(site,type);
    case "altarOfPeace": return peace(site);
    case "emperorTomb": return cenotaph(site);
    case "gateOfPower": return gate(site);
    case "parkOfFortune": return park(site);
    case "eyeOfGod": return eye(site);
    case "towerOfWisdom": return tower(site);
  }
}
