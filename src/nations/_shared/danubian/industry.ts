import type { Miniature } from "../../../scene/miniature";
import {
  barrel, cargoStraps, catenary, flywheel, gantry, handrail, ladder, patina,
  rope, russet, serviceBay, strut, zinc, type Point,
} from "./factoryKit";
import { bark, gilt, metal, pale, plank, sapwood, stone, type Site } from "./ruralKit";

// The hoist, the thresher and the saw bench share the same exposed iron roller.
function roller(m: Miniature, x: number, y: number, z: number, w: number, r: number, color = zinc) {
  m.part("octagon",color,x,y,z,r,w,r,Math.PI/2);
  for (const side of [-1,1])
    m.part("octagon",metal,x,y,z+side*w*.46,r*1.236,w*.098,r*1.236,Math.PI/2);
}

// Tapered mouths are open boxes with a dark throat, never a solid pyramid.
function hopper(m: Miniature, x: number, y: number, z: number, w: number, d: number) {
  m.box(metal,x,y+.012,z,w*.91,.018,d*.89);
  for (const s of [-1,1]) {
    m.box(zinc,x+w*s*.407,y,z,.014,.065,d,0,0,-s*.34);
    m.box(strut,x,y,z+s*d*.416,w,.065,.012,s*.34);
  }
}

export function granary(site: Site, x: number, z: number, h: number) {
  const { m, ridge, wall } = site;
  ladder(m,x,z+.087,.023,h*.84);
  for (let i = 0; i < 10; i++) {
    const a = i*Math.PI/5;
    m.box(wall,x+.082*Math.sin(a),h*.394,z+.082*Math.cos(a),.009,h*.583,.009,0,a);
  }
  for (const b of [.245,.465,.749]) m.part("drum",zinc,x,h*b,z,.171,.008,.171);
  m.box(ridge,x-.078,h*.186,z,.023,h*.245,.073);
  m.box(metal,x-.092,h*.173,z,.011,h*.196,.048);
  m.part("octagon",ridge,x,h*.951,z,.055,h*.089,.055);
  m.part("hip",pale,x,h*.998,z,.062,.022,.062);
}

export function threshingYard(site: Site, barn: number) {
  const { m, coat, tier, ridge } = site;
  // A hand-fed thresher and chaff chute beside a pair of tied straw rolls.
  const y = .128, x = .332;
  m.box(coat,x,y,-.134,.125,.116,.108);
  m.box(ridge,x,.062,-.126,.158,.036,.108);
  roller(m,x,y,-.148,.167,.078,plank);
  flywheel(m,x,y,-.051,.071);
  hopper(m,x,.199,-.132,.141,.111);
  m.box(sapwood,x,.218,-.132,.094,.016,.066);
  for (const dx of [-.062,.062]) for (const dz of [-.041,.041])
    m.box(strut,x+dx,.031,-.132+dz,.017,.062,.017);
  m.box(zinc,.407,.086,-.144,.072,.019,.069,0,0,-.3);
  for (const [px,pz] of [[.342,.024],[.331,.183]]) {
    for (const dz of [-.047,.047]) m.part("octagon",plank,px,.067,pz+dz,.132,.011,.132,Math.PI/2);
    m.part("octagon",sapwood,px,.067,pz+.073,.086,.007,.086,Math.PI/2);
    m.part("octagon",plank,px,.067,pz+.078,.029,.004,.029,Math.PI/2);
  }
  const posts = [-.37,-.153,.05,.258];
  for (const px of posts) {
    m.box(plank,px,.112,.336,.03,.013,.03);
    m.box(metal,px,.077,.359,.009,.009,.009);
  }
  for (let i = 1; i < posts.length; i++) {
    m.beam(bark,[posts[i-1],.024,.324],[posts[i],.087,.324],.017);
    m.box(plank,(posts[i-1]+posts[i])/2,.031,.34,posts[i]-posts[i-1],.017,.022);
  }
  // A channel down the long edge of the rows, fed from a wooden sluice.
  for (const dx of [-.455,-.397]) m.box(bark,dx,.022,.038,.012,.044,.569);
  m.box("#6ab3b9",-.426,.022,.038,.046,.028,.569);
  for (let i = 0; i < 8; i++) m.box(sapwood,-.426,.043,-.234+i*.014,.078,.014,.013);
  for (const px of [-.453,-.399]) m.box(plank,px,.076,-.117,.023,.152,.021);
  m.box(bark,-.426,.14,-.117,.108,.028,.027);
  m.box(zinc,-.426,.069,-.117,.051,.066,.017);
  if (tier < 3) {
    // Bagging station on a planked apron placed clear of the field entrance.
    for (let i = 0; i < 5; i++)
      m.box(i % 2 ? plank : bark,-.096+i*.039,.009,.396,.037,.018,.073);
    for (const dx of [-.074,.027]) {
      m.part("crown",sapwood,dx,.073,.395,.099,.126,.094);
      m.part("octagon",bark,dx,.118,.395,.052,.012,.054);
      m.part("hip",pale,dx,.137,.395,.054,.031,.053,0,0,Math.PI);
    }
  }
  if (tier > 1) {
    // The threshing floor feeds the elevator, then a twin conveyor at tier three.
    const top = barn*.76;
    m.box(ridge,.043,top/2,-.323,.046,top,.069);
    gantry(m,[.044,top-.044,-.285],[.151,top-.044,-.285],.048,3);
    m.box(coat,.044,top,-.314,.066,.081,.105);
    roller(m,.044,top,-.305,.119,.049);
    handrail(m,[.016,top,-.257],[.175,top,-.257],.05,3);
    m.box(strut,.095,top,-.3,.164,.012,.096);
    if (tier === 3) {
      gantry(m,[.177,top,-.307],[.344,top-.082,-.307],.048,4);
      m.box(plank,-.24,.116,.356,.219,.012,.09);
      for (let i = 0; i < 6; i++) m.box(bark,-.338+i*.039,.123,.357,.006,.009,.089);
      for (const px of [-.304,-.201]) {
        m.part("crown",sapwood,px,.151,.359,.103,.106,.093);
        m.part("octagon",bark,px,.198,.36,.042,.014,.041);
        m.part("hip",pale,px,.211,.36,.049,.018,.044,0,0,Math.PI);
      }
    }
  }
}

export function millGallery(site: Site, x: number, z: number, hub: number) {
  const { m, coat, tier, ridge } = site;
  const y = hub*.653;
  // Separate viewing gallery inside the vane's plane with angled knees.
  const ring = (i: number,r: number,h: number): Point =>
    [x+r*Math.sin(Math.PI*i/6),h,z+r*Math.cos(Math.PI*i/6)];
  for (let i = 0; i < 12; i++) {
    m.beam(plank,ring(i,.189,y),ring(i+1,.189,y),.022,.052);
    m.beam(bark,ring(i,.135,y-.057),ring(i,.19,y),.012);
    m.beam(ridge,ring(i,.203,y),ring(i,.203,y+.045),.009);
    m.beam(ridge,ring(i,.203,y+.045),ring(i+1,.203,y+.045),.011);
  }
  for (const side of [-1,1]) {
    m.box(bark,x+side*.043,.061,z+.193,.014,.123,.032);
    m.box(pale,x-.117,hub*.824,z+.058*side,.022,.069,.056,0,0,-.269);
    m.box(ridge,x-.129,hub*.822,z+.058*side,.013,.046,.037,0,0,-.269);
  }
  m.box(plank,x,.127,z+.175,.122,.017,.069);
  for (const dx of [.214,.329]) {
    m.part("octagon",bark,dx,.119,.226,.068,.012,.064);
    m.part("hip",pale,dx,.143,.226,.073,.033,.074,0,0,Math.PI);
    m.part("gem",coat,dx-.025,.077,.272,.038,.043,.026);
  }
  if (tier > 1) {
    cargoStraps(m,.302,0,.046,.115);
    barrel(m,.169,0,.071,.084);
    m.beam(strut,[.019,hub*.62,-.139],[.205,.165,-.108],.041);
    if (tier === 3) {
      gantry(m,[-.331,.329,-.261],[-.128,hub*.825,-.167],.047,4);
      for (const dx of [-.102,.035,.165]) cargoStraps(m,dx,.054,.32,.115);
    }
  }
}

function timberRacks(m: Miniature, x: number, z: number, count: number) {
  for (let i = 0; i < count; i++) {
    const px = x+(i % 3-1)*.088+(i > 2 ? .044 : 0), y = .053+(i > 2 ? .082 : 0);
    const front = z+(i % 2 ? .133 : .1185);
    m.part("octagon",plank,px,y,front+.006,.047,.005,.047,Math.PI/2);
    m.part("octagon",sapwood,px,y,front+.01,.027,.004,.027,Math.PI/2);
  }
  for (const dir of [-1,1]) {
    const tie = z+dir*.073;
    m.box(plank,x,.012,tie,.337,.024,.032);
    for (const sign of [-1,1]) {
      m.box(bark,x+sign*.145,.065,tie,.021,.13,.026);
      m.beam(rope,[x+sign*.144,.107,tie],[x+sign*.047,count > 3 ? .186 : .109,tie],.013);
    }
    m.box(rope,x,count > 3 ? .186 : .109,tie,.096,.013,.013);
  }
}

export function lumberTools(site: Site) {
  const { m, tier, coat, ridge } = site;
  timberRacks(m,-.235,.305,tier === 1 ? 3 : 5);
  // Stacked timbers at the corner notches distinguish the cabin from the mill.
  for (let i = 0; i < 3+tier; i++) {
    const h = .045+i*.04;
    m.box(bark,-.15,h,.106,.018,.009,.222);
    for (const z of [.015,.218]) m.box(plank,-.164,h,z,.032,.024,.021);
  }
  // Bull wheel, band brake and pulley block on a timber drag winch.
  const base = tier === 1 ? 0 : .145;
  m.box(ridge,.207,base+.023,.345,.181,.044,.087);
  roller(m,.209,base+.072,.344,.104,.076,bark);
  flywheel(m,.209,base+.075,.405,.069);
  for (const dx of [.152,.27]) {
    m.box(zinc,dx,base+.054,.348,.018,.094,.046);
    m.box(gilt,dx,base+.101,.346,.031,.016,.046);
  }
  for (const s of [-1,1]) {
    m.beam(bark,[.308,.013,.172+s*.095],[.308,.225,.16],.03);
    m.beam(zinc,[.268,.018,.167+s*.084],[.346,.109,.163+s*.047],.009);
  }
  roller(m,.308,.216,.162,.106,.069);
  catenary(m,[.308,.24,.214],[.21,base+.1,.318],.021);
  if (tier > 1) {
    for (let i = 0; i < 5; i++) {
      const x = .051+i*.072;
      m.box(bark,x,.064,.4,.026,.129,.022);
      m.box(plank,x,.084,.412,.018,.03,.009);
    }
    m.box(sapwood,.191,.025,.41,.336,.03,.016);
    if (tier === 3) {
      gantry(m,[-.027,.539,.282],[.371,.539,.282],.055,7,bark);
      catenary(m,[.365,.584,.281],[.017,.567,.281],.032);
      roller(m,.021,.521,.281,.094,.064);
      for (const end of [-1,1]) {
        m.beam(rope,[.023,.328,.287],[.022+end*.087,.264,.282],.008);
        m.part("octagon",sapwood,.022+end*.123,.269,.282,.061,.009,.061,0,0,Math.PI/2);
      }
      m.box(coat,.355,.313,.282,.065,.068,.065);
    }
  }
}

export function boiler(site: Site, x: number,z: number,h: number) {
  const { m, ridge } = site;
  m.part("octagon",zinc,x,h-.011,z,.135,.021,.135);
  m.part("octagon","#190f23",x,h,z,.095,.006,.095);
  for (const b of [.27,.508,.66]) m.part("octagon",ridge,x,h*b,z,.141,.014,.141);
  ladder(m,x,z+.07,.086,h-.047);
  for (let i = 0; i < 8; i++) {
    const a = i*Math.PI/4;
    m.box(russet,x+.059*Math.sin(a),h*.837,z+.059*Math.cos(a),.021,.048,.016,0,a);
  }
}

export function sawBench(site: Site) {
  const { m, tier, ridge } = site;
  timberRacks(m,-.246,.225,5);
  // Infeed rollers, parallel fences and the belt returning to the drive shaft.
  for (const x of [-.071,-.01,.051,.209,.27,.331]) {
    roller(m,x,.155,.17,.161,.038);
    m.box(zinc,x,.092,.248,.018,.078,.027);
  }
  for (const z of [.078,.267]) m.box(metal,.127,.125,z,.47,.021,.014);
  for (const s of [-1,1]) {
    m.box(bark,.130,.168,.178+s*.065,.489,.017,.041);
    m.box(sapwood,.129,.18,.178+s*.065,.489,.008,.041);
  }
  m.part("octagon",gilt,.128,.209,.241,.035,.023,.034,Math.PI/2);
  m.box(metal,.129,.145,.232,.022,.131,.019);
  m.box(zinc,.232,.058,.271,.122,.091,.041);
  for (const y of [.066,.087])
    m.beam(rope,[.123,.209,.248],[.289,y,.286],.012);
  flywheel(m,.303,.082,.285,.067,ridge);
  // Dust exhaust over the saw runs to a drying shed.
  if (tier > 1) {
    m.beam(zinc,[.128,.284,.123],[.128,.339,.039],.033);
    m.part("hip",ridge,.128,.284,.12,.106,.044,.061);
    m.beam(metal,[.128,.339,.039],[.283,.347,-.189],.036);
    for (const x of [-.061,.057,.234]) m.box(rope,x,.037*tier/2+.001,.353,.012,.037*tier+.003,.113);
    if (tier === 3) {
      serviceBay(site,.183,0,.36,.252,.185,.151);
      cargoStraps(m,.356,0,.323,.123);
      gantry(m,[.281,.346,-.195],[.281,.346,-.034],.05,4);
    }
  }
}

export function windingGear(site: Site, x: number, head: number) {
  const { m, tier, coat, ridge } = site;
  // Braced pit mouth. The sleepers follow the same diagonal as the skip rails.
  for (let i = 0; i < 8; i++) {
    const t = i/7;
    m.box(bark,x+.21*t,.011,.142+.264*t,.167,.018,.024,0,.665);
  }
  for (const s of [-1,1]) {
    const post = x+s*.097;
    m.beam(bark,[post,.087,.169],[x+s*.033,.165,.169],.022);
    for (const h of [.034,.139]) m.box(metal,post,h,.116,.047,.018,.126);
    m.box(zinc,post,.147,.184,.023,.013,.021);
    m.box(gilt,post,.117,.184,.02,.04,.02);
    m.box(metal,post,.095,.184,.028,.011,.028);
    const px = .08+s*.055;
    m.part("octagon",zinc,px,.044,.412,.044,.01,.044,Math.PI/2);
    m.part("octagon",gilt,px,.044,.419,.021,.01,.021,Math.PI/2);
    m.box(metal,px,.093,.401,.012,.066,.013);
    m.box(zinc,.08,.053+s*.026,.402,.181,.011,.012);
  }
  m.box(ridge,.08,.11,.344,.202,.017,.119);
  m.box(metal,.08,.119,.346,.169,.008,.095);
  // Two independent sheaves and a sloping haulage line. The service landing
  // leaves the front of the shaft visible through the lattice.
  flywheel(m,.197,head-.011,.258,.068,metal);
  const top = head-.093;
  m.box(zinc,.2,top,.157,.236,.024,.135);
  handrail(m,[.094,top,.088],[.309,top,.088],.058,5);
  for (const dir of [-1,1]) {
    const px = .198+.083*dir;
    m.beam(zinc,[px,.02,.226],[px,top,.148],.021);
    m.box(metal,px,.023,.224,.064,.046,.071);
    m.box(gilt,px,top+.045,.232,.024,.022,.012);
  }
  ladder(m,.297,.212,.013,top+.034);
  roller(m,.029,.094,.213,.12,.104,ridge);
  for (const z of [.185,.205,.225,.245]) m.part("octagon",rope,.029,.094,z,.108,.01,.108,Math.PI/2);
  catenary(m,[.003,.138,.255],[.153,head+.043,.253],.006,metal);
  catenary(m,[.292,.114,.177],[.247,head+.038,.236],.005,metal);
  if (tier > 1) {
    cargoStraps(m,.224,head-.221,.265,.102);
    for (const side of [-1,1])
      m.beam(rope,[.224,head-.105,.264],[.224+side*.04,head-.138,.265],.011);
    if (tier === 3) {
      serviceBay(site,.352,.12,.333,.208,.242,.179);
      hopper(m,.351,.183,.327,.145,.131);
      m.box(coat,.346,.145,.335,.112,.05,.106);
      gantry(m,[.201,.366,.198],[.367,.294,.32],.039,5);
    }
  }
}

export function foundry(site: Site, x: number) {
  const { m, tier, coat, ridge } = site;
  // A dark firebrick arch with a bright throat, a grate and a short
  // run of linked moulds carrying the orange pour to the cooling bed.
  for (let i = 0; i < 9; i++) {
    const a = Math.PI*(i+.5)/9;
    m.box(i === 4 ? gilt : russet,x+.107*Math.cos(a),.088+.087*Math.sin(a),.278,.042,.034,.059,0,0,a);
  }
  for (const side of [-1,1]) {
    m.box(metal,x+side*.101,.064,.287,.038,.093,.039);
    m.box(zinc,x+side*.089,.075,.354,.024,.022,.123);
    m.beam(russet,[x+side*.092,.146,.271],[x+side*.075,.216,.079],.029);
  }
  for (let i = -2; i <= 2; i++) {
    m.box("#b83e20",x+.037*i,.07,.362,.009,.021,.075);
    m.box("#ffe585",x+.034*i,.081,.336,.018,.005,.043);
  }
  // A rectangular bellows chest and its drive rod stand left of the hearth.
  m.box(ridge,-.343,.052,.15,.098,.105,.156);
  for (let i = 0; i < 4; i++) m.box(i % 2 ? russet : bark,-.343,.116+i*.021,.15,.099+i*.008,.02,.148);
  m.beam(zinc,[-.341,.178,.164],[x,.177,.126],.038);
  m.box(coat,-.342,.201,.148,.137,.022,.189);
  m.beam(metal,[-.34,.2,.216],[-.327,.117,.28],.016);
  flywheel(m,-.333,.098,.29,.081);
  for (const px of [.054,.167]) {
    m.box(patina,px,.057,.372,.064,.049,.015);
    m.box(strut,px,.076,.296,.106,.018,.142);
    m.box(pale,px,.13,.297,.029,.005,.097);
  }
  if (tier > 1) {
    // The open charge shed sits in the gap between the two remaining trees
    // of a forest site. A short duct goes back into the furnace chimney.
    serviceBay(site,.078,0,-.173,.221,.243,.188);
    for (const dx of [.018,.085,.152]) {
      m.box(metal,dx,.046,-.16,.06,.092,.122);
      m.part("crown",zinc,dx,.098,-.156,.072,.044,.111);
    }
    m.beam(strut,[.049,.172,-.186],[x,.271,.081],.037);
    if (tier === 3) {
      m.box(strut,.078,.216,-.183,.179,.026,.103);
      for (const dx of [.018,.079,.139]) {
        m.box(zinc,dx,.236,-.184,.039,.027,.081);
        m.box(metal,dx,.251,-.184,.021,.004,.067);
      }
    }
    m.box(metal,.123,.046,.399,.331,.035,.061);
    for (let i = 0; i < 8; i++) roller(m,-.016+i*.04,.071,.402,.065,.034);
    m.beam(strut,[x,.272,.081],[.248,.271,.198],.034);
    handrail(m,[.188,.186,.336],[.355,.186,.336],.056,4);
    m.box(metal,.276,.184,.264,.179,.017,.157);
    if (tier === 3) {
      gantry(m,[.128,.35,.214],[.343,.35,.214],.051,5);
      for (const side of [-1,1]) {
        const dx = .151+side*.055;
        m.box(ridge,dx,.255,.216,.016,.151,.086);
        m.box(zinc,dx,.217,.216,.023,.024,.104);
      }
      roller(m,.298,.285,.231,.114,.065,stone);
      m.beam(zinc,[.204,.316,.247],[.302,.284,.247],.014);
      m.box(russet,.153,.158,.215,.126,.027,.119);
    }
  }
}
