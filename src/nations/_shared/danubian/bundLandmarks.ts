import { gilt, porcelain, Lot } from "./cityMasonry";
import { chimney, clerestory, lantern, mansard, ribbedDome, skylight } from "./cityRoofs";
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

// Tianjin apartments turn the street corner. A tall brick gable and a
// shorter mansard face opposite ways, leaving a notch between the ridges.
function brickApartments(lot: Lot) {
  const { country, roof, trim, stone, dark } = lot.p;
  const brick = country === "imperia" ? "#bd5b3d" : country === "nosta" ? trim : stone;
  const tiles = country === "imperia" ? trim : roof;
  lot.facade(brick, 0, .364, .92, .914, 2, 4, true);
  lot.course(porcelain, .357, .381, .963);
  for (const side of [true, false]) for (const u of [-.218, .218]) {
    balcony(lot, side, .456, u, .338, .164, .069, .059);
    if (!lot.simple) for (let j = 0; j < 3; j++)
      lot.relief(porcelain, side, .457, u - .19, j % 2 ? .073 : .049, .237 + j*.041, .252 + j*.041, .024);
  }

  const row = lot.wing(-.267, -.205, .405, .56);
  row.facade(brick, .38, .566, .924, .932, 1, 2, true);
  row.course(porcelain, .558, .586, .958);
  mansard(row, tiles, .584, .672, false);
  chimney(row, -.28, .029, .593, .761, .139, brick);
  const low = lot.wing(-.287, .256, .368, .411);
  low.facade(brick, .38, .474, .901, .932, 1, 2);
  low.gable(roof, .471, .612, 1, 1, stone);

  const gable = lot.wing(.162, .255, .514, .444);
  const rear = lot.wing(.179, -.157, .504, .381);
  rear.facade(brick, .38, .521, .941, .93, 1, 2);
  rear.gable(tiles, .514, .69, 1, 1, stone);
  gable.facade(brick, .38, .723, .916, .915, 2, 3, true);
  for (const side of [true, false]) {
    balcony(gable, side, .453, 0, .721, .531, .06, .083);
    for (const s of [-1, 1]) gable.relief(stone, side, .444, .376*s, .084, .38, .715, .049);
  }
  gable.course(porcelain, .709, .735, .987);
  gable.gable(tiles, .732, 1, 1, 1, brick);
  gable.window(dark, false, .501, 0, .242, .76, .875, true);
  if (!lot.simple) {
    for (const s of [-1, 1]) gable.line(porcelain, [s * .47, .737, .503], [0, .981, .503], .033);
    gable.relief(porcelain, false, .5, 0, .343, .745, .762, .026);
  }

  // Each pack replaces the small corner turret without obscuring the gable.
  const bay = lot.wing(-.091, .039, .235, .235);
  bay.course(stone, .379, .722, .905, .905, 0, 0, "octagon");
  bay.course(roof, .715, .744, 1, 1, 0, 0, "octagon");
  if (country === "determia") hoist(bay, .742, .728, 0);
  else if (country === "nosta" || country === "ida")
    ribbedDome(bay, roof, .744, .111, .985, country === "nosta", gilt);
  else bay.course(roof, .741, .872, 1, 1, 0, 0, country === "rina" ? "hip" : "spire");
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
  // Carry the drum down to the colonnade and let the copper shell dominate
  // the skyline. Leave the end piers visible beyond the circular spring line.
  lot.course(roof, .51, .537, .988);
  lot.course(stone, .534, .574, .956, .956, 0, 0, "octagon");
  const onion = country === "nosta";
  clerestory(lot, .573, .662, .895, stone);
  lot.course(country === "ida" ? trim : gilt, .658, .681, .977, .977, 0, 0, "drum");
  const cap = country === "imperia" ? lot.p.accent : roof;
  if (country === "determia") {
    lot.course(lot.p.glass, .681, .81, .975, .975, 0, 0, "octagon");
    lot.course(roof, .807, .842, 1, 1, 0, 0, "octagon");
    lot.course(stone, .839, .913, .721, .721, 0, 0, "octagon");
    lot.course(roof, .909, .933, .785, .785, 0, 0, "octagon");
    hoist(lot, .931, .321, .054);
    return;
  }
  ribbedDome(lot, cap, .679, .278, .977, onion, country === "rina" ? porcelain : gilt);
  if (country === "rina") {
    lot.course(roof, .942, .973, .322, .322, 0, 0, "hip");
    lot.course(gilt, .969, 1, .141, .141, 0, 0, "gem");
  } else {
    lantern(lot, .945, .98, .198, stone, dark);
    lot.course(roof, .977, 1, .228, .228, 0, 0, country === "ida" ? "spire" : "hip");
  }
}

// Tianjin's Quanyechang. The shopfronts share a continuous canopy, with
// recessed galleries above. The rotunda rises over one end of the arcade.
function quanyechang(lot: Lot) {
  const { stone, glass, dark, roof, country, trim } = lot.p;

  const { m, p, x, z, width, depth, height, simple, elevation } = lot;
  const arcades = new Lot(m, p, x, z, width, depth, height * .76, simple, elevation);
  arcades.course(dark, 0, .132, .849);
  arcades.course(stone, .126, .145, .986);
  arcades.course(roof, .143, .161, 1);
  arcades.course(stone, .159, .559, .829);
  for (const side of [true, false]) {
    const bays = side ? 5 : 2;
    const span = side ? .835 : .335;
    const start = -.417;
    for (let i = 0; i < bays; i++) {
      const u = start + (i + .5) * span / bays;
      arcades.window(glass, side, .425, u, .132, .016, .12);
      if (!arcades.simple) arcades.relief(porcelain, side, .414, u - .078, .03, .002, .124, .049);
      for (const level of [0, 1, 2]) {
        const y = .17 + .126 * level;
        arcades.window(level === 1 && i === 1 ? gilt : dark, side, .415, u, .124, y, y + .106, level === 2);
        if (!arcades.simple) {
          arcades.relief(porcelain, side, .414, u, .134, y, y + .022, .04);
          arcades.relief(stone, side, .415, u, .016, y + .022, y + .094, .014);
        }
      }
      arcades.relief(porcelain, side, .414, u - .078, .036, .16, .548, .052);
      if (!arcades.simple) arcades.relief(stone, side, .416, u - .078, .073, .497, .534, .068);
    }
    for (const y of [.285, .411, .534])
      arcades.relief(stone, side, .412, start + span / 2, span + .03, y, y + .02, .054);
  }
  arcades.course(porcelain, .55, .572, .959);
  arcades.course(roof, .571, .591, .926);
  const hall = arcades.wing(-.245, -.057, .278, .733);
  hall.course(stone, .587, .635, 1);
  skylight(hall, .633, .062);

  const corner = lot.wing(.184, .187, .601, .601);
  corner.course(stone, .001, .724, .941, .941, 0, 0, "drum");
  for (const y of simple ? [.416, .562, .705] : [.095, .217, .312, .416, .562, .705]) {
    corner.course(porcelain, y, y + .019, 1.01, 1.01, 0, 0, "drum");
  }
  // Follow the curved stone frontage with shop windows and pilasters.
  for (let i = -3; i < 3; i++) {
    const a = (i + .5) * Math.PI / 6;
    const at = (u: number, y: number, r: number): [number,number,number] =>
      [r * Math.sin(a) + u * Math.cos(a), y, r * Math.cos(a) - u * Math.sin(a)];
    for (const [low, high] of [[.008,.094],[.127,.212],[.239,.308],[.335,.412],[.439,.554],[.586,.694]]) {
      if (simple && high < .42) continue;
      corner.face(dark, at(-.083,low,.459), at(.083,low,.459), at(.083,high-.02,.459),
        at(.049,high,.459), at(-.049,high,.459), at(-.083,high-.02,.459));
    }
    if (!lot.simple) corner.line(porcelain, at(-.12,.125,.461), at(-.12,.702,.461), .035);
  }
  corner.course(roof, .11, .124, 1.054, 1.054, 0, 0, "drum");
  // The tall corner entrance and glazed sign face the crossing.
  corner.relief(dark, false, .44, 0, .315, .171, .55, .055);
  for (const x of [-.165, .165]) corner.relief(porcelain, false, .435, x, .035, .155, .573, .068);
  for (let i = 0; i < 3; i++) {
    const y = .193 + i * .12;
    corner.relief(gilt, false, .494, 0, .175, y, y + .068, .018);
    if (!simple) {
      corner.relief(dark, false, .512, 0, .117, y + .023, y + .044, .007);
      corner.relief(gilt, false, .519, i === 1 ? .028 : -.026, .029, y - .01, y + .079, .007);
    }
  }
  corner.course(roof, .723, .752, .971, .971, 0, 0, "octagon");
  lantern(corner, .748, .852, .716, stone, glass);
  if (country === "determia") {
    corner.course(roof, .849, .883, .815, .815, 0, 0, "octagon");
    hoist(corner, .88, .489, 0);
    const lift = lot.wing(.213, -.213, .283, .283);
    lift.facade(stone, .448, .811, 1, .963, 3, 2);
    lift.course(roof, .81, .834, 1.06);
    hoist(lift, .831, .983, 0);
    return;
  }
  const cap = country === "imperia" ? "#296a70" : roof;
  if (country === "rina") corner.course(cap, .85, .938, .881, .881, 0, 0, "hip");
  else ribbedDome(corner, cap, .85, .096, country === "ida" ? .785 : .842, country === "nosta", gilt);
  corner.course(country === "ida" ? trim : gilt, .928, .974, .123, .123, 0, 0, "octagon");
  corner.course(gilt, .96, 1, .114, .114, 0, 0, "gem");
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

// Bohai Building. One broad three-sided front, with the windows on the
// oblique face looking down the board diagonal. The low glass storefront
// and three light bands support the continuous brown brick piers above.
function bohai(lot: Lot) {
  const { country, stone, roof, dark, glass, trim } = lot.p;
  const brick = country === "imperia" ? "#934635" : country === "nosta" ? trim : stone;
  const stonework = country === "imperia" ? "#c7794f" : porcelain;
  type Point = [number, number, number];
  function storey(paint: string, low: number, high: number, w: number) {
    const plan = [[-w,-w], [-w,.25*w], [-.25*w,w], [w,w], [w,-.42*w], [.42*w,-w]];
    const ring = (h: number) => plan.map(([x,z]): Point => [x,h,z]);
    const bottom = ring(low), top = ring(high);
    for (let i = 0; i < top.length; i++) {
      const j = (i + 1) % top.length;
      lot.face(paint, bottom[i], bottom[j], top[j], top[i]);
    }
    lot.face(paint, ...top);
    lot.face(paint, ...bottom.reverse());
  }
  storey(stone, 0, .104, .44);
  storey(brick, .103, .716, .431);
  for (const y of [.089,.115,.141]) storey(porcelain, y, y+.013, .478);
  storey(stonework, .711, .731, .45);
  storey(roof, .73, .746, .46);
  const crossbars = lot.simple ? [3, 6] : [1, 2, 3, 4, 5, 6];
  const street = (u: number, y: number, d: number): Point => [u - d, y, u + d];
  for (const side of [false, true]) {
    for (let i = 0; i < 4; i++) {
      const u = (side ? 1 : -1) * (.047 - i * .133);
      lot.window(dark, side, .44, u, .102, .006, .084);
      lot.window(glass, side, .431, u, .089, .156, .695);
      lot.relief(brick, side, .427, u + (side ? .065 : -.065), .035, .148, .719, .038);
      for (const f of crossbars) {
        const y = .153 + f * .078;
        lot.relief(brick, side, .435, u, .094, y - .019, y, .013);
      }
      if (!lot.simple && (i === 3 || i === 0)) {
        lot.relief(stonework, side, .431, u, .102, .662, .694, .029);
        lot.relief(porcelain, side, .46, u, .026, .65, .703, .016);
      }
    }
  }
  for (const u of [-.109, 0, .109]) {
    lot.face(dark, street(u-.041,.007,.278),street(u+.041,.007,.278),
      street(u+.041,.086,.278),street(u-.041,.086,.278));
    lot.face(dark, street(u-.045,.155,.271),street(u+.045,.155,.271),
      street(u+.045,.712,.271),street(u-.045,.712,.271));
    for (const f of crossbars) {
      const y = .153 + f * .078;
      lot.face(stonework, street(u-.046,y-.018,.275), street(u+.046,y-.018,.275),
        street(u+.046,y,.275), street(u-.046,y,.275));
    }
  }
  lot.line(roof, street(-.149,.087,.31), street(.149,.087,.31), .069);
  if (!lot.simple) for (const u of [-.072, .072])
    lot.line(porcelain, street(u,0,.308), street(u,.083,.308), .028);
  for (const u of [-.159,-.054,.054,.159]) {
    const top = Math.abs(u) < .1 && country !== "determia" ? .85 : .738;
    lot.line(stonework, street(u,.15,.282), street(u,top,.282), .047);
    if (!lot.simple) lot.line(porcelain, street(u,.657,.305), street(u,top,.305), .016);
  }

  const setback = country === "determia" ? .043 : -.051;
  const penthouse = lot.wing(setback, -setback, .658, .658);
  piers(penthouse, brick, .743, .85, .908, 4, 2);
  penthouse.course(roof, .847, .867, 1);
  const offset = country === "determia" ? .16 : -.104;
  const suite = lot.wing(offset, -offset, .446, .446);
  piers(suite, brick, .865, .949, .881, 3, 1);
  suite.course(stonework, .947, .958, .931);
  suite.course(roof, .956, .976, 1);
  if (country === "determia") suite.course(stone, .974, 1, .518, .946, -.184);
  else if (country === "nosta") {
    for (const sign of [-1, 1]) {
      const end = lot.wing(sign * .321, sign * .321, .213, .213);
      end.course(brick, .744, .819, .91);
      end.course(roof, .817, .887, 1, 1, 0, 0, "hip");
    }
    suite.course(roof, .975, 1, .612, .782, 0, 0, "hip");
  } else if (country === "ida")
    suite.course(roof, .975, 1, .775, .782, 0, 0, "hip");
  else if (country === "rina") suite.course(roof, .972, 1, .893, .337, 0, 0, "hip");
  else {
    suite.course(brick, .973, .994, .766, .385);
    suite.course(porcelain, .992, 1, .819, .422);
  }
}

export function bundLandmark(lot: Lot, stage: number, style: 1 | 2) {
  if (stage === 5) return style === 1 ? brickApartments(lot) : bankRotunda(lot);
  return style === 1 ? quanyechang(lot) : bohai(lot);
}
