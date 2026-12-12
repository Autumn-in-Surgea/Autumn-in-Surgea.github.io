import { Miniature } from "./miniature";
type Point = [number,number,number];

function koi(m: Miniature, x:number, z:number, s:number, angle:number, simple:boolean) {
  const sin=Math.sin(angle),cos=Math.cos(angle);
  const point=(u:number,y:number,v:number):Point=>[x+s*(u*cos+v*sin),y*s,z+s*(v*cos-u*sin)];
  function part(shape:Parameters<Miniature["part"]>[0], ink:string, u:number,y:number,v:number,
    w:number,h:number,d:number,turn=0,tilt=0) {
    m.part(shape,ink,...point(u,y,v),w*s,h*s,d*s,0,angle+turn,tilt);
  }
  const silk="#edfaff", dorsal="#166397", orange="#ff7841";
  part("crown",silk,0,.064,0,.257,.113,.134);
  part("crown",dorsal,.008,.093,0,.223,.073,.12);
  part("gem",orange,-.006,.12,0,.097,.044,.035);
  for(const side of [-1,1]){
    part("gem",orange,.156,.057,side*.026,.141,.079,.065,-side*.52);
    part("gem","#183255",-.081,.086,side*.048,.037,.037,.021);
    if (simple) continue;
    part("gem","#fffbee",-.087,.091,side*.057,.012,.012,.011);
    part("crown","#f4bc5d",-.048,.073,side*.057,.014,.059,.019);
    part("gem",orange,.014,.047,side*.073,.099,.036,.057,-side*.49);
    part("gem",silk,.022,.052,side*.082,.052,.02,.027,-side*.49);
    for (const d of [0,1,2]) part("gem","#ffd46d",.167,.086,side*(.023+d*.012),.065,.015,.014,-side*(.37+d*.146));
    for (const d of [0,1,2]) part("gem","#66c1d6",-.024+d*.034,.099,side*.051,.016,.043,.022,0,.33);
    // A tapered, broken wake alongside the fish.
    for(let i=0;i<6;i++){
      const a = -.67+i*.378;
      part("gem",silk,.15*Math.sin(a),.009,.107*side*Math.cos(a),.082,.006,.017,side*a*.72);
    }
  }
  if(!simple) {
    part("crown","#247baa",.096,.07,0,.115,.069,.079);
    part("gem","#ffb249",-.126,.064,0,.019,.023,.059);
    for(const d of [0,1]) part("gem","#d4faff",-.159-d*.024,.021+d*.017,d*.043,.024,.03,.024);
  }
}
export function fishShoal(simple=false) {
  const m = new Miniature();
  koi(m,-.105,-.117,.87,.18,simple);
  koi(m,.11,.124,1,-.16,simple);
  koi(m,-.17,.168,.58,.32,simple);
  return m.finish();
}

export function seaStar(simple=false) {
  const m = new Miniature();
  for (const [x,z,s] of [[-.12,-.07,1],[.15,.149,.68]]) {
    for (let i = 0; i < 5; i++) {
      const angle = i*Math.PI*.4+.28*s, dx = Math.sin(angle)*s, dz = Math.cos(angle)*s;
      m.part("gem","#ff6042",x+.094*dx,.03,z+.094*dz,.119*s,.059*s,.242*s,.14,angle);
      m.part("gem","#ffbd53",x+.091*dx,.056,z+.091*dz,.05*s,.031*s,.126*s,.12,angle);
      if (!simple) {
        m.part("gem","#ce382e",x+.091*dx,.016,z+.091*dz,.133*s,.027*s,.257*s,.06,angle);
        for (let j=0;j<4;j++) {
          const d = .064+.03*j;
          m.part("gem","#fff8c7",x+d*dx,.076-.006*j,z+d*dz,.022*s,.017*s,.022*s);
        }
        m.part("gem","#ff8f27",x+.172*dx,.041,z+.172*dz,.044*s,.024*s,.092*s,-.19,angle);
      }
    }
    m.part("crown","#ff8448",x,.041,z,.211*s,.087,.211*s);
    if (!simple) m.part("crystal","#ffd04d",x,.077,z,.081*s,.021,.081*s);
  }
  if (!simple) {
    for (const [x,z,s] of [[.144,-.139,.047],[.093,-.172,.027],[-.118,.187,.031],[-.156,.151,.022]]) {
      m.part("crown","#b3eced",x,.01,z,s,s*.58,s);
      m.part("gem","#ffffff",x-.007,.023,z,.012,.007,.013);
    }
  }
  return m.finish();
}
