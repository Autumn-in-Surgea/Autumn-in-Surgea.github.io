import type { Miniature } from "./miniature";

type Point = [number, number, number];

export function persimmons(m: Miniature, x: number, z: number, a: number) {
  // Stagger the fruit against a fan of folded leaves and a dark woody stem.
  m.part("crown","#235638",x,.041,z,.184,.079,.158);
  m.beam("#78432b",[x,.006,z],[x+.018,.122,z],.022);
  for (let i=0;i<8;i++) {
    const b = a+i*Math.PI/4;
    const u = Math.sin(b), v = Math.cos(b);
    const far: Point = [x+.107*u,.061+.025*(i%3),z+.087*v];
    const spine: Point = [x+.058*u,.094,z+.053*v];
    const root: Point = [x,.044,z];
    for (const side of [-1,1]) {
      const corner: Point = [spine[0]+v*side*.038,.061,spine[2]-u*side*.032];
      m.face(side===1 ? "#459642" : "#79b839",side===1 ? [root,far,corner] : [root,corner,far]);
      m.face("#287f43",side===1 ? [spine,corner,far] : [spine,far,corner]);
      m.face("#449e39",side===1 ? [root,corner,spine] : [root,spine,corner]);
    }
  }
  for (const d of [-1,1]) {
    const u=x+d*.043, v=z+d*.017, y=d===1 ? .111 : .098;
    m.part("foliage",d===1 ? "#ff801d" : "#e93a1a",u,y,v,.116,.104,.118,0,a);
    m.part("crown","#ffce67",u-.033,y+.031,v+.029,.024,.019,.022);
    for(const dir of [-1,1])
      m.part("gem",dir<0 ? "#3c882e" : "#a6cb35",u+.016*dir,y+.05,v,.082,.023,.045,0,a+dir*.56,dir*.18);
    m.beam("#76472c",[u,y+.045,v],[u+.006*d,y+.071,v-.008],.011);
  }
}

export function sheaf(m: Miniature, x: number, z: number, index: number) {
  // Four bunches of grain fit around the same farm's central path.
  const yaw = [.39,-.64,-.3,.62][index], dx = Math.cos(yaw), dz = Math.sin(yaw);
  for (let k=-2;k<=2;k++) {
    const top=.244+.021*Math.cos(index*2)-.017*Math.abs(k);
    const back=(k%2)*.026;
    function point(y: number, offset=0, forward=0): Point {
      const bend = k*(.012+.032*y/top)+offset;
      return [x + dx*bend-dz*(back+forward), y, z + dz*bend+dx*(back+forward)];
    }
    m.beam("#b87924", point(.004), point(top),.013);
    for(const side of [-1,1]){
      m.part("gem","#d89521",...point(.073,.018*side,.012),.042,.126,.026,.22,-yaw,-side*.51);
      for (let j=0;j<4;j++) {
        const y = top-.082+.026*j+.004*side;
        const oat = point(y,side*(.017-.002*j),.005*side);
        m.part("gem",j===3 ? "#ffdf68" : side<0 ? "#ffbb1b" : "#ec9215",...oat,.038,.069,.041,0,-yaw,-side*.53-k*.115);
        if (j >= 2) {
          m.beam("#ffdc64",oat,point(y+.047,.033*side,.008*side),.005);
        }
      }
    }
    m.part("gem","#fff391",...point(top+.01),.025,.057,.024,0,-yaw,-k*.17);
  }
  // The gold binding covers the collar's top face, with .0005 clearance.
  m.part("octagon","#c97627",x,.07975,z,.13,.0285,.105,0,-yaw);
  m.part("octagon","#ffcb52",x,.09,z,.134,.009,.107,0,-yaw);
}

export function mineral(m: Miniature, x: number, z: number, s:number, palette: {bedrock:string; copper:string; glint:string}) {
  const p = (dx:number,y:number,dz:number):Point => [x+dx*s,y*s,z+dz*s];
  m.part("crown",palette.bedrock,...p(0,.04,0),.244*s,.084*s,.166*s);
  for (const side of [-1,1]) {
    m.part("crown","#685261",...p(side*.082,.029,.052),.096*s,.067*s,.079*s);
    m.part("crown","#86767a",...p(side*.063,.018,.083),.054*s,.042*s,.054*s);
    m.part("crown",palette.glint,...p(side*.073,.049,.071),.041*s,.059*s,.05*s);
    m.beam("#d1672a",p(side*.087,.043,.089),p(side*.029,.085,.027),.014*s);
  }
  for(const [dx,dz,h,w,angle] of [[-.056,-.026,.086,.069,.56],[.061,-.021,.088,.058,-.55],
    [.003,.003,.11,.071,-.12],[-.044,.046,.059,.05,.36],[.034,.054,.057,.047,-.33]]) {
    const top = p(dx-.5*h*Math.sin(angle),.059+h*.85,dz);
    m.part("crystal",palette.copper,...p(dx,.057+h*.42,dz),w*s,h*s,w*s,0,.61,angle);
    m.part("spire4",palette.glint,...top,.68*w*s,.032*s,.68*w*s,0,.43,angle);
    m.part("gem","#fff1a1",...p(dx-.015,.068+h*.56,dz+.019),.018*s,.043*s,.025*s,0,0,angle);
  }
}

export function stag(m: Miniature, x:number,z:number,s:number,yaw:number,adult:boolean) {
  const cos=Math.cos(yaw),sin=Math.sin(yaw);
  const p = (u:number,y:number,v:number):Point => [x+s*(u*cos+v*sin),s*y,z+s*(v*cos-u*sin)];
  const coat=adult?"#bb5324":"#e58935", light="#ffdfa1", hoof="#4e2a27";
  function part(shape:Parameters<Miniature["part"]>[0], paint:string, at:Point, w:number,h:number,d:number, tilt=0) {
    m.part(shape,paint,...at,w*s,h*s,d*s,0,yaw,tilt);
  }
  part("crown",coat,p(0,.108,0),.198,.112,.106);
  part("crown",light,p(0,.08,0),.151,.066,.094);
  part("crown",coat,p(.067,.106,0),.084,.098,.1);
  part("gem",light,p(.115,.14,0),.057,.034,.046,.66);
  for(const side of [-1,1]){
    for(const end of [-1,1]){
      const shoulder=p(end*.059,.115,side*.03), knee=p(end*.063,.052,side*.036);
      const foot=p(end*.063+side*end*.019,.013,side*.041);
      m.beam(coat,shoulder,knee,.027*s);
      m.beam("#9a4725",knee,foot,.016*s);
      part("bevel",hoof,foot,.024,.023,.022);
    }
    for (const [u,v] of [[.047,.14],[.019,.122],[-.009,.143],[.072,.121]])
      part("gem",light,p(u,v,.047*side),.026,.019,.02);
  }
  part("crown",coat,p(-.078,.152,0),.067,.116,.071,.29);
  part("crown",light,p(-.102,.153,0),.048,.087,.062,.3);
  part("crown",coat,p(-.108,.188,0),.114,.091,.096,.11);
  part("crown",light,p(-.149,.175,.002),.079,.061,.074);
  part("crown",hoof,p(-.189,.182,.002),.027,.026,.034);
  for(const side of [-1,1]) {
    part("foliage",hoof,p(-.125,.2,side*.04),.025,.031,.019);
    part("gem","#fffcef",p(-.129,.206,side*.049),.012,.011,.009);
    part("gem",coat,p(-.075,.223,side*.042),.057,.068,.046,-.74);
    part("gem",light,p(-.084,.224,side*.054),.031,.044,.039,-.74);
    if(adult){
      const base=p(-.097,.208,side*.026), fork=p(-.081,.251,side*.051);
      m.beam(hoof,base,fork,.015*s);
      m.beam(hoof,fork,p(-.049,.287,side*.078),.012*s);
      m.beam(hoof,fork,p(-.1,.283,side*.059),.012*s);
      m.beam(hoof,p(-.066,.264,side*.061),p(-.044,.271,side*.089),.01*s);
    }
  }
}
