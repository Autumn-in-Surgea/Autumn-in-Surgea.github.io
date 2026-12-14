import { bridgeDeckHeight, bridgePierOffset, mooringDeck } from "../../../scene/buildingVisualTier";
import { bark, crate, gilt, hall, metal, pale, plank, sapwood, stone, type Site } from "./ruralKit";
import { workRoof } from "./workRoof";
import { barrel, cargoStraps, catenary, gantry, handrail, ladder, rope, strut, zinc, type Point } from "./factoryKit";

function quayFittings(site: Site, x: number, z: number, w: number, d: number) {
  const { m } = site, deck = mooringDeck;
  const concrete = site.nation === "determia";
  const width = w/2-.044, depth = d/2-.042;
  for (const side of [-1,1]) {
    const px = x+side*width;
    m.beam(concrete ? site.ridge : bark,[px,.022,z-depth],[px,deck-.041,z+depth],.023);
    m.beam(concrete ? site.ridge : bark,[px,.022,z+depth],[px,deck-.041,z-depth],.023);
    m.box(concrete ? site.light : plank,x+side*w*.496,deck-.043,z,.014,.022,d);
    for (const end of [-1,1]) {
      const pz = z+end*depth;
      m.box(zinc,px,deck-.081,pz,.072,.018,.071);
      m.box(metal,x+side*w*.49,deck-.039,pz,.023,.084,.037);
      m.box(bark,px,deck-.046,z+end*(d*.5),.032,.085,.017);
      m.box(zinc,px,deck-.038,z+end*(d*.5+.01),.015,.013,.01);
    }
    for (const end of [-1,1])
      m.beam(bark,[x,.026,z+side*depth],[x+end*width,deck-.052,z+side*depth],.02);
  }
  const count = Math.round(d/(concrete ? .09 : .038));
  for (let i = 1; i < count; i++) m.box(concrete ? site.trim : plank,x,deck,z-d/2+d*i/count,w,.003,.004);
  for (const dz of [-.31,.31]) for (const dx of [-.42,.42])
    m.box(bark,x+w*dx,deck+.001,z+d*dz,.012,.004,.012);
}

function cargoCrane(site: Site, h: number) {
  const { m, tier, coat, ridge, materials } = site, deck = mooringDeck;
  // A glazed cab rides on a turntable. Its counterweight is behind the
  // pivot, with two return wires running over the upper sheave to the load.
  m.part("drum",metal,.164,deck+.021,-.014,.184,.042,.18);
  m.part("drum",zinc,.164,deck+.046,-.014,.15,.019,.15);
  m.box(ridge,.166,h-.166,-.013,.201,.021,.189);
  m.box(materials.glass,.091,h-.08,-.019,.019,.043,.102);
  m.box(materials.glass,.165,h-.075,.061,.092,.027,.008);
  m.box(ridge,.165,h-.049,-.019,.171,.014,.166);
  m.box(pale,.165,h-.077,.067,.011,.037,.011);
  for (const dz of [-.034,.008]) m.box(pale,.078,h-.078,dz,.008,.047,.009);
  for (const sign of [-1,1]) {
    const x = .17+sign*.035;
    gantry(m,[x,h-.008,-.16],[x,h-.008,.349],.056,8,gilt);
    catenary(m,[x,h+.031,-.141],[x,h+.045,.335],.019,metal);
    m.beam(zinc,[x,h-.174,-.03],[x,h-.03,-.154],.017);
    m.box(strut,x,h-.074,-.135,.065,.083,.064);
    m.box(zinc,x,h-.087,-.135,.066,.015,.067);
    m.beam(rope,[.17,h-.155,.325],[.17+sign*.041,h-.175,.325],.01);
    m.box(ridge,x,h-.028,.323,.017,.071,.056);
  }
  for (const dz of [-.16,.056,.293,.349]) m.box(gilt,.17,h+.045,dz,.086,.013,.011);
  m.part("octagon",strut,.17,h-.015,.324,.053,.108,.053,0,0,Math.PI/2);
  m.part("octagon",gilt,.17,h-.015,.324,.024,.113,.024,0,0,Math.PI/2);
  m.box(metal,.17,h-.154,.325,.031,.033,.035);
  cargoStraps(m,.17,h-.276,.325,.118);

  // Bull ropes curve from the mooring bits along the seaward deck.
  for (const z of [.073,.224,.388]) {
    m.part("octagon",metal,-.348,deck+.041,z,.041,.082,.041);
    m.part("octagon",gilt,-.348,deck+.079,z,.057,.018,.057);
    if (z > .1) catenary(m,[-.348,deck+.064,z],[-.348,deck+.064,z > .3 ? .224 : .073],.028);
  }
  barrel(m,-.123,deck,.088,.089);
  barrel(m,-.044,deck,.118,.068);
  if (tier === 1) {
    barrel(m,-.261,deck,.301,.102);
  } else {
    cargoStraps(m,.319,deck,.291,.099);
    cargoStraps(m,-.26,deck,.312,.124);
    ladder(m,.215,.052,deck+.034,h-.124);
    handrail(m,[.063,h-.163,-.092],[.063,h-.163,.071],.061,4);
    handrail(m,[.061,h-.163,-.097],[.265,h-.163,-.097],.061,4);
    if (tier === 3) {
      cargoStraps(m,-.263,deck+.103,.316,.095);
      gantry(m,[-.252,.572,.193],[.171,.572,.193],.061,8,coat);
      handrail(m,[-.224,.501,.247],[.163,.501,.247],.064,9);
      m.box(zinc,-.03,.493,.237,.411,.019,.084);
      ladder(m,-.204,.234,deck+.051,.534);
      m.beam(strut,[.16,.524,.193],[.16,.516,-.019],.031);
      // The sliding trolley carries a second short lifting tackle.
      m.box(ridge,-.033,.486,.191,.077,.054,.073);
      m.box(rope,-.033,.404,.191,.011,.158,.011);
      m.part("octagon",gilt,-.033,.329,.191,.043,.036,.043,Math.PI/2);
    }
  }
}

export function port(site: Site) {
  const { m, tier, coat, ridge, wall } = site;
  const concrete = site.nation === "determia";
  const deck = mooringDeck;
  function pontoon(x: number, z: number, w: number, d: number) {
    if (!site.simple) quayFittings(site,x,z,w,d);
    for (const side of [-1,1]) for (const end of [-1,1]) {
      const px = x + side*(w/2-.047), pz = z + end*(d/2-.041);
      m.part("octagon",concrete ? site.trim : bark,px,deck*.48,pz,.061,deck*.96,.061);
      m.part("octagon",concrete ? ridge : pale,px,deck+.013,pz,.047,.028,.047);
    }
    // Recess the support by .0005 at each end to clear the deck fascia.
    m.box(ridge,x,deck-.045,z,w,.063,d-.001);
    m.box(coat,x,deck-.045,z,w+.002,.032,d+.002);
    m.box(concrete ? wall : sapwood,x,deck-.014,z,w+.005,.028,d);
    for (const dx of [-.25,0,.25]) m.box(concrete ? site.trim : plank,x+w*dx,deck,z,.009,.002,d);
  }
  pontoon(-.018,.02,.733,.336);
  pontoon(-.269,.307,.214,.238);
  hall(site,-.24,deck,.009,.302,.264+.043*tier,.302);
  const crane = .333+tier*.125;
  if (!site.simple) cargoCrane(site,crane);
  m.part("octagon",ridge,.164,(crane+deck)/2,-.014,.095,crane-deck,.095);
  m.box(coat,.165,crane-.096,-.019,.143,.12,.141);
  if (concrete) {
    m.box(wall,.165,crane-.038,-.019,.19,.017,.185);
    m.box(site.light,.091,crane-.122,-.019,.021,.023,.101);
    m.box(site.trim,.164,deck+.046,-.014,.144,.092,.149);
    for (const side of [-1,1]) {
      const dx = .164+side*.046;
      m.beam(ridge,[dx,deck+.065,.038],[dx,crane-.164,.006],.028);
      if (!site.simple)
        m.beam(ridge,[dx,deck+.065,-.072],[dx,crane-.164,-.027],.028);
    }
  }
  m.box(metal,.165,crane-.075,.055,.113,.036,.009);
  m.box(gilt,.17,crane-.02,.094,.067,.044,.525);
  m.beam(ridge,[.164,crane-.16,.018],[.164,crane-.025,.237],.032);
  m.box(metal,.17,crane-.10,.325,.013,.174,.013);
  crate(m,.17,crane-.276,.325,.118);
  if (tier >= 2) {
    pontoon(.314,.284,.184,.192);
    crate(m,.319,deck,.291,.099);
    crate(m,-.26,deck,.312,.124);
    if (tier === 3) {
      // A high cross-beam spans the slip without blocking the approach to the bank.
      m.box(ridge,-.248,.343,.192,.061,.412,.06);
      m.box(coat,-.045,.532,.192,.475,.078,.072);
      m.box(wall,-.044,.538,.233,.288,.038,.012);
      m.beam(ridge,[-.248,.367,.192],[-.088,.513,.192],.03);
      crate(m,-.263,deck+.103,.316,.095);
    }
  }
}

function bridgeWorks(site: Site, edge: number, frame: string) {
  const { m, tier, trim, coat, ridge, light, materials } = site;
  const concrete = site.nation === "determia";
  const deck = bridgeDeckHeight;
  // Cross ties below the running surface. Two long wear strips give way to
  // a set of inset rails; neither projects past the mating road ends.
  for (let i = -4; i <= 4; i++) m.box(frame,0,deck-.065,i*.106,edge*2+.066,.025,.038);
  for (const side of [-1,1]) {
    const x = side*edge;
    m.box(tier === 3 || concrete ? metal : plank,side*.052,deck+.001,0,.017,.004,.986);
    m.box(tier === 3 || concrete ? zinc : sapwood,side*.052,deck+.003,0,.006,.003,.989);
    m.box(frame,x,deck-.061,0,.036,.036,.948);
    const crown = deck+.117+tier*.066;
    for (const sign of [-1,1]) {
      const z = sign*.376;
      // Clamped pier foot, diagonal knee and a glazed signal lantern.
      m.box(zinc,x,.087,z,.083,.024,.115);
      m.box(frame,x,.02,z,.099,.04,.13);
      m.beam(frame,[x,.063,z],[x,deck-.045,sign*.245],.021);
      m.beam(frame,[x,.056,z],[x,deck-.045,sign*.455],.023);
      m.box(trim,x,deck+.048,z,.068,.024,.078);
      m.box(ridge,x,deck+.116,z,.053,.024,.056);
      m.box("#ffe68f",x,deck+.151,z,.035,.061,.034);
      for (const dx of [-.021,.021]) m.box(frame,x+dx,deck+.151,z,.008,.051,.039);
      if (concrete) {
        m.box(frame,x,deck+.188,z,.069,.016,.068);
        m.box(coat,x,deck+.201,z,.054,.011,.056);
      } else {
        m.part("hip",coat,x,deck+.192,z,.069,.033,.068);
        m.part("gem",light,x,deck+.217,z,.025,.033,.025);
      }
      // A bridge tender's high lookout, tucked beneath each roof.
      m.box(ridge,x,crown-.082,sign*.037,.074,.092,.026);
      m.box(materials.glass,x,crown-.067,sign*.05,.046,.048,.008);
      m.box(trim,x,crown-.066,sign*.056,.009,.052,.005);
      m.box(ridge,x,crown-.013,sign*.045,.098,.024,.026);
      if (tier > 1) {
        m.beam(zinc,[x,.051,z],[0,deck-.07,z],.018);
        m.beam(frame,[x,crown-.061,sign*.027],[x,deck+.095,sign*.182],.016);
      }
    }
    m.box(coat,x,crown-.094,0,.114,.024,.109);
    m.box(trim,x+side*.037,crown-.055,0,.011,.062,.057);
    m.box(materials.glass,x+side*.044,crown-.055,0,.008,.048,.043);
    m.box(ridge,x+side*.05,crown-.055,0,.005,.052,.008);
    // Through arch with a second flange, gusset plates and a riveted curb.
    const arch = (i:number):Point => [x+side*.017,deck+.043+(.026+.046*tier)*(1-(i/3)**2),i*.126];
    for (let i = -3; i < 3; i++) {
      const [,h,z] = arch(i);
      m.beam(ridge,arch(i),arch(i+1),.017);
      m.box(frame,x+side*.027,h,z,.013,.048,.039);
      m.box(light,x+side*.035,h,z,.009,.016,.016);
      for (const j of [.25,.75])
        m.box(frame,x,deck+.041,(i+j)*.126,.012,.072,.012);
      m.box(ridge,x,deck+.072,(i+.5)*.126,.018,.018,.13);
      m.box(zinc,x+side*.023,deck-.036,z,.014,.055,.029);
      m.box(stone,x+side*.031,deck-.037,z,.006,.012,.014);
    }
    if (tier > 1) {
      handrail(m,[x+side*.018,deck+.018,-.36],[x+side*.018,deck+.018,.36],.038,9,frame);
      for (const z of [-.245,-.126,.126,.245]) {
        m.box(zinc,x,deck-.086,z,.083,.023,.041);
        m.beam(strut,[x,.075,z],[side*edge*.36,deck-.041,z],.016);
      }
    }
    if (tier === 3) {
      // Two braced portal frames carry the continuous central canopy.
      gantry(m,[x,crown-.097,-.138],[x,crown-.097,.138],.061,5,trim);
      const z = side*.126;
      gantry(m,[-edge,crown-.113,z],[edge,crown-.113,z],.056,7);
      m.box(coat,0,crown-.068,z+side*.022,.086,.078,.015);
      m.part("gem",light,0,crown-.071,z+side*.032,.054,.051,.026);
      for (const dir of [-1,1])
        m.beam(trim,[dir*edge,crown-.183,z],[dir*edge*.55,crown-.113,z],.019);
    }
  }
}

export function bridge(site: Site) {
  const { m, tier, coat, ridge, light } = site;
  const deck = bridgeDeckHeight, edge = bridgePierOffset(tier);
  const concrete = site.nation === "determia";
  const frame = concrete ? ridge : tier === 1 ? bark : metal;
  if (!site.simple) bridgeWorks(site,edge,frame);
  m.box(frame,0,deck-.039,0,edge*2+.032,.056,.999);
  m.box(concrete ? site.wall : tier === 1 ? sapwood : "#e5ccb0",0,deck-.012,0,edge*2,.024,1);
  for (let i = -4; i < 5; i++) m.box(concrete ? site.trim : tier === 1 ? plank : stone,0,deck,i*.106,edge*2,.002,.009);
  for (const side of [-1,1]) {
    const x = side*edge;
    for (const end of [-1,1]) {
      const z = end*.376;
      m.box(concrete ? site.wall : frame,x,.076,z,.073,.152,.109);
      m.box(concrete ? site.trim : stone,x,.033,z,.085,.066,.118);
      m.box(concrete ? site.wall : ridge,x,deck+.048,z,.063,.096,.073);
      m.box(light,x,deck+.096,z,.077,.024,.087);
      if (concrete) {
        m.box(site.trim,x,deck-.028,z,.096,.072,.153);
        m.box(site.wall,x,deck+.009,z,.098,.028,.159);
        if (!site.simple) m.box(coat,x+side*.036,deck+.062,z,.011,.046,.038);
      }
    }
    const arch = (i: number): [number,number,number] =>
      [x,deck+.066+(.026+.046*tier)*(1-(i/3)**2),i*.126];
    for (let i = -3; i < 3; i++) {
      m.beam(coat,arch(i),arch(i+1),.036);
      m.box(frame,x,deck+.009,(i+.5)*.126,.039,.029,.131);
      if (i > -3) m.beam(frame,arch(i),[x,deck,i*.126],.019);
      if (tier > 1) m.beam(ridge,arch(i < 0 ? i : i+1),[x,deck,(i < 0 ? i+1 : i)*.126],.019);
    }
    const height = deck+.117+tier*.066;
    m.box(frame,x,(height+deck)/2,0,.072,height-deck,.081);
    workRoof(site,x,height,0,.144,.063,.151);
    if (tier === 3) {
      for (const sign of [-1,1]) {
        m.box(frame,x,(height+deck)/2-.018,sign*.125,.044,height-deck-.036,.044);
        m.beam(coat,[x,height-.046,sign*.125],[x,deck+.114,sign*.376],.024);
        m.box(ridge,0,height-.039,sign*.125,edge*2,.044,.042);
      }
    }
  }
  if (tier === 3) workRoof(site,0,deck+.298,0,edge*2+.035,.134,.316);
}
