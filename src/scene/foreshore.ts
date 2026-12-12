import { Miniature } from "./miniature";

type Point = [number, number, number];
// A band of sand, shingle or basalt follows the foot of each revealed bank.
// Its outer extent stays inside the water tile, away from working berths.
export function foreshore(m: Miniature, x:number, h:number, z:number, dx:number, dz:number, seed:number, rock:boolean) {
  function at(t:number,inset:number,y:number):Point {
    return [x+( .5-inset)*dx+dz*t,h+y,z+(.5-inset)*dz-dx*t];
  }
  const wave = (i:number)=>.5+.5*Math.sin(2.46*i+seed*31.29);
  const sand = rock ? "#78899a" : "#ffd897";
  const shadow = rock ? "#4e6879" : "#d19958";
  const length = .88;
  function cut(i:number) {
    const t = length*(i/8-.5);
    const w = (.042+wave(i)*.075)*(1-3.5*t*t);
    return [at(t,-.004,.043),at(t,w*.78,.024),at(t,w,.002)];
  }
  let prev=cut(0);
  for(let i=1;i<=8;i++){
    const next=cut(i);
    m.face(sand,[prev[0],next[0],next[1],prev[1]]);
    m.face(shadow,[prev[1],next[1],next[2],prev[2]]);
    prev=next;
  }
  for(let k=0;k<(rock ? 7 : 4);k++){
    const t=(wave(k*1.31)-.5)*.69, size=.036+wave(k+2)*(rock ? .093 : .043);
    const pigment=rock ? (k%2 ? "#92a3a8" : "#657380") : (k%2 ? "#ba8355" : "#ffe6aa");
    m.part("crown",pigment,...at(t,.043,.034),size,(rock ? .94 : .58)*size,size*.98);
    m.part("gem",sand,...at(t-.048,.072,.026),size*.51,size*.42,size*.49);
  }
  if(!rock && wave(1)>.43) {
    const t = wave(3)*.48-.24;
    for(const d of [-1,0,1]) {
      m.part("gem",d===0 ? "#448c55" : "#92b440",...at(t+d*.029,.039,.083),
        .031,.113+.043*wave(d),.038,0,dz*Math.PI/2,-d*.48);
    }
  }
}
