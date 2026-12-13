import { catenary, handrail, patina, type Point } from "./factoryKit";
import { bark, gilt, glass, pale, plank, stone, type Site } from "./ruralKit";

export function votiveLight(site: Site, x: number, y: number, z: number, h: number) {
  const { m, coat, ridge, wall } = site;
  if (site.nation === "determia") {
    // Cast bollard with an amber lantern behind two iron uprights.
    m.box(site.trim,x,y+h*.092,z,h*.494,h*.184,h*.494);
    m.box(wall,x,y+h*.397,z,h*.288,h*.428,h*.288);
    m.box(ridge,x,y+h*.589,z,h*.445,h*.083,h*.445);
    m.box("#ffd18a",x,y+h*.771,z,h*.316,h*.31,h*.316);
    for (const end of [-1,1])
      m.box(ridge,x+end*h*.17,y+h*.769,z+end*h*.17,h*.058,h*.32,h*.058);
    m.box(ridge,x,y+h*.934,z,h*.547,h*.093,h*.547);
    m.box(coat,x,y+h*.997,z,h*.348,h*.063,h*.348);
    return;
  }
  m.part("hip",wall,x,y+h*.097,z,h*.651,h*.194,h*.651);
  m.box(ridge,x,y+h*.346,z,h*.205,h*.373,h*.205);
  m.box(plank,x,y+h*.536,z,h*.511,h*.116,h*.511);
  m.box("#ffdc72",x,y+h*.713,z,h*.371,h*.305,h*.371);
  for (const dir of [-1,1]) {
    m.box(ridge,x+dir*h*.177,y+h*.716,z+h*.188,h*.046,h*.336,h*.046);
    m.box(ridge,x-h*.192,y+h*.716,z+dir*h*.131,h*.046,h*.336,h*.046);
  }
  m.part("hip",coat,x,y+h*.916,z,h*.659,h*.173,h*.659);
  m.part("gem",gilt,x,y+h*1.047,z,h*.148,h*.183,h*.148);
}

// A lipped stone walk fits the three different temple clearings. The stair
// geometry is independent of the original floor, so no root or rock has to move.
export function templeApproach(site: Site, x: number, z: number, w: number, mountain: boolean) {
  const { m, tier, wall, ridge } = site;
  const front = z+.391*w;
  const step = mountain ? .027 : .043;
  for (let i = 0; i < 3; i++) {
    const pz = front+step*(.5+i), y = .048-i*.016;
    m.box(stone,x,y*.5,pz,w*.58,y,step);
    m.box(wall,x,y,pz,w*.566,.009,step*.951);
    for (const side of [-1,1]) {
      m.box(ridge,x+.278*w*side,y+.01,pz,.021,.024,step);
      m.box(wall,x+.278*w*side,y+.022,pz,.024,.009,step);
    }
  }
  for (const side of [-1,1]) {
    const dx = x+side*w*.429;
    handrail(m,[dx,.053,front-.03],[dx,.053,z-w*.342],.052,tier+3,wall);
    for (const end of [-1,1]) {
      const dz = z+end*w*.337;
      m.box(wall,dx,.094,dz,.036,.078,.036);
      m.box(ridge,dx,.026,dz,.047,.051,.047);
      m.part("hip",gilt,dx,.143,dz,.039,.021,.039);
    }
    if (tier > 1) {
      const lx = x+side*w*.401;
      votiveLight(site,lx,0,front+step*1.5,.12+tier*.013);
      for (const i of [0,1,2]) {
        const dz = z+(i-1)*w*.203;
        m.box(ridge,x+side*w*.49,.029,dz,.023,.054,w*.071);
        m.box(wall,x+side*w*.49,.055,dz,.029,.012,w*.137);
      }
    }
  }
  if (tier === 3) {
    for (const dx of [-.18,0,.18])
      m.box(wall,x+w*dx,.006,front+step*3.5,w*.162,.012,step*.937);
  }
}

export function bellCourt(site: Site, x: number, z: number, w: number, lintel: number, forest: boolean, chain: number) {
  const { m, tier, ridge, wall, coat, trim } = site;
  // Painted tie beams, stepped brackets, hanging offerings and a plaited cord.
  for (const end of [-1,1]) {
    const pz = z+w*.239*end;
    m.box(ridge,x,lintel-.019,pz,w*.807,.04,w*.101);
    m.box(trim,x,lintel-.021,pz+end*w*.047,w*.69,.013,.009);
    m.box(ridge,x+end*w*.301,lintel-.019,z,.039,.037,w*.721);
    for (const side of [-1,1]) {
      const px = x+w*.301*side;
      m.box(wall,px,lintel-.051,pz,w*.149,.022,w*.119);
      m.box(coat,px,lintel-.063,pz,w*.111,.016,w*.144);
      m.box(ridge,px,.129,pz,w*.111,.014,w*.107);
      m.beam(ridge,[px,lintel-.092,pz],[x+side*w*.182,lintel-.029,pz],.016);
      m.beam(trim,[px,lintel-.092,pz],[px,lintel-.039,z+end*w*.104],.014);
    }
  }
  const dz = z+w*.29;
  catenary(m,[x-w*.313,lintel-.067,dz],[x+w*.313,lintel-.067,dz],.027,gilt,.011);
  for (const i of [-2,-1,0,1,2]) {
    const py = lintel-.109+.004*i*i;
    m.part("gem",i % 2 ? pale : gilt,x+w*i*.104,py,dz,.023,.047,.013);
    m.box(trim,x+w*i*.104,py-.025,dz,.013,.026,.008);
  }
  if (forest) {
    // Living branches wrap around the crystal in place of a cast bell.
    for (const side of [-1,1]) {
      for (const dir of [-1,1]) {
        m.beam(bark,[x,.112,z],[x+side*.128,.071,z+dir*.072],.018);
        m.beam(bark,[x+side*.087,.103+(lintel-.101)*.59,z],[x+side*.135,lintel-.066,z+dir*.07],.015);
        m.part("crown",dir > 0 ? "#53be64" : "#84ce56",x+side*.137,lintel-.063,z+dir*.069,.092,.082,.088);
        m.part("gem",gilt,x+side*.127,lintel-.102,z+dir*.08,.033,.046,.031);
      }
      m.part("octagon",patina,x+side*.049,.155,z,.039,.041,.041);
      m.part("gem",pale,x+side*.046,.171,z,.021,.028,.025);
    }
  } else {
    const bearing = lintel-chain;
    m.part("drum",patina,x,bearing-.025+chain/2,z,.069,.041+chain,.112);
    for (const b of [.039,.085,.132])
      m.part("octagon","#d27526",x,bearing-b,z,.161,.012,.158);
    for (let i = 0; i < 8; i++) {
      const a = i*Math.PI/4;
      m.part("gem",pale,x+.078*Math.sin(a),bearing-.103,z+.078*Math.cos(a),.022,.031,.022);
    }
    // Two hanging lines support the horizontal striker.
    m.part("octagon",bark,x-.114,bearing-.144,z,.05,.166,.052,Math.PI/2);
    for (const d of [-1,1]) {
      m.box(ridge,x-.114,bearing-.08+chain/2,z+d*.048,.009,.133+chain,.009);
      m.part("octagon",gilt,x-.114,bearing-.144,z+d*.067,.054,.012,.054,Math.PI/2);
    }
    for (const side of [-1,1]) {
      const dx = side*.292;
      if (tier === 3) {
        m.box(trim,dx,.199,.003,.089,.021,.089);
        m.box(ridge,dx,.261,.003,.106,.017,.106);
        for (const dz of [-.031,.031]) for (const px of [-.032,.032])
          m.box(trim,dx+px,.243,.003+dz,.011,.092,.011);
      } else {
        votiveLight(site,dx,0,.003,.155);
      }
    }
  }
}

export function cliffTablet(site: Site,x: number,z: number,h: number) {
  const { m, tier, wall, ridge, trim } = site;
  // The cut stone has a metal inlay rising to a split crown. A retaining
  // bracket holds the walk above the steep part of the cliff.
  m.part("hip",stone,x,.099,z,.189,.071,.168);
  m.box(trim,x,.132,z,.174,.013,.161);
  m.box(ridge,x,h*.717,z,.161,.026,.127);
  m.box(wall,x,h*.687,z,.13,.02,.131);
  for (const side of [-1,1]) {
    m.beam(trim,[x+side*.069,.114,z+.051],[x+side*.029,h*.698,z+.024],.011);
    const dx = x+side*.121;
    m.box(ridge,dx,.149,z+.063,.066,.048,.074);
    m.box(gilt,dx,.173,z+.063,.069,.015,.077);
    m.part("gem",pale,dx,.199,z+.085,.028,.061,.032);
    m.beam(wall,[dx,.136,z+.061],[x+side*.048,.114,z+.055],.021);
    if (tier > 1) {
      const back = x+side*.18;
      m.box(ridge,back,.064,z,.032,.128,.176);
      m.beam(wall,[back,.032,z+.069],[dx,.124,z+.02],.019);
      handrail(m,[back,.129,z-.087],[back,.129,z+.074],.051,4,trim);
    }
  }
  for (const b of [-1,0,1]) {
    m.box(pale,x,h*(.421+.071*b),z+.091,b === 0 ? .039 : .027,.009,.009);
    m.part("gem",gilt,x-.05,h*(.46+.071*b),z,.03,.029,.039);
  }
  m.box(pale,x,h*.421,z+.096,.007,h*.184,.008);
}

export function pearlBasin(site: Site,z: number,h: number) {
  const { m, tier, coat, wall, trim, ridge } = site;
  const circle = (i:number,r:number,y:number):Point => [Math.sin(i*Math.PI/4)*r,y,z+Math.cos(i*Math.PI/4)*r];
  for (let i = 0; i < 8; i++) {
    const top = h-(i > 4 || i < 2 ? .211 : .086);
    const node = circle(i,.222,top);
    m.beam(trim,circle(i,.062,.188),circle(i,.161,.182+(top-.166)*.482),.015);
    m.beam(trim,circle(i,.161,.182+(top-.166)*.482),node,.014);
    m.part("octagon",gilt,...circle(i,.222,top-.034),.081,.018,.081);
    m.part("gem",pale,...circle(i,.257,top+.014),.042,.071,.039);
    // Each facet of the platform has a raised rail, a pilaster and a
    // pearl finial. Alternate pilings have their own underwater braces.
    const p = circle(i,.296,.111);
    m.box(ridge,...circle(i,.296,.137),.034,.065,.034,0,i*Math.PI/4);
    m.box(wall,...circle(i,.296,.172),.044,.019,.044,0,i*Math.PI/4);
    m.part("crown",i % 2 ? glass : gilt,...circle(i,.296,.197),.041,.044,.04);
    if (i !== 0 && i !== 7) handrail(m,p,circle(i+1,.296,.111),.047,4,wall);
    m.beam(trim,circle(i,.299,.062),circle(i+1,.299,.062),.021);
    m.beam(coat,circle(i,.274,.016),circle(i+1,.274,.082),.021);
    m.part("octagon",ridge,...circle(i,.274,.061),.041,.122,.041);
    if (tier > 1) {
      const next = h-((i+1) % 8 > 4 || (i+1) % 8 < 2 ? .211 : .086);
      catenary(m,circle(i,.222,top-.032),circle(i+1,.222,next-.032),.039,gilt,.008);
      if (tier === 3) {
        m.part("gem",glass,...circle(i+.5,.205,(top+next)/2-.079),.025,.042,.026);
        m.part("gem",pale,...circle(i+.5,.208,(top+next)/2-.103),.02,.029,.02);
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const y = .093-i*.021;
    m.box(stone,0,y/2,z+.281+i*.035,.189,y,.036);
    m.box(wall,0,y,z+.281+i*.035,.181,.01,.035);
  }
  for (const dir of [-1,1]) {
    m.beam(trim,[dir*.089,.119,z+.273],[dir*.089,.04,z+.396],.021);
    if (tier > 1) {
      m.part("octagon",gilt,dir*.314,.037,z,.129,.022,.129);
      m.part("octagon",wall,dir*.314,.158,z,.111,.028,.111);
    }
  }
}
