import type { NationId } from "../../nations/types";
import { wheat, nugget } from "./goods";
import type { BuildingId } from "../../game/types";
import { Pen, pin, clay, ink, jade, paper, slate, straw, timber } from "./pen";
import { badge, block, face, facets, place, plane, ring, shadow, type Paint, type Point } from "./iso";
import { civic } from "./civic";

export function sails(p: Pen) {
  for(let i=0;i<4;i++) p.at(0,0,1,()=>{
    p.path("M-1 -6L-2 -33L11 -33L6 -7Z",paper,"#bc8346",1.1);
    p.path("M-2 -33L2 -33L1 -4L-1 0Z",timber);
    p.line("M1 -22L7 -22M1 -16L6 -16","#d3a564",1.2);
  },Math.PI*i*.5+.11);
  p.oval(0,0,5,5,timber);
  p.oval(0,0,3,3,straw);
}


export function facility(p: Pen, id: Exclude<BuildingId, "town">, color: string, tier: number, rotor: boolean, nation: NationId) {
  if(id==="bridge") {
    // Top-down span. BridgeSpan rotates and inclines this sheet to its two banks.
    p.path("M-17 -50H17V50H-17Z","#dfaa67",timber,2);
    for (let y=-45; y<50; y+=9) p.line(`M-16 ${y}h32`,"#bc854e",1.4);
    // The stringers and cross-braces stay clear of the two bank seams.
    if(tier>=2) for(const x of [-10,10])
      p.line(`M${x} -47V47`,paper,2.6);
    if(tier===3) for(const y of [-32,32])
      p.line(`M-16 ${y}h32`,slate,4);
    for(const x of [-17,17]) {
      p.line(`M${x} -46V46`,ink,6);
      p.line(`M${x-1} -46V46`,jade,3);
      for(const y of (tier===3?[-42,-21,0,21,42]:[-42,0,42])) {
        p.oval(x,y,5,5,timber);
        p.oval(x,y-1,4,4,straw);
      }
    }
    pin(p,color,-17,0);
    return;
  }
  switch(id) {
    case "farm": return farm(p,color,tier,rotor);
    case "lumberHut": return logs(p,color,tier);
    case "mine": return mine(p,color,tier);
    case "granary": return granary(p,color,tier);
    case "sawmill": return sawmill(p,color,tier);
    case "factory": return factory(p,color,tier);
    case "port": return dock(p,color,tier);
    default: return civic(p,id,color,tier,nation);
  }
}

const oak:Paint=["#f3be70","#c57b39",timber];
const iron:Paint=["#9db0bb",slate,"#294657"];
const gold:Paint=["#ffe47d","#e6a52c","#b56729"];
const stone:Paint=[paper,"#ffe4b3","#d3a06b"];

function farm(p:Pen,color:string,tier:number,rotor:boolean) {
  block(p,[0,0,0],61,61,4,["#bf8128","#a86729","#895425"]);
  for(let i=0;i<6;i++) {
    block(p,[0,-25+i*10,4],59,8,2,[i%2?"#ffd45b":"#ffbe34","#ffe189","#c28927"]);
  }
  place(p,...millOrigin,millScale,()=>mill(p,tier,rotor));
  badge(p,color,"left",[-30.5,7,5]);
  for(const z of [-20,-7,6,20]) {
    for(const x of [22,9,-4,-17]) {
      if(z<0 && x<10) continue;
      place(p,x,z,6,x===9?.55:.48,()=>wheat(p));
    }
  }
}

function granary(p:Pen,color:string,tier:number) {
  shadow(p,2,-2,52,53);
  p.at(0,0,1.72,()=>{
    if(tier===3) {
      // A single galvanized grain bin fits behind the barn.
      place(p,18,5,0,1,()=>{
        facets(p,["#f2e7c6","#d5ded3","#83a3a1"],[ring(7,0),ring(7,20)]);
        facets(p,iron,[ring(8,20),ring(0,27)]);
      });
    }
    block(p,[0,0,0],21,24,16,stone);
    face(p,paper,[-11,12,16],[11,12,16],[0,12,31]);
    face(p,"#cd4128",[-14,-15,15],[-14,15,15],[0,15,32],[0,-15,32]);
    face(p,"#ef7241",[14,-15,15],[14,15,15],[0,15,32],[0,-15,32]);
    face(p,"#8e3027",[-14,15,15],[0,15,32],[14,15,15],[11,15,15],[0,15,28],[-11,15,15]);
    plane(p,"left",[-10.5,0,0],()=>p.path("M-8 -5V-12H-3V-5ZM3 -5V-12H8V-5Z",timber));
    plane(p,"right",[0,12,0],()=>p.path("M-5 0V-13H5V0Z",timber));
    badge(p,color,"right",[0,12,20]);
    if(tier>=2) {
      block(p,[0,0,31],2,31,1.5,["#ff9462",clay,clay]);
      block(p,[0,-5,30],7,8,7,stone);
      block(p,[0,-5,37],10,11,5,["#ef7241","#cd4128","#8e3027"],1,11);
    }
  });
}

// Cut ends of the trunks lie on the same wall plane as a city's west facade.
function log(p:Pen,x:number,z:number,y:number,length:number,r:number,tier:number) {
  face(p,timber,[x,z-r,y],[x+length,z-r,y],[x+length,z+r,y],[x,z+r,y]);
  face(p,"#a15b32",[x,z+r,y],[x+length,z+r,y],[x+length,z+r,y-4],[x,z+r,y-4]);
  face(p,"#c27a42",[x,z-r,y],[x+length,z-r,y],[x+length,z,y+r],[x,z,y+r]);
  face(p,"#da9050",[x,z+r,y],[x+length,z+r,y],[x+length,z,y+r],[x,z,y+r]);
  plane(p,"left",[x,z,y],()=>{
    p.oval(0,0,r+1,r+1,timber);
    p.oval(0,0,r-.9,r-.9,"#ffd389");
    if(tier>1)p.oval(0,0,r*.44,r*.44,"#ce834a");
  });
}

function logs(p:Pen,color:string,tier:number) {
  shadow(p,2,-2,66,37);
  log(p,-24,-9,9,45,9,tier);
  log(p,-21,10,9,45,9,tier);
  log(p,-25,1,25,45,9,tier);
  if(tier>=2) {
    // One iron strap binds the three trunks.
    face(p,ink,[8,19,5],[12,19,5],[12,10,26],[8,10,26]);
    face(p,slate,[8,10,26],[12,10,26],[12,1,35],[8,1,35]);
    face(p,slate,[8,1,35],[12,1,35],[12,-8,25],[8,-8,25]);
  }
  if(tier===3) {
    for(const z of [4,16]) block(p,[-33,z,0],9,9,9,oak);
    block(p,[-33,10,9],9,9,8,oak);
  }
  // A broad axe buried in the top trunk.
  plane(p,"right",[-10,4,31],()=>{
    p.path("M-4 -9L36 -24L38 -18L-1 -2Z",timber);
    p.path("M-4 -10L36 -25L37 -22L-2 -6Z","#db813f");
    p.path("M-15 4L-12 -22L5 -22L5 -12L-3 -10L2 4Z",ink);
    p.path("M-18 4L-15 -22L0 -22L0 -12L-6 -10L-2 4Z","#9bafb5");
    p.path("M-18 4L-17 -2L-3 -2L-2 4Z",paper);
  });
  badge(p,color,"right",[4,18,9]);
}

function mine(p:Pen,color:string,tier:number) {
  shadow(p,2,0,56,39);
  if(tier===3) {
    for(const x of [-30,30]) block(p,[x,0,0],5,36,2,oak);
    for(const z of [-12,12]) block(p,[0,z,2],72,3,2,iron);
  }
  block(p,[0,0,7],39,20,21,iron,52,30);
  if(tier>1)for(const x of [-15,15])
    face(p,"#adc6ce",[x-2,10,8],[x+1,10,8],[x+1,15,26],[x-2,15,26]);
  for(const x of [-13,13]) {
    plane(p,"right",[x,13,7],()=>{
      p.oval(0,0,8,8,ink);
      p.oval(0,0,4,4,straw);
    });
  }
  block(p,[0,0,26],54,32,4,[slate,ink,ink]);
  block(p,[0,0,30],48,26,.6,[ink,ink,ink]);
  for(const [x,z,s] of [[10,-6,.85],[-11,-4,.82],[2,4,1.03],[16,6,.56],[-16,6,.57]])
    place(p,x,z,28,s,()=>nugget(p));
  badge(p,color,"right",[0,14,18]);
}

// Static and rotating sails share the same farm placement and wall plane.
const millOrigin:Point=[-9,-12,6];
export const millScale=.63;
const axle:Point=[-5,12,39];
export const hub:Point=[
  millOrigin[0]+millScale*axle[0],
  millOrigin[1]+millScale*axle[1],
  millOrigin[2]+millScale*axle[2],
];
function mill(p:Pen,tier:number,rotor:boolean) {
  shadow(p,-2,-6,51,42);
  block(p,[-5,-5,0],35,35,47,stone,22,22);
  plane(p,"left",[-20,-5,0],()=>p.path("M-6 0V-12Q0 -21 6 -12V0Z",timber));
  plane(p,"right",[-4,11,0],()=>p.path("M-4 -5V-13H4V-5Z",ink));
  if(tier>=2) {
    const span=tier===3?43:32;
    block(p,[-5,-5,18],span,span,3,[straw,timber,timber]);
    block(p,[-5,-5,21],29,29,26,stone,22,22);
  }
  if(tier===3) {
    for(const z of [-24,-5,14])block(p,[-25,z,20],2,2,6,oak);
    block(p,[-25,-5,26],2,41,2,oak);
  }
  block(p,[-5,-5,46],30,30,20,["#78afca","#4687b3","#24537e"],1,1);
  if(!rotor) plane(p,"right",axle,()=>sails(p));
}

function sawmill(p:Pen,color:string,tier:number) {
  shadow(p,4,-2,60,51);
  if(tier===3) log(p,-19,-25,8,49,7,tier);
  block(p,[0,0,0],53,45,11,[straw,jade,ink]);
  block(p,[0,0,11],54,46,4,oak);
  if(tier>=2) {
    block(p,[0,-19,15],53,4,5,iron);
    for(const x of [-20,20])block(p,[x,22,0],5,3,14,iron);
  }
  plane(p,"right",[0,-6,15],()=>{
    for(let i=0;i<11;i++)p.at(0,0,1,()=>p.path("M-4 -21L3 -29L5 -21Z",ink),i*.293-1.49);
    p.path("M-24 0A24 24 0 0 1 24 0Z","#b7cdd4",ink,2);
    p.path("M-21 -2Q-19 -21 0 -21L-7 -16Z",paper);
    p.path("M-7 0A7 7 0 0 1 7 0Z",slate);
  });
  log(p,-29,11,23,55,8,tier);
  badge(p,color,"left",[-27,-4,7]);
}

function factory(p:Pen,color:string,tier:number) {
  const brick:Paint=["#e68954","#c65b39","#9a3d2c"];
  const lintel:Paint=[paper,"#ffe0a4","#d79764"];
  const trim:Paint=["#a9cacf","#3c6274","#224359"];
  shadow(p,4,-3,69,54);
  block(p,[0,0,0],53,48,4,iron);
  // Tapered brick stack, pale courses at the cap and a dark flue.
  function stack(x:number,z:number,scale:number) {
    place(p,x,z,4,scale,()=>{
      facets(p,brick,[ring(10,0),ring(7,44)]);
      facets(p,lintel,[ring(7,44),ring(6.6,49)]);
      facets(p,brick,[ring(6.6,49),ring(6.2,55)]);
      facets(p,trim,[ring(7.7,55),ring(7.7,59)]);
      plane(p,"top",[0,0,59],()=>p.oval(0,0,5.7,5.7,"#273e4a"));
    });
  }
  if(tier>=2) stack(11,-15,.8);
  stack(-9,-16,1);
  block(p,[0,6,4],48,32,19,brick);
  // A clerestory above each bay. Ridges run along z, and the production
  // hall faces the other street, with a goods door at the end.
  for(let x=8;x>=-24;x-=16) {
    const high=32, low=23;
    face(p,brick[1],[x,22,low],[x,22,high],[x+16,22,low]);
    face(p,"#75bfcb",[x,-10,low],[x,22,low],[x,22,high],[x,-10,high]);
    for(const z of [-10,0,10,20]) block(p,[x, z,low],1.5,2,9,trim);
    face(p,"#496875",[x,-11,high],[x,23,high],[x+16,23,low],[x+16,-11,low]);
    plane(p,"right",[x,23,low],()=>{
      p.line("M0 -9L16 0","#eeb275",2);
      p.path("M4 6H13V15H4Z",ink);
      p.path("M5 7H12V11H5Z",tier===3?"#ffc164":"#a7d8d9");
    });
    block(p,[x,6,high],2,35,1.5,trim);
  }
  block(p,[-24,6,21],2,34,2,lintel);
  plane(p,"left",[-24,6,4],()=>{
    p.path("M-12 0V-14H1V0Z",ink);
    p.path("M-10 0V-12H-1V0Z",slate);
    p.line("M-11 -9H0M-11 -5H0",ink,1.6);
  });
  if(tier===3) {
    for(const z of [-8,8])block(p,[-34,z,0],2,2,16,trim);
    block(p,[-30,0,16],13,21,3,trim);
    block(p,[-36,0,16],1.5,21,2,gold);
  }
  badge(p,color,"left",[-24,15,13]);
}

function dock(p:Pen,color:string,tier:number) {
  block(p,[0,0,3],52,52,9,oak);
  for(let x=-20;x<=20;x+=10)
    block(p,[x,0,12],9,51,1,oak);
  for(const x of [-24,24]) for(const z of [-24,24]){
    block(p,[x,z,0],5,5,17,[paper,slate,ink]);
  }
  block(p,[9,0,13],15,14,5,iron);
  block(p,[9,0,18],13,12,34,gold,7,7);
  plane(p,"right",[9,0,50],()=>{
    p.line("M-34 0L-2 -14L12 0",ink,2);
    p.line("M-33 1V24",ink,2.5);
    p.line("M-17 0L-4 17","#b47437",5);
  });
  block(p,[-3,0,49],52,8,6,gold);
  if(tier>=2) {
    block(p,[9,0,55],6,6,5,iron);
    block(p,[19,0,46],10,12,9,iron);
  }
  block(p,[-23,0,18],14,15,13,[straw,clay,timber]);
  block(p,[-23,0,18],3,15.5,13.5,stone);
  if(tier===3) {
    block(p,[6,15,13],14,12,11,oak);
    block(p,[6,15,13],3,13,12,stone);
  }
  badge(p,color,"right",[7,5,48]);
}
