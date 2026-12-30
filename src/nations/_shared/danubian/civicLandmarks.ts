import { gilt, porcelain, type Lot } from "./cityMasonry";
import { lantern, ribbedDome } from "./cityRoofs";

type Point = [number, number, number];
const brick = "#ba5840";

// Place each window on its own tangent rather than crossing a corner of
// the octagonal masonry. The camera sees the four south and west facets.
function drumWindows(lot: Lot, span: number, low: number, high: number, bays: number) {
  const { glass, country, dark } = lot.p;
  const pitch = span * .34 / bays;
  for (const i of [-3,-2,-1,0]) {
    const a = (i + .5) * Math.PI / 4, x = Math.sin(a), z = Math.cos(a);
    const wall = (u: number, h: number, d = .004): Point =>
      [(span * .462 + d) * x + z * u, low + h * (high - low), (span * .462 + d) * z - x * u];
    for (let j = 0; j < bays; j++) {
      const u = (j - (bays - 1) / 2) * pitch, w = pitch * .32;
      const spring = country === "determia" ? .84 : .65;
      lot.face(glass, wall(u-w,.11), wall(u+w,.11), wall(u+w,spring),
        wall(u+w*.54,.89), wall(u-w*.54,.89), wall(u-w,spring));
      if (lot.simple) continue;
      lot.line(porcelain, wall(u-w*1.26,.1,.01), wall(u+w*1.26,.1,.01), .022);
      lot.line(dark, wall(u-w,.56,.009), wall(u+w,.56,.009), .013);
      if (country !== "determia")
        lot.line(porcelain, wall(u-w*.61,.91,.01), wall(u+w*.61,.91,.01), .019);
    }
    if (!lot.simple)
      lot.line(lot.p.stone, wall(-span*.186,.035,.007), wall(-span*.186,.974,.007), .032);
  }
}

// A flush dial keeps the clock readable without a pair of cylinders when
// the entire housing covers only a few screen pixels.
function streetClock(lot: Lot, y: number, depth: number, diameter: number) {
  if (!lot.simple) return lot.clock(y,depth,diameter,false);
  for (const [size,d,paint] of [[.5,.003,lot.p.dark],[.382,.006,porcelain]] as const) {
    lot.face(paint,...Array.from({length:10}, (_,i): Point => {
      const a=i*Math.PI/5;
      return [size*diameter*Math.cos(a),y+size*diameter*lot.width/lot.height*Math.sin(a),depth+d];
    }));
  }
  lot.window(lot.p.dark,false,depth+.008,0,diameter*.089,y-.005,y+diameter*.21);
  lot.window(lot.p.dark,false,depth+.009,diameter*.116,diameter*.247,y-.007,y+.007);
}

// The sighting ring faces the board camera, even on a narrow street plot.
function sightingRing(lot: Lot, low: number) {
  const radius = (1-low)/2;
  const point = (i: number, scale: number): Point => {
    const angle = Math.PI * i / 6;
    const d = radius * Math.cos(angle) * scale * Math.SQRT1_2;
    return [d*lot.height/lot.width, 1-radius + radius*Math.sin(angle)*scale, d*lot.height/lot.depth];
  };
  for (let i=0; i<12; i++)
    lot.face(gilt, point(i,.72), point(i,1), point(i+1,1), point(i+1,.72));
  lot.course(lot.p.accent, low+.47*radius, 1-.47*radius, radius, radius, 0,0,"gem");
}

// Hankou's brick water tower. The lookout overhangs the narrower shaft,
// which keeps the paired lancets legible between the pale belt courses.
function waterTower(lot: Lot) {
  const { country, stone, dark, trim, roof } = lot.p;
  const wall = country === "imperia" ? brick : country === "nosta" ? trim : stone;
  lot.course(dark, 0,.055,.904,.904,0,0,"octagon");
  lot.course(stone,.054,.108,.856,.856,0,0,"octagon");
  lot.course(wall,.107,.605,.647,.647,0,0,"octagon");
  for (const y of [.113,.277,.441]) {
    drumWindows(lot,.647,y,y+.142,2);
    lot.course(porcelain,y+.141,y+.161,.686,.686,0,0,"octagon");
  }
  lot.course(dark,.598,.632,.717,.717,0,0,"octagon");
  lot.course(roof,.631,.667,.815,.815,0,0,"octagon");
  lot.course(stone,.666,.767,.747,.747,0,0,"octagon");
  drumWindows(lot,.747,.671,.762,3);
  lot.course(roof,.765,.804,.834,.834,0,0,"octagon");
  if (country === "imperia") {
    lot.course(dark,.801,.819,.742,.742,0,0,"octagon");
    for (let i=0; i<8; i++) {
      const a = i * Math.PI / 4;
      lot.course(stone,.794,.851,.078,.078,.354*Math.cos(a),.354*Math.sin(a));
    }
    lantern(lot,.817,.926,.344,porcelain,dark);
    lot.course(roof,.924,.98,.405,.405,0,0,"hip");
    lot.course(gilt,.968,1,.083,.083,0,0,"gem");
  } else if (country === "determia") {
    lot.course(stone,.803,.959,.325,.322);
    lot.window(dark,true,.163,0,.249,.837,.934);
    streetClock(lot,.877,.164,.245);
    lot.course(roof,.958,1,.424,.378);
  } else if (country === "rina") {
    lot.course(trim,.802,.85,.653,.653,0,0,"hip");
    sightingRing(lot,.84);
  } else {
    const onion = country === "nosta";
    ribbedDome(lot,roof,.802,.176,onion ? .523 : .722,onion,gilt);
    lot.course(gilt,.962,1,.064,.064,0,0,"gem");
  }
}

// One semicircular fanlight spans all three street doors at Dazhimen.
function fanlight(lot: Lot, side: boolean, depth: number, width: number) {
  const { glass, dark, country } = lot.p;
  const center = lot.wall(side,0,.353,depth+.013);
  const rim = (i: number, size: number, d: number) => lot.wall(side,
    width*.5*size*Math.cos(Math.PI*i/10), .353+.208*size*Math.sin(Math.PI*i/10), depth+d);
  const arc = (r: number, d: number) => Array.from({length:11}, (_,i) => rim(i,r,d));
  lot.face(porcelain,...arc(1.12,.005));
  lot.face(glass,...arc(1,.009));
  for (const i of [2,4,6,8]) {
    if (lot.simple) lot.face(porcelain,center,rim(i-.21,1,.013),rim(i+.21,1,.013));
    else lot.line(porcelain,center,rim(i,1,.013),.015);
  }
  if (country === "determia" && !side) streetClock(lot,.403,depth+.026,.137);
  else lot.relief(gilt,side,depth+.013,0,.091,.32,.39,.019);
  for (const i of [-1,0,1])
    lot.bay(side,depth,i*width*.31,width*.204,.083,.301,false,dark);
  lot.relief(porcelain,side,depth,0,width*1.18,.303,.338,.064);
}

function stationHall(lot: Lot) {
  const { country, roof, dark, stone, accent } = lot.p;
  lot.course(stone,0,.082,.939,.853);
  lot.course(stone,.082,.579,.777,.673);
  fanlight(lot,false,.337,.423);
  fanlight(lot,true,.389,.342);
  lot.steps(false,.36,0,.398,.082,.13);
  lot.course(porcelain,.578,.611,.825,.728);
  if (country === "nosta") lot.gable(roof,.609,.797,.871,.773);
  else lot.course(country === "imperia" ? accent : roof,.61,.766,.869,.751,0,0,"hip");

  for (const x of [-.327,.327]) for (const z of [-.274,.274]) {
    // Vary the shoulder height to leave all four corner caps visible.
    const top = x*z>0 ? 1 : x>0 ? .765 : .885;
    const tower = lot.wing(x,z,.246,.261);
    tower.facade(stone,.064,top-.223,.908,.887,2,1,true);
    tower.course(dark,top-.238,top-.211,1);
    tower.course(porcelain,top-.211,top-.125,.883);
    for (const side of [true,false]) {
      tower.window(dark,side,.442,0,.482,top-.204,top-.139,true);
      if (!lot.simple) for (const u of [-.375,.375]) {
        tower.relief(porcelain,side,.432,u,.1,top-.208,top-.13,.058);
        tower.relief(stone,side,.429,u,.138,top-.146,top-.125,.088);
      }
    }
    tower.course(gilt,top-.132,top-.112,1.074);
    if (country === "ida") {
      tower.dome(roof,top-.113,.103,1.106);
      tower.course(gilt,top-.033,top,.166,.166,0,0,"gem");
    }
    else if (country === "determia") {
      tower.course(stone,top-.112,top-.049,.929);
      tower.course(roof,top-.05,top,1.189);
    } else {
      const layered = country === "rina";
      if (layered) tower.course(roof,top-.113,top-.069,1.246,1.246,0,0,"hip");
      tower.course(roof,top-(layered ? .073 : .112),top-.019,layered ? .853 : 1.128,layered ? .853 : 1.128,
        0,0,country === "nosta" ? "spire4" : "hip");
      tower.course(gilt,top-.042,top,.155,.155,0,0,"gem");
    }
  }
}

// Eight shallow facets rise from a flared skirt, then pitch up to the
// lantern. Bands share vertices, avoiding seams between the sloping faces.
function octagonalRoof(lot: Lot, low: number, top: number, span: number) {
  const p = (i: number, radius: number, y: number): Point => {
    const a = Math.PI*i/4;
    return [span*radius*Math.sin(a),low+(top-low)*y,span*radius*Math.cos(a)];
  };
  for (let i=0; i<8; ++i) {
    const j=i+1;
    lot.face(gilt,p(i,.5,0),p(j,.5,0),p(j,.5,.154),p(i,.5,.154));
    lot.face(lot.p.roof,p(i,.5,.154),p(j,.5,.154),p(j,.303,.46),p(i,.303,.46));
    lot.face(lot.p.roof,p(i,.303,.46),p(j,.303,.46),p(j,.114,1),p(i,.114,1));
    if (!lot.simple) {
      lot.line(lot.p.dark,p(i,.5,.154),p(i,.303,.46),.015);
      lot.line(lot.p.dark,p(i,.303,.46),p(i,.114,1),.015);
    }
  }
  lot.face(gilt,...Array.from({length:8},(_,i)=>p(i,.114,1)));
}

// The hilltop library's reading rooms support a two-tier octagonal crown.
function library(lot: Lot) {
  const { stone, glass, dark, roof, country } = lot.p;
  lot.course(stone,0,.064,.963,.906);
  lot.facade(stone,.062,.442,.813,.772,2,4,true);
  lot.steps(false,.432,0,.46,.064,.068);
  for (const side of [true,false]) {
    const reach = side ? .467 : .447;
    if (!lot.simple) lot.arcade(side,reach,.787,4,.065,.269,.045);
    lot.relief(porcelain,side,reach-.044,0,.921,.265,.289,.065);
  }
  lot.course(dark,.438,.458,.914,.854);
  lot.course(roof,.457,.529,.979,.937,0,0,"hip");
  for (const u of [-.333,.333]) {
    lot.course(stone,.461,.594,.099,.099,u,u);
    lot.course(roof,.59,.622,.147,.147,u,u,"hip");
    lot.course(porcelain,.614,.668,.064,.064,u,u);
    lot.course(roof,.664,.724,.094,.094,u,u,"spire4");
  }
  lot.course(stone,.491,.689,.652,.652,0,0,"octagon");
  drumWindows(lot,.652,.537,.681,2);
  octagonalRoof(lot,.679,.795,.812);
  if (country === "rina") lantern(lot,.762,.844,.381,porcelain,glass);
  else lantern(lot,.762,.864,.441,porcelain,glass);
  if (country === "determia") {
    lot.course(roof,.858,.9,.61,.61,0,0,"octagon");
    lot.course(stone,.898,.969,.348,.325);
    lot.course(roof,.968,1,.412,.407);
  } else if (country === "nosta" || country === "ida") {
    const onion = country === "nosta";
    ribbedDome(lot,roof,.863,.119,onion ? .438 : .551,onion,gilt);
    lot.course(gilt,.962,1,.048,.048,0,0,"gem");
  } else if (country === "rina") {
    lot.course(roof,.843,.886,.584,.584,0,0,"hip");
    sightingRing(lot,.882);
  } else {
    octagonalRoof(lot,.856,.965,.658);
    lot.course(gilt,.946,1,.088,.088,0,0,"gem");
  }
}

// Nanjing's foreign office: a four-storey centre projects beyond two lower
// wings. A recessed entrance and a broad lintel shelter the front steps.
function foreignOffice(lot: Lot) {
  const { stone, dark, roof, glass, country } = lot.p;
  const wall = country === "imperia" ? "#b77d59" : stone;
  lot.course(stone,0,.074,.954,.908);
  for (const side of [-1,1]) {
    const wing = lot.wing(side*.34,-.069,.248,.688);
    wing.facade(wall,.072,.635,.952,.977,3,2,country === "ida");
    wing.course(porcelain,.632,.665,1.018,.995);
    if (country === "nosta") wing.gable(roof,.663,.814,1.091,1.068);
    else if (country === "ida") {
      wing.course(roof,.664,.691,1.047,1.056);
      lot.dome(roof,.687,.12,.258,side*.34,-.083);
    } else if (country === "rina") wing.course(roof,.664,.785,1.124,1.103,0,0,"hip");
    else wing.course(roof,.663,.707,1.107,1.069);
  }
  const center = lot.wing(0,-.012,.452,.758);
  center.facade(wall,.073,.839,.981,.946,4,3);
  center.course(porcelain,.833,.864,1.078,1.022);
  center.course(roof,.863,.91,1.123,1.062);
  lot.relief(dark,false,.343,0,.327,.074,.37,.012);
  for (const x of [-.184,-.067,.067,.184]) {
    lot.course(porcelain,.074,.37,.046,.112,x,.391);
    if (!lot.simple) lot.course(stone,.317,.374,.071,.124,x,.399);
  }
  lot.course(roof,.363,.394,.469,.178,0,.392);
  lot.steps(false,.367,0,.385,.074,.13);
  if (!lot.simple) {
    for (const side of [true,false]) for (let i=-2; i<=2; i++) {
      const u = .172*i;
      center.relief(porcelain,side,.464,u,.074,.793,.841,.073);
      center.relief(gilt,side,.482,u,.103,.819,.842,.066);
    }
    lot.window(glass,false,.356,0,.132,.115,.282);
    lot.relief(gilt,false,.476,0,.17,.367,.387,.011);
  }
  if (country === "determia") {
    lot.course(stone,.909,.975,.28,.307,.064,-.045);
    lot.course(roof,.974,1,.342,.357,.064,-.045);
  } else {
    lot.course(dark,.908,.956,.341,.429);
    for (const side of [true,false])
      lot.window(glass,side,side ? .171 : .215,0,.273,.915,.949);
    if (country === "imperia") {
      lot.course(gilt,.954,.971,.393,.48);
      lot.course(roof,.969,1,.379,.464);
    } else lot.course(roof,.954,1,.381,.475,0,0,"hip");
  }
}

export function civicLandmarkVariant(lot: Lot, stage: number, style: 1 | 2) {
  if (stage === 3) return style === 1 ? waterTower(lot) : stationHall(lot);
  return style === 1 ? library(lot) : foreignOffice(lot);
}
