import { gilt, porcelain, type Lot } from "./cityMasonry";
import { clerestory, lantern, mansard, ribbedDome } from "./cityRoofs";
import { balcony } from "./streets";

// The lift house sits at the back of Determia's terraces. Its far parapet
// keeps the clock visible under the map camera as the city grows.
function hoist(lot: Lot, low: number, span: number, offset: number) {
  const room = lot.wing(offset, -offset, span, span);
  const { roof, stone, dark } = lot.p;
  room.course(stone, low, .968, .9);
  for (const side of [true,false]) {
    room.window(dark, side, .45, 0, .732, low + .016, .955);
    if (!lot.simple) for (const u of [-.13,.13])
      room.relief(porcelain, side, .45, u, .067, low+.01, .965, .032);
  }
  room.course(roof, .964, 1, 1);
}

// Tianjin row apartments. Parallel red roofs step down towards the street.
// The rough brick appears in short groups at the window jambs and corners.
function brickApartments(lot: Lot) {
  const { country, roof, trim, stone, dark } = lot.p;
  const brick = country === "imperia" ? "#bd5b3d" : country === "nosta" ? trim : stone;
  lot.facade(brick, 0, .513, .837, .813, 3, 4, true);
  lot.course(porcelain, .508, .536, .907, .889);
  for (const side of [true,false]) {
    const d = side ? .419 : .407;
    for (const u of [-.215,.215]) {
      balcony(lot, side, d, u, .322, .187, .068, .075);
      if (!lot.simple) for (const sign of [-1,1]) {
        const x = u + sign*.172;
        for (let i=0; i<4; ++i)
          lot.relief(i%2 ? stone : porcelain, side, d, x, i%2 ? .046 : .082, .243+i*.058, .265+i*.058, .025);
      }
    }
    lot.relief(roof,side,d,0,.456,.339,.37,.069);
  }
  const tiles = country === "imperia" ? trim : roof;
  const ridge = lot.wing(0,-.19,.959,.513);
  mansard(ridge, tiles, .534,.819, true);
  const front = lot.wing(0,.234,.975,.462);
  mansard(front, tiles,.534,.748,true);
  for (const x of [-.296,.296]) {
    const bay = lot.wing(x,.309,.286,.331);
    bay.facade(brick, .365,.664,.92,.948,2,1,true);
    bay.course(porcelain,.656,.682,.974,.989);
    bay.gable(roof,.68,.82,1,1,stone);
    bay.window(dark,false,.501,0,.197,.69,.757,true);
  }

  const attic = lot.wing(-.03,.038,.421,.432);
  attic.course(stone,.528,.814,.945);
  for (const side of [true,false]) {
    attic.window(dark,side,.473,0,.484,.684,.789,true);
    if (!lot.simple) attic.relief(porcelain,side,.471,0,.659,.68,.697,.07);
  }
  attic.course(roof,.812,.839,1.05);
  switch (country) {
    case "determia":
      attic.clock(.739,.477,.442);
      hoist(lot,.623,.369,.136);
      break;
    case "ida": case "nosta":
      ribbedDome(attic,roof,.838,.162,country==="ida" ? 1.012 : .884,country==="nosta",gilt);
      break;
    case "rina":
      lantern(attic,.836,.92,.797,porcelain,dark);
      attic.course(roof,.914,.983,1.147,1.147,0,0,"hip");
      attic.course(gilt,.965,1,.19,.19,0,0,"gem");
      break;
    default:
      attic.gable(roof,.839,1,1.056,.998,porcelain);
      attic.window(dark,false,.502,0,.206,.854,.927,true);
  }
}

// The former HSBC premises on the Bund: one broad rotunda and a colonnade
// spanning several storeys, with small square end bays framing the portico.
function bankRotunda(lot: Lot) {
  const { stone, roof, country, dark, trim } = lot.p;
  lot.facade(stone,0,.155,.937,.936,1,5,true);
  lot.course(porcelain,.151,.179,.992);
  lot.course(dark,.177,.481,.782);
  for (const side of [true,false]) {
    for (const u of [-.408,.408]) {
      lot.relief(stone,side,.383,u,.144,.177,.489,.094);
      for (const y of [.203,.298,.393]) lot.window(dark,side,.478,u,.077,y,y+.058,true);
    }
    for (let i=0;i<6;i++) {
      const u = (i-2.5)*.119;
      lot.relief(porcelain,side,.388,u,.047,.18,.475,.076);
      if (!lot.simple) for (const h of [.181,.439])
        lot.relief(stone,side,.39,u,.09,h,h+.034,.084);
    }
    if (!lot.simple) for (const h of [.262,.357])
      lot.relief(stone,side,.39,0,.671,h,h+.02,.013);
  }
  lot.course(porcelain,.474,.511,.989);
  lot.course(roof,.51,.533,.961);
  lot.course(stone,.532,.57,.878);
  const onion = country==="nosta";
  if (country === "determia") {
    lot.course(lot.p.glass,.569,.688,.805,.805,0,0,"octagon");
    lot.course(roof,.684,.715,.898,.898,0,0,"octagon");
    lot.course(stone,.715,.874,.641);
    lot.clock(.791,.322,.37);
    lot.course(roof,.867,.899,.709);
    hoist(lot,.893,.31,.155);
    return;
  }
  clerestory(lot,.569,.697,.733,stone);
  lot.course(country==="ida" ? trim : gilt,.694,.715,.814,.814,0,0,"drum");
  const cap = country==="imperia" ? lot.p.accent : roof;
  ribbedDome(lot,cap,.712,.206,onion ? .687 : .787,onion,country==="rina" ? porcelain : cap);
  if (country==="rina") {
    lot.course(roof,.892,.932,.392,.392,0,0,"hip");
    lot.course(gilt,.931,1,.156,.156,0,0,"gem");
  } else {
    lantern(lot,.905,.96,.184,stone,dark);
    lot.course(roof,.957,1,.23,.23,0,0,country==="ida" ? "spire" : "hip");
  }
}

// Vertical window channels run through several stories. Short crossbars
// disappear at the far zoom, leaving the alternating light and dark bays.
function piers(lot: Lot, paint: string, low: number, high: number, width: number, bays: number, floors: number) {
  const { glass, stone, dark } = lot.p;
  lot.course(paint,low,high,width);
  const span = width/bays, step = (high-low)/floors;
  for (const side of [true,false]) for (let i=0;i<bays;++i) {
    const center = (i+.5)*span-width/2;
    lot.window(glass,side,width/2,center,.609*span,low+step*.083,high-step*.149);
    if (lot.simple) continue;
    for (let f=1;f<floors;++f) {
      const y = low+step*f;
      lot.relief(paint===stone ? dark : paint,side,width/2,center,.625*span,y-.114*step,y+.122*step,.012);
    }
    if (i>0) lot.relief(paint,side,width/2-.002,center-.5*span,span*.223,low,high,.022);
  }
}

// Park Hotel: a dark, vertically fluted shaft narrowing on all four sides.
// The steel terrace room at the top stays small enough to read below level 7.
function parkHotel(lot: Lot) {
  const { country, roof, stone, dark, trim } = lot.p;
  const tile = country==="imperia" ? "#ab6951" : country==="nosta" ? trim : stone;
  piers(lot,stone,0,.236,.922,5,2);
  lot.course(roof,.232,.253,.991);
  piers(lot,tile,.251,.593,.812,5,4);
  for (const side of [true,false]) {
    for (const sign of [-1,1]) {
      const u = sign*.356;
      lot.relief(tile,side,.403,u,.082,.25,.612,.047);
      if (!lot.simple) lot.relief(stone,side,.448,u,.024,.259,.589,.017);
    }
  }
  lot.course(dark,.588,.606,.848);
  piers(lot,tile,.605,.726,.655,4,2);
  lot.course(roof,.724,.745,.708);
  piers(lot,tile,.743,.832,.493,3,1);
  lot.course(stone,.83,.847,.555);
  const ledge = country === "determia" ? .141 : 0;
  const summit = lot.wing(ledge,-ledge,.39,.39);
  if (country==="determia") {
    summit.course(stone,.71,.91,1);
    summit.clock(.849,.507,.631);
    hoist(lot,.909,.32,.164);
    return;
  }
  summit.course(dark,.846,.912,.878);
  for (const side of [true,false]) for (const u of [-.36,0,.36])
    summit.relief(porcelain,side,.425,u,.108,.846,.916,.063);
  summit.course(roof,.91,.935,1);
  if (country==="nosta" || country==="ida") {
    summit.dome(roof,.934,.066,country==="ida" ? .724 : .662,0,0,country==="nosta");
  } else if (country==="rina") {
    summit.course(roof,.932,.972,.905,.905,0,0,"hip");
    summit.course(gilt,.967,1,.268,.268,0,0,"gem");
  } else {
    summit.course(porcelain,.933,.975,.496);
    summit.course(roof,.974,1,.324);
  }
}

// The Chinese bank's wide tiled canopy rests on a row of corbels. The two
// lower wings echo its silhouette without extending the full-height shaft.
function riverBank(lot: Lot) {
  const { country, stone, dark, roof, trim } = lot.p;
  piers(lot,stone,0,.692,.608,3,7);
  for (const side of [true,false]) {
    lot.relief(stone,side,.298,0,.853,0,.441,.119);
    for (const u of [-.312,-.106,.106,.312]) {
      lot.window(lot.p.glass,side,.418,u,.115,.025,.406);
      lot.relief(porcelain,side,.415,u-.077,.031,0,.44,.035);
      if (!lot.simple) for (const h of [.111,.212,.313])
        lot.relief(stone,side,.416,u,.128,h,h+.014,.014);
    }
    lot.relief(roof,side,.286,0,.911,.44,.471,.165);
    lot.relief(porcelain,side,.441,0,.961,.434,.444,.027);
    if (!lot.simple) for (let j=-2; j<=2;j++) {
      lot.relief(dark,side,.299,j*.13,.065,.637,.704,.068);
      lot.relief(trim,side,.319,j*.13,.093,.664,.697,.077);
    }
  }
  lot.course(stone,.69,.708,.687);
  lot.course(porcelain,.706,.731,.785);
  lot.course(roof,.729,.748,.839);
  if (country==="determia") {
    lot.course(stone,.748,.919,.69);
    lot.clock(.844,.348,.364);
    lot.course(roof,.917,.943,.761);
    hoist(lot,.94,.297,.177);
    return;
  }
  const width = country==="rina" ? .933 : .899;
  lot.eaves(roof,.747,.887,width,.843);
  if (country==="ida" || country==="nosta") {
    lot.course(stone,.863,.909,.361,.361,0,0,"octagon");
    lot.dome(roof,.907,.093,country==="ida" ? .428 : .36,0,0,country==="nosta");
  } else if (country==="rina") {
    lantern(lot,.874,.937,.286,stone,dark);
    lot.course(roof,.931,.978,.394,.394,0,0,"hip");
    lot.course(gilt,.969,1,.09,.09,0,0,"gem");
  } else {
    lot.course(roof,.873,.966,.415,.361,0,0,"spire4");
    lot.course(gilt,.954,1,.076,.076,0,0,"gem");
  }
}

export function bundLandmark(lot: Lot, stage: number, style: 1 | 2) {
  if (stage === 5) return style === 1 ? brickApartments(lot) : bankRotunda(lot);
  return style === 1 ? parkHotel(lot) : riverBank(lot);
}
