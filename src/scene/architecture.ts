import { Miniature } from "./miniature";
type Point = [number, number, number];

function compass(a:number,r:number,h:number):Point {
  return [Math.sin(a)*r,h,Math.cos(a)*r];
}

// Broken astronomical instrument on a paved octagonal terrace.
export function ruinModel() {
  const m = new Miniature();
  const rock = "#746584", bone = "#ffdeb0", gold = "#edaa3d", shadow = "#463651";
  m.part("octagon",rock,0,.047,0,.606,.095,.606);
  m.part("octagon",bone,0,.103,0,.557,.054,.557);
  m.part("octagon",shadow,0,.137,0,.466,.025,.466);
  for (let k=0;k<8;k++) {
    const a=k*Math.PI/4;
    // Sunken mosaic compass and broken stair treads.
    m.part("gem",gold,...compass(a,.144,.156),.037,.014,.137,0,a);
    if (k===3 || k===4 || k===1) continue;
    const steps = k===7 ? 4 : 2;
    for(let i=0;i<steps;i++) {
      m.part("bevel",i%2 ? "#d79d70" : bone,...compass(a,.303+.032*i,.078-.021*i),.132,.045,.076,0,a);
    }
  }
  for (const [x,z,h] of [[-.15,-.18,.22],[.196,.138,.114],[.18,-.175,.28]]) {
    m.part("bevel",rock,x,.151,z,.172,.082,.161);
    m.part("hip",bone,x,.16+h/2,z,.113,h,.118);
    for (const d of [-1,1]) {
      m.box("#d39365",x+d*.039,.14+h/2,z+.048,.017,h*.8,.016);
      m.box(gold,x-.05,.14+h/2,z+d*.039,.017,h*.8,.016);
    }
    m.box(gold,x,.12+h,z,.12,.042,.115);
    m.part("bevel",rock,x,.155+h,z,.154,.05,.15);
  }
  function arc(angle: number, radius=.289): Point {
    const offset = Math.cos(angle)*radius*Math.SQRT1_2;
    return [offset+.049, .418 + Math.sin(angle)*radius, offset-.049];
  }
  for (let i = -4; i < 20; i++) {
    if (i >= 6 && i < 10) continue;
    const a=i*Math.PI/20, b=a+Math.PI/20;
    m.beam(i%8 ? bone : gold,arc(a),arc(b),.058,.072);
    m.beam(gold,arc(a,.25),arc(b,.25),.017);
    m.part("gem",shadow,...arc(a,.327),.021,.043,.021);
  }
  m.part("octagon",rock,0,.197,0,.146,.083,.146);
  m.part("octagon",gold,0,.237,0,.19,.026,.19);
  m.part("gem","#59288d",-.043,.376,.047,.213,.309,.213);
  m.part("gem","#c476ff",-.055,.41,.063,.207,.253,.202);
  m.part("gem","#fff0ae",-.106,.424,.109,.065,.16,.069);
  for (const [x,z] of [[-.29,.1],[.055,.31],[-.26,-.12],[.186,-.235]]) {
    m.part("crown","#39734f",x,.048,z,.16,.112,.157);
    m.part("crown","#77ad4a",x-.057,.091,z-.025,.121,.123,.123);
    m.part("crown","#95c75b",x+.036,.112,z+.023,.084,.092,.094);
    for (const d of [-1,1]) m.part("gem",bone,x+.079*d,.028,z+.056,.051,.054,.071);
  }
  return m.finish();
}

export function lighthouseModel() {
  const m = new Miniature();
  const white = "#fff6d9", scarlet = "#e3472c", slate = "#263859", amber = "#ffb331";
  for (let i = 0; i < 9; i++) {
    const a = i*2*Math.PI/9;
    m.part("crown",i%2 ? "#536880" : "#8194a2",...compass(a,.21,.054),.275,.194,.235);
    m.part("crown","#4b5977",...compass(a+.27,.306,.023),.161,.139,.166);
    m.part("gem","#dffaff",...compass(a+.24,.379,.016),.203,.025,.027,0,a+.24);
  }
  function drum(ink:string, y:number, d:number,h:number) {
    m.part("drum",ink,0,y+h/2,0,d,h,d);
  }
  drum(slate,.107,.498,.09);
  drum(white,.18,.465,.033);
  for (let i = 0; i < 5; i++) {
    const d=.325-i*.021;
    drum(i%2 ? scarlet : white,.21+i*.09,d,.091);
    if(i%2) continue;
    for (const side of [-1,1]) {
      for(const angle of [0,Math.PI/2]) {
        const a=angle+(side<0 ? Math.PI : 0);
        m.part("bevel",slate,...compass(a,d*.483,.26+i*.09),.043,.066,.018,0,a);
        m.box(amber,...compass(a,d*.506,.26+i*.09),.023,.047,.01,0,a);
      }
    }
  }
  drum(slate,.648,.312,.047);
  drum(white,.69,.385,.031);
  drum(slate,.716,.388,.021);
  drum(amber,.735,.221,.144);
  for (let i = 0; i < 12; i++) {
    const a = i*Math.PI/6;
    m.part("octagon",slate,...compass(a,.111,.805),.015,.151,.015);
    m.box(white,...compass(a,.178,.758),.012,.057,.012);
    m.beam(slate,compass(a,.178,.789),compass(a+Math.PI/6,.178,.789),.011);
    m.beam(slate,compass(a,.172,.693),compass(a,.11,.615),.022);
  }
  drum(slate,.866,.311,.033);
  m.part("spire",scarlet,0,.962,0,.347,.139,.347);
  m.part("gem","#ffcb52",0,1.038,0,.059,.115,.064);
  // Access stairs and the keeper's cottage, facing the near edge.
  for(let j=0;j<5;j++) m.box("#ac8b62",-.174,.172-j*.028,.172+.035*j,.118,.035,.067);
  m.part("bevel",white,-.093,.221,.221,.166,.134,.124);
  m.part("hip",scarlet,-.093,.341,.221,.227,.107,.175);
  m.box(slate,-.126,.229,.286,.058,.096,.012);
  m.box(amber,-.06,.234,.286,.045,.041,.012);
  return m.finish();
}
