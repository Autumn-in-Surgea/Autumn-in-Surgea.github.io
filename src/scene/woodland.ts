import type { Miniature } from "./miniature";

type Point = [number, number, number];
type Species = "fir" | "cedar" | "palm" | "maple";

// A local frame for a tree. In particular, cutting a tree never changes the
// other trees' roots, the direction of their branches or the forest floor.
export function woodlandTree(
  m: Miniature, x: number, z: number, s: number, bearing: number, species: Species,
  c: readonly string[], autumn: boolean, snow: boolean,
) {
  const p = (u: number, h: number, v: number): Point => [x+s*u, s*h, z+s*v];
  const ray = (angle: number, r: number, h: number): Point => p(Math.sin(angle)*r,h,Math.cos(angle)*r);
  const branch = (from: Point, to: Point, d: number, paint = "#703f2c") => m.beam(paint,from,to,d*s);
  const leaf = (ink: string, center: Point, w: number, h: number, d: number, turn = 0, tilt = 0) =>
    m.part("crown",ink,...center,w*s,h*s,d*s,tilt,turn);
  const needle = (ink: string, center: Point, w: number, h: number, d: number, turn: number, tilt: number) =>
    m.part("gem",ink,...center,w*s,h*s,d*s,tilt,turn);
  const base = species === "cedar" ? -.038 : .014 * Math.cos(bearing);
  const fork = p(base,.175,.01);
  branch(p(0,0,0),fork,.052);
  for (let i = 0; i < 3; i++) {
    const a = bearing + i*2.094;
    branch(ray(a,.071,.009),p(0,.064,0),.022);
    // Low ferns, moss and stones sit below the playable silhouettes.
    const radius = .108 + .035 * Math.cos(a*2);
    const center = ray(a,radius,.026);
    leaf(i === 2 ? (snow ? "#b5d8d5" : "#93a076") : c[i],center,.087,.052,.073,a);
    if (i !== 2) for (const side of [-1,1])
      needle(c[2],ray(a+.18*side,radius+.025,.05),.032,.025,.099,a+side*.37,-.64);
  }

  if (species === "fir") {
    // Drooping branch tips and alternating ridges cast a scalloped shadow.
    const tiers = [[.113,.178,.307],[.21,.157,.409],[.31,.129,.48],[.389,.091,.557]];
    tiers.forEach(([h,r,top],i) => {
      const a = bearing + i*.68, count = 12;
      const ring = (step: number, dr: number, rise: number) => Array.from({length:count},(_,k) => {
        const tip = k%2 === 0;
        return ray(a+k*Math.PI/6, r*dr*(tip ? 1 : .67), h+rise+(tip ? -.02 : .013)*step);
      });
      const edge = ring(1,1,0), cap = ring(.57,.78,.056);
      const under = p(0,h-.017,0), apex = p(0,top,0);
      for (let k=0;k<count;k++) {
        const j=(k+1)%count;
        m.face(c[0],[under,edge[j],edge[k]]);
        const band = snow ? (i === 0 ? c[1] : c[3]) : c[i < 2 ? 1 : 2];
        m.face(snow && k%2 ? c[2] : band,[edge[k],edge[j],cap[j],cap[k]]);
        const ink = snow ? c[i===0 ? 3 : 4] : c[i===0 ? 1 : 2];
        m.face(ink,[cap[k],cap[j],apex]);
      }
    });
    return;
  }

  if (species === "palm") {
    const crown = p(.022,.392,0);
    branch(fork,crown,.037,"#a3652d");
    for (let j=1;j<6;j++) {
      const y = j*.056;
      m.part("octagon","#d09549",...p(.022*y/.39,y,0),.056*s,.013*s,.056*s);
    }
    // Each frond is a curved spine plus paired leaflets. Deliberate gaps at
    // the ends read against the shallow sea even on the phone camera.
    for (let i=0;i<9;i++) {
      const a = bearing + i * 2.4, high = i%3 === 0;
      const L = high ? .126 : .183;
      const at = (t: number, lateral = 0, fall = 0): Point => {
        const r = L*t;
        return p(.022*(1-t) + r*Math.sin(a) + lateral*Math.cos(a),
          .391 + .206*t - (high ? .15 : .268)*t*t - fall,
          r*Math.cos(a)-lateral*Math.sin(a));
      };
      const ink = c[high ? 2 : 1];
      for(let j=0;j<4;j++){
        const t = j/4;
        branch(at(t),at(t+.25),.012,ink);
        for(const side of [-1,1]){
          const w = side*(.049-.026*t);
          const center = at(t), tip = at(t+.29,w,.028), end = at(t+.245);
          m.face(side>0 ? ink : c[2],side>0 ? [center,end,tip] : [center,tip,end]);
          m.face(c[0],side>0 ? [tip,end,center] : [tip,center,end]);
        }
      }
    }
    for(let i=0;i<3;i++) leaf("#d7852a",ray(i*2.09,.033,.357),.052,.072,.052);
    leaf(c[2],crown,.086,.123,.086);
    return;
  }

  if (species === "cedar") {
    // Gently crooked, layered maritime pine. Fine crownlets give the pads
    // lobed outer edges and keep a clear strip of open air between layers.
    let prev = fork;
    for (let i=0;i<3;i++) {
      const h=.19+i*.125, a=bearing+i*2.63;
      const root=p((i===1 ? -.052 : .014),h,0);
      branch(prev,root,.031-i*.004);
      prev=root;
      const r=.105-i*.023, top=h+.04;
      const ink=c[autumn ? i+2 : i];
      const light=c[Math.min(4,autumn ? 3+i : i+1)];
      leaf(ink,root,.272-.043*i,.121,.22,a);
      for (let k=0;k<3;k++) {
        const angle = a+k*2.094;
        const joint=ray(angle,r,h+.014);
        branch(p(0,h-.069,0),joint,.021);
        leaf(ink,joint,.18-.024*i,.12,.165-.019*i,angle,.1);
        leaf(light,ray(angle,r-.015,top+.018),.136-.019*i,.074,.113,angle);
      }
    }
    return;
  }

  // Deciduous crown with a staggered sunlit fringe. Gold ginkgoes, rowan
  // and vermilion maples reuse the same skeleton with regional pigments.
  const mid = c[autumn ? 3 : 1], light = c[autumn ? 4 : 2];
  const shade = autumn ? "#b95621" : c[0];
  branch(fork,p(.018,.405,-.03),.043);
  leaf(shade,p(0,.242,0),.314,.225,.291,bearing);
  for (let k=0;k<5;k++) {
    const a = bearing+k*2.4;
    const h = .236+.036*k;
    const center = ray(a,.107-.005*k,h);
    branch(p(0,h-.122,0),center,.026);
    leaf(mid,center,.18,.183,.177,a,.19);
    leaf(k%2 ? light : mid,ray(a+.32,.128-.006*k,h+.051),.13,.126,.101,a);
    needle(light,ray(a+.04,.142-.008*k,h+.084),.086,.06,.074,a,.48);
  }
  leaf(mid,p(0,.39,0),.278,.198,.269,bearing);
  leaf(light,p(.023,.474,-.018),.209,.147,.191,bearing);
  leaf(light,p(-.082,.446,.024),.118,.118,.124,bearing+.3);
}
