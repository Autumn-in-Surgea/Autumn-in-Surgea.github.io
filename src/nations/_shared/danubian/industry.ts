import type { Miniature } from "../../../scene/miniature";
import {
  cargoStraps, catenary, flywheel, gantry, handrail,
  rope, russet, serviceBay, strut, zinc, type Point,
} from "./factoryKit";
import { bark, gilt, metal, pale, plank, sapwood, stone, type Site } from "./ruralKit";

// The hoist and the saw bench share the same exposed iron roller.
function roller(m: Miniature, x: number, y: number, z: number, w: number, r: number, color = zinc) {
  m.part("octagon",color,x,y,z,r,w,r,Math.PI/2);
  for (const side of [-1,1])
    m.part("octagon",metal,x,y,z+side*w*.46,r*1.236,w*.098,r*1.236,Math.PI/2);
}

export function granary(site: Site, x: number, z: number, h: number) {
  const { m, ridge } = site;
  m.box(ridge,x-.078,h*.186,z,.023,h*.245,.073);
  m.box(metal,x-.092,h*.173,z,.011,h*.196,.048);
  m.part("octagon",ridge,x,h*.951,z,.055,h*.089,.055);
  m.part("hip",pale,x,h*.998,z,.062,.022,.062);
}

export function millGallery(site: Site, x: number, z: number, hub: number) {
  const { m, tier, ridge } = site;
  const y = hub*.653;
  // Keep the gallery inside the plane of the vanes.
  const ring = (i: number,r: number,h: number): Point =>
    [x+r*Math.sin(Math.PI*i/4),h,z+r*Math.cos(Math.PI*i/4)];
  for (let i = 0; i < 8; i++) {
    m.beam(plank,ring(i,.189,y),ring(i+1,.189,y),.022,.052);
    m.beam(ridge,ring(i,.203,y),ring(i,.203,y+.045),.009);
    m.beam(ridge,ring(i,.203,y+.045),ring(i+1,.203,y+.045),.011);
  }
  for (const side of [-1,1]) {
    m.box(bark,x+side*.043,.061,z+.193,.014,.123,.032);
    m.box(pale,x-.117,hub*.824,z+.058*side,.022,.069,.056,0,0,-.269);
    m.box(ridge,x-.129,hub*.822,z+.058*side,.013,.046,.037,0,0,-.269);
  }
  m.box(plank,x,.127,z+.175,.122,.017,.069);
  if (tier > 1) {
    m.beam(strut,[.019,hub*.62,-.139],[.205,.165,-.108],.041);
    if (tier === 3) {
      gantry(m,[-.331,.329,-.261],[-.128,hub*.825,-.167],.047,4);
    }
  }
}

function timberRacks(m: Miniature, x: number, z: number, count: number) {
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
  // A timber drag winch sits beside the stack.
  const base = tier === 1 ? 0 : .145;
  m.box(ridge,.207,base+.023,.345,.181,.044,.087);
  roller(m,.209,base+.072,.344,.104,.076,bark);
  flywheel(m,.209,base+.075,.405,.069);
  for (const dx of [.152,.27]) {
    m.box(zinc,dx,base+.054,.348,.018,.094,.046);
    m.box(gilt,dx,base+.101,.346,.031,.016,.046);
  }
  if (tier > 1) {
    for (let i = 0; i < 5; i += 2) {
      const x = .051+i*.072;
      m.box(bark,x,.064,.4,.026,.129,.022);
    }
    m.box(sapwood,.191,.025,.41,.336,.03,.016);
    if (tier === 3) {
      gantry(m,[-.027,.539,.282],[.371,.539,.282],.055,4,bark);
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
  const { m } = site;
  m.part("octagon",zinc,x,h-.011,z,.135,.021,.135);
  m.part("octagon","#190f23",x,h,z,.095,.006,.095);
}

export function sawBench(site: Site) {
  const { m, tier, ridge } = site;
  timberRacks(m,-.246,.225,5);
  // Infeed rollers, parallel fences and the belt returning to the drive shaft.
  for (const x of [-.071,.032,.232,.331]) {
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
    if (tier === 3) {
      gantry(m,[.281,.346,-.195],[.281,.346,-.034],.05,4);
    }
  }
}

export function windingGear(site: Site, x: number, head: number) {
  const { m, tier, ridge } = site;
  // Braced pit mouth. The sleepers follow the same diagonal as the skip rails.
  for (let i = 0; i < 5; i++) {
    const t = i/4;
    m.box(bark,x+.21*t,.011,.142+.264*t,.167,.018,.024,0,.665);
  }
  for (const s of [-1,1]) {
    const post = x+s*.097;
    m.beam(bark,[post,.087,.169],[x+s*.033,.165,.169],.022);
    for (const h of [.034,.139]) m.box(metal,post,h,.116,.047,.018,.126);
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
  }
  roller(m,.029,.094,.213,.12,.104,ridge);
  catenary(m,[.003,.138,.255],[.153,head+.043,.253],.006,metal);
  catenary(m,[.292,.114,.177],[.247,head+.038,.236],.005,metal);
  if (tier > 1) {
    cargoStraps(m,.224,head-.221,.265,.102);
    for (const side of [-1,1])
      m.beam(rope,[.224,head-.105,.264],[.224+side*.04,head-.138,.265],.011);
    if (tier === 3) {
      serviceBay(site,.352,.12,.333,.208,.242,.179);
      gantry(m,[.201,.366,.198],[.367,.294,.32],.039,5);
    }
  }
}

export function foundry(site: Site, x: number) {
  const { m, tier, coat, ridge } = site;
  // Dark firebrick around a bright furnace mouth.
  for (let i = 0; i < 9; i++) {
    const a = Math.PI*(i+.5)/9;
    m.box(i === 4 ? gilt : russet,x+.107*Math.cos(a),.088+.087*Math.sin(a),.278,.042,.034,.059,0,0,a);
  }
  for (const side of [-1,1]) {
    m.box(metal,x+side*.101,.064,.287,.038,.093,.039);
    m.box(zinc,x+side*.089,.075,.354,.024,.022,.123);
    m.beam(russet,[x+side*.092,.146,.271],[x+side*.075,.216,.079],.029);
  }
  // A rectangular bellows chest and its drive rod stand left of the hearth.
  m.box(ridge,-.343,.052,.15,.098,.105,.156);
  for (let i = 0; i < 4; i++) m.box(i % 2 ? russet : bark,-.343,.116+i*.021,.15,.099+i*.008,.02,.148);
  m.beam(zinc,[-.341,.178,.164],[x,.177,.126],.038);
  m.box(coat,-.342,.201,.148,.137,.022,.189);
  m.beam(metal,[-.34,.2,.216],[-.327,.117,.28],.016);
  flywheel(m,-.333,.098,.29,.081);
  if (tier > 1) {
    // The open charge shed sits in the gap between the two remaining trees
    // of a forest site. A short duct goes back into the furnace chimney.
    serviceBay(site,.078,0,-.173,.221,.243,.188);
    m.beam(strut,[.049,.172,-.186],[x,.271,.081],.037);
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
