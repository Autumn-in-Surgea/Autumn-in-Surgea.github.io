import { barrel, cargoStraps, catenary, handcart, handrail, patina, serviceBay, zinc, type Point } from "./factoryKit";
import { bark, gilt, glass, metal, pale, plank, sapwood, stone, type Site } from "./ruralKit";
import { votiveLight } from "./templeCourts";

export function vendor(site: Site, x: number,y: number,z: number,w: number,d: number) {
  const { m, coat, ridge } = site;
  const front = z+.483*d;
  // The front bar suspends the scalloped valance. The two uprights carry a
  // second rail below, with separate painted panels and baskets of produce.
  m.box(ridge,x,y-.029,front,.994*w,.015,.021);
  for (let i = -2; i <= 2; i++) {
    const dx = x+i*w*.2;
    m.part("hip",i % 2 ? pale : coat,dx,y-d*.15-.031,front,.197*w,.025,.019,0,0,Math.PI);
    m.box(bark,dx,.045,front,w*.018,.082,.013);
    m.box(sapwood,dx,.041,front-.008,w*.181,.064,.013);
    m.box(i % 2 ? pale : coat,dx,y+.016,z,w*.014,.006,d,.223);
  }
  for (const side of [-1,1]) {
    const dx = x+w*.425*side;
    m.box(bark,dx,y*.45,front-.013,.014,y*.903,.014);
    m.part("gem",gilt,dx,y+.031,z-.441*d,.028,.062,.031);
    m.beam(bark,[dx,.102,front],[dx,y,z],.011);
  }
  for (const dir of [-1,0,1]) {
    const px = x+dir*w*.261;
    m.box(plank,px,.094,z+.063,.239*w,.029,d*.347);
    for (const j of [-1,0,1])
      m.part("crown",dir < 0 ? "#ff7444" : dir === 0 ? "#82b832" : "#ffbf37",
        px+j*w*.06,.122,z+.073,.067*w,.029,d*.123);
    m.box(bark,px,.086,front,w*.117,.041,.016);
    m.box(pale,px,.087,front+.01,w*.085,.024,.009);
  }
}

export function tradeCourt(site: Site, grand: boolean,h: number) {
  const { m, tier, ridge, wall, materials } = site;
  if (grand) {
    // A ring of fanlights and pilasters around the covered exchange.
    for (let i = 0; i < 8; i++) {
      const a = i*Math.PI/4, dx = Math.sin(a), dz = Math.cos(a);
      const point = (angle:number,r:number,y:number):Point =>
        [.016+r*Math.sin(angle),y,-.103+.948*r*Math.cos(angle)];
      m.box(wall,.016+dx*.198,h*.2,-.103+.188*dz,.039,h*.4,.039,0,a);
      m.box(ridge,...point(a,.198,h*.064),.058,.048,.058,0,a);
      m.box(gilt,...point(a,.198,h*.354),.061,.023,.055,0,a);
      const mid = a+Math.PI/8;
      m.box(ridge,...point(mid,.19,h*.204),.105,h*.27,.019,0,mid);
      m.box(materials.glass,...point(mid,.198,h*.188),.084,h*.239,.018,0,mid);
      m.box(wall,...point(mid,.208,h*.202),.013,h*.226,.011,0,mid);
      m.box(wall,...point(mid,.208,h*.266),.097,.014,.012,0,mid);
      m.box(gilt,...point(mid,.209,h*.087),.116,.017,.029,0,mid);
    }
  } else {
    cargoStraps(m,-.318,0,.034,.126);
    // Freestanding market scales with a suspended bowl at either arm.
    const x = -.32,z = .204;
    m.box(bark,x,.022,z,.16,.044,.092);
    m.box(ridge,x,.119,z,.022,.177,.024);
    m.part("gem",gilt,x,.213,z,.043,.063,.039);
    m.box(gilt,x,.184,z,.217,.019,.021);
    for (const side of [-1,1]) {
      const dx = x+side*.079;
      for (const end of [-1,1]) m.beam(metal,[dx,.179,z],[dx+end*.034,.092,z],.006);
      m.part("hip",gilt,dx,.091,z,.076,.029,.068,0,0,Math.PI);
    }
    for (const sign of [-1,1]) m.box(ridge,.026+.026*sign,h*.517,.102,.013,.059,.011);
    m.box(ridge,.026,h*.517,.104,.089,.011,.012);
    if (tier === 3) serviceBay(site,-.02,0,-.313,.35,.182,.119);
  }
  if (tier > 1) cargoStraps(m,grand ? -.306 : .32,0,.095,.103);
  if (tier === 3) {
    cargoStraps(m,-.229,0,.307,.123);
    for (const dx of [.126,.252]) cargoStraps(m,dx,.05,.311,.119);
    barrel(m,-.069,0,.356,.096);
    barrel(m,.022,0,.321,.076);
  } else {
    handcart(m,-.105,0,.335,.171);
    for (const dx of [-.147,-.066]) barrel(m,dx,.07,.335,.071);
    barrel(m,.213,0,.334,.115);
    barrel(m,.115,0,.361,.078);
  }
}

export function ceremonialGate(site: Site,h: number) {
  const { m, tier, ridge, wall, coat, trim } = site;
  if (site.nation === "determia") {
    // Deep, stepped reveals frame the passage. The two lamps pick out its
    // edges from the road, with the dedication kept high on the lintel.
    m.box(ridge,0,h-.062,.007,.359,.053,.19);
    m.box(wall,0,h-.026,.116,.592,.057,.036);
    for (const side of [-1,1]) {
      const x = side*.183;
      m.box(trim,x,h*.421,0,.154,h*.689,.181);
      for (const edge of [-1,1]) {
        const px = x+edge*.059;
        m.box(wall,px,h*.459,.021,.041,h*.767,.218);
        m.box(ridge,px,h*.204,.136,.039,.032,.025);
        m.beam(trim,[px,h-.146,.077],[px,h-.044,.127],.038);
      }
      m.box(ridge,x+side*.083,h*.522,0,.014,h*.518,.094);
      m.box(site.materials.glass,x+side*.091,h*.529,0,.011,h*.44,.068);
      m.box(ridge,x,h-.092,0,.175,.024,.221);
      m.box(coat,x,h-.021,.138,.138,.025,.014);
      if (tier > 1) votiveLight(site,x+side*.077,.066,.116,.161);
    }
    return;
  }
  // Voussoirs over a clear waterway, a pair of applied bronze door leaves
  // and a scalloped frieze above the enamelled commemorative medallion.
  for (let i = 0; i < 11; i++) {
    const a = (i+.5)*Math.PI/11;
    m.box(i === 5 ? gilt : wall,.121*Math.cos(a),h-.166+.107*Math.sin(a),.02,.055,.032,.158,0,0,a);
    m.box(i === 5 ? gilt : trim,.133*Math.cos(a),h-.166+.116*Math.sin(a),.109,.039,.029,.019,0,0,a);
  }
  for (const sign of [-1,1]) {
    const x = sign*.183;
    for (const dir of [-1,1]) {
      const dx = x+dir*.06;
      m.box(trim,dx,h*.508,.101,.018,h*.558,.025);
      m.box(wall,dx,h*.508,-.086,.028,h*.562,.031);
      m.box(ridge,x+dir*.073,h*.473,0,.022,h*.361,.113);
      m.box(coat,x+dir*.084,h*.481,0,.019,h*.308,.082);
      m.box(wall,x+dir*.095,h*.491,0,.006,h*.207,.011);
      for (const dz of [.046,-.046]) m.box(gilt,x+dir*.095,h*.503,dz,.006,h*.373,.012);
    }
    m.box(ridge,x,h-.106,0,.184,.019,.226);
    m.box(wall,x,.076,.017,.205,.024,.248);
    m.box(pale,x,.085,.156,.121,.018,.071);
    m.box(trim,x,h-.021,.124,.17,.038,.016);
    for (const dir of [-1,0,1]) {
      m.box(wall,x+dir*.051,h-.016,.134,.017,.039,.021);
      m.box(gilt,x+dir*.051,h-.047,.134,.015,.019,.02);
    }
    votiveLight(site,x+sign*.066,.079,.104,.148);
    if (tier > 1) {
      for (const y of [-.068,.062])
        m.box(gilt,x,h*.489+y,.105,.079,.012,.014);
      catenary(m,[sign*.018,h-.026,.145],[sign*.294,h-.03,.135],.055,gilt);
      for (const i of [1,2,3])
        m.part("gem",pale,sign*(.018+.069*i),h-(i === 2 ? .104 : .088),.144,.022,.053,.02);
    }
  }
  m.part("octagon",coat,0,h-.05,.15,.101,.013,.101,Math.PI/2);
  m.part("gem",gilt,0,h-.05,.165,.056,.069,.035);
}

export function tombWalk(site: Site,h: number) {
  const { m, tier, wall, trim, ridge } = site;
  // The vault has a sealed pair of doors, a stepped bronze surround and
  // projecting wings. Keep the centre of the processional stair unobstructed.
  for (const side of [-1,1]) {
    const x = side*.078;
    m.box(trim,side*.047,h*.56,.218,.016,h*.59,.019);
    m.box(bark,side*.024,h*.541,.219,.039,h*.549,.01);
    m.part("octagon",gilt,side*.021,h*.58,.231,.022,.012,.022,Math.PI/2);
    m.box(wall,x,h*.423,.211,.028,h*.826,.055);
    m.box(ridge,x,h*.174,.212,.046,.052,.067);
    m.box(ridge,x,h*.822,.211,.039,.025,.066);
    m.box(gilt,x,h*.79,.215,.034,.014,.061);
    votiveLight(site,.177*side,0,.244,.18+tier*.029);
    for (let i = 0; i < 3; i++) {
      const s = .509-i*.058;
      const py = (i+.905)*h/3;
      m.box(ridge,side*s*.5,py,-.039,.021,.019,s+.021);
      m.box(trim,0,py,-.039+side*s*.5,s,.019,.021);
      for (let p = -1; p <= 1; p++) {
        const u = p*(s*.317);
        m.box(wall,side*s*.502,(i+.46)*h/3,u-.039,.019,h*.27,.026);
        if (p) m.box(wall,u,(i+.46)*h/3,side*s*.502-.039,.025,h*.27,.019);
      }
    }
    if (tier > 1) {
      handrail(m,[side*.107,.152,.188],[side*.107,.042,.295],.052,4,wall);
    }
  }
  m.box(ridge,0,h*.927,.193,.216,.041,.083);
  m.part("hip",trim,0,h*.992,.198,.229,.033,.096);
  m.box(gilt,0,h*.911,.237,.102,.028,.013);
  if (tier === 3) {
    for (const sign of [-1,1]) {
      handrail(m,[sign*.31,.01,.102],[sign*.31,.01,-.172],.085,5,wall);
      for (const dz of [.15,-.216]) m.box(stone,sign*.296,.028,dz,.091,.056,.087);
    }
  }
}

export function medallions(site: Site,h: number) {
  const { m, tier, trim, ridge, wall } = site;
  for (let i = 0; i < 8; i++) {
    const a = i*Math.PI/4;
    const point = (r:number,y:number):Point => [Math.sin(a)*r,y,Math.cos(a)*r];
    m.box(wall,...point(.197,h*.19),.026,h*.364,.021,0,a);
    m.box(ridge,...point(.201,h*.061),.041,.023,.041,0,a);
    m.box(trim,...point(.199,h*.302),.041,.018,.04,0,a);
    m.part("gem",gilt,...point(.215,h*.204),.022,.036,.021);
    if (tier > 1) {
      const b = a+Math.PI/8;
      m.box(ridge,.19*Math.sin(b),h*.172,.19*Math.cos(b),.079,h*.171,.013,0,b);
      m.box(gilt,.199*Math.sin(b),h*.178,.199*Math.cos(b),.049,h*.054,.007,0,b);
    }
  }
  m.part("octagon",ridge,0,.014,0,.438,.028,.438);
  m.part("octagon",wall,0,.03,0,.421,.011,.421);
}

export function foldedWings(site: Site,h: number) {
  const { m, tier, ridge, wall } = site;
  medallions(site,h);
  // Separated primaries and tail quills meet the breast at the shoulder.
  for (const side of [-1,1]) {
    m.part("crown",metal,side*.047,h+.165,.154,.019,.019,.023);
    m.part("gem",pale,side*.048,h+.171,.166,.009,.009,.01);
    m.part("crown",wall,side*.076,h+.112,.018,.082,.087,.165);
    for (let i = 0; i < 5; i++) {
      const a = .115+i*.017;
      m.part("gem",i % 2 ? "#fffdf1" : "#dfeeff",side*a,h+.201,.062-i*.039,.043,.232,.061,-.265,0,-side*.669);
      m.part("gem",pale,side*(.085+.009*i),h+.154,.067-i*.032,.057,.127,.06,-.21,0,-side*.74);
    }
    for (let i = 0; i < 3; i++)
      m.part("gem",i % 2 ? "#dfeeff" : pale,side*(.016+i*.03),h+.111,-.139,.043,.165,.044,-1.164,side*i*.181);
    // Laurel sprays set in a shallow bowl, separate from the bird's beak.
    m.beam(patina,[0,.049,.195],[side*.155,.117,.129],.013);
    for (let i = 0; i < 5; i++)
      m.part("gem",i % 2 ? patina : "#78bf58",side*(.023+i*.027),.078+i*.014,.202-i*.013,.03,.069,.027,0,0,side*(i % 2 ? .24 : -.68));
    if (tier === 3) {
      m.box(ridge,side*.241,.031,-.173,.114,.062,.113);
      m.box(wall,side*.241,.172,-.173,.106,.022,.108);
      catenary(m,[side*.241,.175,-.173],[side*.094,.174,-.123],.035,gilt);
    }
  }
}

export function orrery(site: Site,h: number,y: number) {
  const { m, tier, ridge, wall } = site;
  medallions(site,h);
  // Brass equator with distinct hour indices, tangent adjustment grips,
  // equatorial pivot pins and a two-stage lacquered viewing tube.
  const ring = (i:number,r:number):Point => [r*Math.sin(i*Math.PI/12),y,r*Math.cos(i*Math.PI/12)];
  for (let i = 0; i < 24; i++) {
    m.beam(i % 6 ? patina : gilt,ring(i,.169),ring(i+1,.169),.014);
    m.beam(gilt,ring(i,.166),ring(i,i % 3 ? .184 : .2),i % 3 ? .007 : .014);
  }
  for (const side of [-1,1]) {
    const dx = side*.155;
    m.box(ridge,dx,h*.716,0,.041,h*.877,.043);
    m.beam(patina,[dx,h,0],[dx,y,0],.024);
    m.part("octagon",gilt,dx,y,0,.065,.075,.065,0,0,Math.PI/2);
    m.part("octagon",ridge,dx+side*.041,y,0,.032,.026,.033,0,0,Math.PI/2);
    if (tier > 1) {
      m.beam(gilt,[dx,h+.036,0],[side*.035,h,0],.013);
      m.part("octagon",wall,dx,.045,0,.069,.092,.07);
    }
  }
  m.part("octagon",patina,-.122,y+.063,.127,.087,.153,.089,1.22,-.71);
  m.part("octagon",gilt,-.154,y+.089,.162,.102,.027,.102,1.22,-.71);
  m.part("octagon",glass,-.164,y+.096,.174,.085,.017,.085,1.22,-.71);
  m.part("gem",pale,-.176,y+.108,.18,.041,.03,.03);
  if (tier === 3) {
    const dx = -.254, dz = -.186;
    m.part("octagon",ridge,dx,.052,dz,.146,.104,.144);
    m.part("octagon",wall,dx,.069,dz,.151,.023,.147);
    m.part("crown",patina,dx,.12,dz,.147,.116,.148);
    m.beam(gilt,[dx,.149,dz],[dx-.074,.212,dz+.079],.031);
    m.part("gem",glass,dx-.074,.212,dz+.079,.041,.042,.041);
  }
}

export function cascade(site: Site,h: number) {
  const { m, tier, ridge, wall } = site;
  const point = (i:number,r:number,y:number):Point => [-.035+r*Math.sin(i*Math.PI/4),y,.083+r*.836*Math.cos(i*Math.PI/4)];
  for (let i = 0; i < 8; i++) {
    m.beam(ridge,point(i,.198,.03),point(i+1,.198,.03),.024);
    m.beam(wall,point(i,.19,.096),point(i+1,.19,.096),.032);
    m.part("gem",gilt,...point(i,.19,.079),.024,.044,.029);
    m.beam(glass,point(i,.091,.244),point(i,.128,.219),.014);
    m.beam(glass,point(i,.128,.219),point(i,.149,.096),.013);
    m.part("crown",pale,...point(i,.148,.104),.036,.022,.037);
    if (tier > 1) {
      m.beam(glass,point(i,.02,h-.032),point(i,.058,h-.063),.009);
      m.beam(glass,point(i,.058,h-.063),point(i,.079,.253),.009);
    }
  }
  m.part("octagon",glass,-.035,.257,.083,.187,.015,.162);
  m.part("octagon",gilt,-.035,.177,.083,.084,.023,.087);
  m.part("crown",pale,-.035,h,.083,.044,.048,.041);
  // A timber seat and raised glazed trellis under the little roof.
  for (let i = 0; i < 3; i++) m.box(plank,.136,.058,-.191+i*.031,.167,.019,.026);
  for (const dx of [.084,.188]) m.box(bark,dx,.029,-.158,.021,.058,.082);
  for (const dy of [.088,.119]) m.box(sapwood,.136,dy,-.194,.158,.026,.019);
  m.box(ridge,.136,.158,-.155,.194,.033,.138);
  for (let i = 0; i < tier; i++) {
    const x = [-.202,.271,-.017][i], z = [-.111,.109,-.229][i];
    for (const dir of [-1,1]) {
      m.beam(bark,[x,h*.28,z],[x+dir*.068,h*.545,z+.045],.022);
      m.part("crown",i === 1 ? "#5cac4d" : "#ff8883",x+dir*.066,h*.733,z+.033,.124,.16,.122);
      m.part("crown",i === 1 ? "#89cf58" : "#ffd1b7",x+dir*.066,h*.796,z+.048,.079,.12,.099);
      m.part("crown",i === 1 ? "#66bd50" : "#ff7889",x+dir*.051,.039,z+.044,.107,.075,.087);
    }
  }
  if (tier === 3) {
    for (let i = 0; i < 6; i++) m.box(wall,-.225+i*.082,.011,.302,.075,.022,.052);
    votiveLight(site,-.266,0,.211,.176);
    votiveLight(site,.189,0,.231,.176);
  }
}

export function gallery(site: Site,w: number,y: number) {
  const { m, wall, ridge, trim, materials } = site;
  const face = w*.355;
  for (const side of [-1,1]) {
    const t = side*w*.264;
    // Slit windows on each storey alternate with the cantilevered cornice.
    m.box(trim,t,y+.064,face,.013,.119,.019);
    m.box(trim,-face,y+.064,t,.019,.119,.013);
    m.box(wall,-face,y+.064,side*w*.142,.013,.088,w*.174);
    m.box(materials.glass,-face-.009,y+.064,side*w*.142,.009,.061,w*.103);
    m.box(wall,-face-.015,y+.081,side*w*.142,.009,.007,w*.122);
    m.box(materials.glass,side*w*.072,y+.056,face+.009,w*.103,.054,.009);
    m.beam(ridge,[t,y+.079,face],[t,y+.117,w*.456],.015);
    m.beam(ridge,[-face,y+.079,t],[-w*.456,y+.117,t],.015);
  }
  m.box(trim,0,y+.111,0,w*.812,.022,w*.807);
  m.box(wall,0,y+.016,0,w*.789,.022,w*.793);
  m.box(gilt,0,y+.092,face+.019,w*.271,.012,.013);
  handrail(m,[-w*.344,y+.016,w*.394],[w*.344,y+.016,w*.394],.033,5,ridge);
  handrail(m,[-w*.394,y+.016,w*.344],[-w*.394,y+.016,-w*.344],.033,5,ridge);
  m.box(zinc,0,y+.01,w*.386,w*.762,.012,w*.057);
  m.box(zinc,-w*.386,y+.01,0,w*.057,.012,w*.762);
}
