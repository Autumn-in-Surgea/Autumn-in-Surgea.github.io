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

// The two street fronts of Bagong House meet at a rounded prow. Carry the
// same cornice and tiled roof around the bend, with a triangular light well.
function bagongHouse(lot: Lot) {
  const { country, stone, roof, dark, glass, trim } = lot.p;
  const masonry = country === "determia" ? stone : country === "nosta" ? trim : brick;
  const tile = country === "imperia" ? "#8d3e36" : roof;
  const curve = (i: number, radius: number, y: number): Point => {
    const a = i * Math.PI / 8;
    return [-.241 - radius * Math.cos(a), y, .207 + radius * Math.sin(a)];
  };
  const outline = (y: number, rim = 0): Point[] => [
    [-.441-rim, y, -.453-rim],
    ...Array.from({length:5}, (_,i) => curve(i,.2+rim,y)),
    [.454+rim, y,.407+rim], [.454+rim,y,.139-rim], [-.159+rim,y,-.453-rim],
  ];
  function band(color: string, lower: Point[], upper: Point[]) {
    for (let i = 0; i < lower.length; i++) {
      const j = (i+1) % lower.length;
      lot.face(color, lower[i], lower[j], upper[j], upper[i]);
    }
  }
  band(dark, outline(0), outline(.062));
  band(masonry, outline(.061), outline(.766));
  for (const y of [.064, .292, .515, .742]) {
    const edge = outline(y+.022, .017);
    band(y === .064 ? stone : porcelain, outline(y,.017), edge);
    band(stone, edge, outline(y+.022));
  }

  // Recessed arched shop doors and two rows of brick-framed sash windows.
  for (const side of [true, false]) {
    const d = side ? .441 : .407;
    for (let i = 0; i < 4; i++) {
      const u = side ? -.369 + i*.164 : -.151 + i*.166;
      for (const [low, high] of [[.089,.269],[.338,.48],[.565,.708]]) {
        const arch = country !== "determia" && (low < .1 || country === "ida");
        lot.window(low < .1 ? dark : glass, side, d, u, arch ? .109 : .097, low, high, arch);
        if (lot.simple) continue;
        lot.relief(porcelain,side,d,u,.123,low-.017,low+.003,.021);
        lot.relief(stone,side,d,u,.11,high-.003,high+.014,.018);
        lot.relief(dark,side,d,u,.096,high-.051,high-.039,.01);
      }
      if (country === "determia" || country === "ida")
        lot.relief(stone,side,d-.001,u-.071,.027,.06,.755,country === "ida" ? .031 : .046);
    }
    if (country === "rina") for (const y of [.289,.512])
      lot.relief(roof, side, d, side ? -.12 : .1, .635, y, y+.031, .058);
    if (country === "nosta") for (const y of [.317,.539])
      lot.relief(stone, side, d, side ? -.12 : .1, .629, y, y+.018, .03);
  }

  // The open rails run continuously across the four facets of the corner.
  for (let i = 0; i < 4; i++) {
    for (const y of [.084,.317,.54]) {
      lot.face(dark, curve(i,.204,y), curve(i+1,.204,y), curve(i+1,.204,y+.177), curve(i,.204,y+.177));
      lot.line(porcelain, curve(i,.207,y), curve(i,.207,y+.184), .029);
    }
    for (const y of [.29,.513]) {
      const a = curve(i,.248,y), b = curve(i+1,.248,y);
      lot.face(stone, curve(i,.248,y-.027), curve(i+1,.248,y-.027), b, a);
      lot.face(porcelain, a, b, curve(i+1,.193,y), curve(i,.193,y));
      lot.line(dark, curve(i,.249,y+.071), curve(i+1,.249,y+.071), .014);
      if (!lot.simple) for (const t of [i, i+.5])
        lot.line(dark, curve(t,.245,y), curve(t,.245,y+.073), .01);
    }
  }
  for (const y of [.084,.317,.54])
    lot.line(porcelain,curve(4,.207,y),curve(4,.207,y+.184),.029);

  const inset = (factor: number, y: number) => outline(y).map(([x, , z]): Point =>
    [(x+.118)*factor-.118, y, (z-.089)*factor+.089]);
  const rim = outline(.831,.036);
  band(roof, outline(.76,.036), rim);
  const ridge = inset(country === "determia" ? .956 : country === "rina" ? .85 : .815, 1);
  const court = inset(.59,.933);
  band(tile, rim, ridge);
  band(country === "determia" ? stone : tile, ridge, court);
  band(masonry, court, inset(.59,.836));
  lot.face(dark, ...inset(.59,.836));
  if (!lot.simple) for (const i of [0,1,5,6,7,8]) {
    const [x, , z] = ridge[i];
    lot.line(country === "imperia" ? porcelain : trim, rim[i], [x,.991,z], .014);
  }
  if (!lot.simple) for (const side of [true, false]) {
    const d = side ? .441 : .407;
    for (const u of side ? [-.242, .044] : [-.055, .245]) {
      lot.relief(stone, side, d-.044, u, .117, .843, .914, .081);
      lot.window(dark, side, d+.037, u, .071, .848, .901);
      lot.relief(roof, side, d-.039, u, .142, .913, .932, .089);
    }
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

function stationHall(plot: Lot) {
  const lot = plot.wing(.144,.135,.731,.79);
  // The lower platform canopy runs beside the hall. Keep daylight under
  // the leading edge of the canopy at both scales.
  const platform = plot.wing(-.309,.039,.298,.792);
  platform.course(plot.p.stone, 0, .082, .991, 1);
  for (const z of [-.439,-.147,.147,.439]) {
    platform.course(plot.p.dark,.08,.265,.117,.046,-.231,z);
    if (!platform.simple) for (const x of [-.364,.364])
      platform.line(plot.p.dark, [-.231,.191,z], [x,.261,z], .079);
  }
  platform.course(porcelain,.262,.288,.99,1);
  platform.course(plot.p.roof,.287,.344,1.02,1.025,0,0,"hip");
  const { country, roof, dark, stone, accent, glass } = lot.p;
  lot.course(stone, 0, .082, .971, .851);
  lot.course(stone, .079, .599, .73, .716);
  fanlight(lot, false, .359, .508);
  fanlight(lot, true, .366, .341);
  lot.steps(false, .36, 0, .433, .082, .133);
  lot.course(porcelain, .591, .627, .776, .772);

  // A barrel vault running from the fanlight to the platform. A raised
  // ridge lights the tracks between the four corner turrets.
  const vault = (i: number, z: number): Point =>
    [-.368 * Math.cos(i*Math.PI/8), .625 + .176 * Math.sin(i*Math.PI/8), z];
  const cladding = country === "imperia" ? accent : roof;
  for (let i = 0; i < 8; i++) {
    lot.face(cladding, vault(i,.38), vault(i+1,.38), vault(i+1,-.38), vault(i,-.38));
    if (lot.simple) continue;
    for (const z of [-.38,-.134,.134,.38]) lot.line(porcelain,vault(i,z),vault(i+1,z),.021);
  }
  lot.face(stone, ...Array.from({length:9}, (_,i) => vault(8-i,.38)));
  lot.window(glass, false, .38, 0, .31, .659, .759, true);
  lot.course(porcelain,.773,.811,.271,.642);
  lot.course(glass,.809,.858,.198,.614);
  lot.course(cladding,.856,.893,.248,.661,0,0,"hip");
  if (!lot.simple) for (let i = -2; i <= 2; i++)
    lot.relief(stone, true, .092, .124*i, .027, .809, .858, .036);

  for (const x of [-.363,.363]) for (const z of [-.296,.296]) {
    const top = x > 0 && z > 0 ? 1 : x*z > 0 ? .809 : .674;
    const tower = lot.wing(x,z,.21,.214);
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

// The octagonal reading room stands clear of the low stacks. A tall
// pagoda chimney punctuates the end of the covered entrance walk.
function library(plot: Lot) {
  const { stone, glass, dark, roof, country } = plot.p;
  const lot = plot.wing(-.099,-.113,.844,.867);
  lot.course(dark,0,.052,1,1,0,0,"octagon");
  lot.course(stone,.051,.081,1.067,1.067,0,0,"octagon");
  for (const y of [.079,.239]) {
    lot.course(stone,y,y+.148,.894,.894,0,0,"octagon");
    drumWindows(lot,.894,y,y+.147,2);
    lot.course(porcelain,y+.145,y+.161,.939,.939,0,0,"octagon");
  }
  const stacks = plot.wing(.071,.285,.771,.376);
  stacks.facade(stone,0,.296,.977,.925,2,4,true);
  stacks.course(porcelain,.29,.324,1);
  stacks.course(roof,.322,.394,1.059,1.023,0,0,"hip");
  stacks.steps(false,.46,0,.371,.061,.118);
  if (!lot.simple) stacks.arcade(false,.521,.852,4,.044,.202,.056);

  const chimney = plot.wing(.336,.304,.164,.163);
  chimney.course(stone,.315,.612,.84);
  for (const side of [true,false]) {
    chimney.window(dark,side,.421,0,.294,.464,.575,true);
    if (!lot.simple) for (const s of [-1,1])
      chimney.relief(porcelain,side,.385,s*.379,.144,.363,.59,.099);
  }
  chimney.course(roof,.592,.646,1.274,1.274,0,0,"hip");
  chimney.course(porcelain,.641,.719,.641);
  chimney.course(roof,.715,.763,.977,.977,0,0,"spire4");
  chimney.course(gilt,.752,.792,.152,.147);

  lot.course(dark,.392,.421,.968,.968,0,0,"octagon");
  lot.course(stone,.419,.634,.815,.815,0,0,"octagon");
  drumWindows(lot,.815,.43,.616,3);
  lot.course(porcelain,.607,.642,.869,.869,0,0,"octagon");
  octagonalRoof(lot,.631,.791,1.107);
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

// Nanjing's foreign office: a high flat-roofed central slab and two
// low wings enclosing the arrival court. Full-height pale ribs frame
// the recessed entrance, carrying a single unbroken stone cornice.
function foreignOffice(lot: Lot) {
  const { stone, dark, roof, glass, country } = lot.p;
  const wall = country === "imperia" ? "#b77d59" : stone;
  lot.course(stone,0,.063,.974,.879);
  const rear = lot.wing(0,-.231,.467,.411);
  rear.facade(wall,.062,.523,.986,.943,3,3);
  rear.course(roof,.522,.571,1.031);
  for (const side of [-1,1]) {
    const wing = lot.wing(side*.349,-.094,.249,.67);
    wing.facade(wall,.062,.373,.951,.966,2,2,country === "ida");
    wing.course(porcelain,.371,.397,1.031,1);
    if (country === "nosta") wing.gable(roof,.394,.535,1.092,1.057);
    else if (country === "ida") {
      wing.course(roof,.393,.424,1.057,1.026);
      wing.dome(roof,.422,.093,.972,0,.211);
    } else if (country === "rina") wing.course(roof,.394,.487,1.143,1.113,0,0,"hip");
    else wing.course(roof,.393,.432,1.103,1.042);
  }
  const center = lot.wing(-.067,.163,.467,.441);
  center.facade(wall,.062,.867,.999,.997,4,3);
  center.course(porcelain,.862,.904,1.087,1.082);
  center.course(roof,.902,.932,1.145,1.127);
  for (const side of [false,true]) {
    center.relief(dark,side,.498,0,.699,.064,.426,.022);
    for (const x of [-.359,-.116,.116,.359]) {
      center.relief(porcelain,side,.625,x,.085,.063,.417,.083);
      center.relief(stone,side,.483,x,.071,.447,.883,.093);
      if (!lot.simple) {
        center.relief(stone,side,.687,x,.123,.365,.422,.083);
        center.relief(gilt,side,.531,x,.124,.809,.859,.081);
      }
    }
    center.relief(roof,side,.498,0,.927,.407,.447,.311);
    center.window(glass,side,.526,0,.397,.106,.338);
    center.steps(side,.62,0,.71,.065,.183);
  }
  center.course(dark,.929,.968,.781,.739);
  center.course(country === "imperia" ? gilt : stone,.965,.985,.844,.814);
  center.course(roof,.982,1,.823,.793);
  if (country === "determia") streetClock(center,.607,.612,.347);
}

export function civicLandmarkVariant(lot: Lot, stage: number, style: 1 | 2) {
  if (stage === 3) return style === 1 ? bagongHouse(lot) : stationHall(lot);
  return style === 1 ? library(lot) : foreignOffice(lot);
}
