import type { NationId } from "../../nations/types";
import { wheat, nugget } from "./goods";
import type { BuildingId } from "../../game/types";
import { Pen, pin, clay, ink, jade, paper, slate, straw, timber } from "./pen";
import { badge, block, face, facets, place, plane, project, ring, shadow, type Paint, type Point } from "./iso";
import { mooringDeck, scaleOf } from "../buildingVisualTier";
import { civic } from "./civic";

export function sails(p: Pen) {
  for(let i=0;i<4;i++) p.at(0,0,1,()=>{
    p.path("M-1 -6L-2 -33L11 -33L6 -7Z",paper,"#99612e",1.6);
    p.path("M-2 -33L2 -33L1 -4L-1 0Z",timber);
    p.line("M1 -21L8 -21","#d3a564",1.7);
  },Math.PI*i*.5+.11);
  p.oval(0,0,5,5,timber);
  p.oval(0,0,3,3,straw);
}


export function facility(p: Pen, id: Exclude<BuildingId, "town">, color: string, tier: number, rotor: boolean, nation: NationId, portSide = -1, openField = false) {
  if(id==="bridge") {
    // Top-down span. BridgeSpan rotates and inclines this sheet to its two banks.
    p.path("M-17 -49H17V49H-17Z","#dfaa67",timber,2);
    for (let y=-45; y<50; y+=9) p.line(`M-16 ${y}h32`,"#bc854e",1.4);
    // The stringers and cross-braces stay clear of the two bank seams.
    if(tier>=2) for(const x of [-10,10])
      p.line(`M${x} -47V47`,paper,2.6);
    if(tier===3) for(const y of [-32,32]) {
      p.line(`M-16 ${y}h32`,slate,4);
      for(const x of [-17,17]) p.oval(x,y,7,6,paper);
    }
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
    case "farm": return farm(p,color,tier,rotor,openField);
    case "lumberHut": return camp(p,color,tier);
    case "mine": return mine(p,color,tier);
    case "granary": return granary(p,color,tier);
    case "factory": return factory(p,color,tier);
    case "port": return dock(p,color,tier,portSide);
    default: return civic(p,id,color,tier,nation);
  }
}

const oak:Paint=["#f3be70","#c57b39",timber];
const iron:Paint=["#9db0bb",slate,"#294657"];
const gold:Paint=["#ffe47d","#e6a52c","#b56729"];
const stone:Paint=[paper,"#ffe4b3","#d3a06b"];

function farm(p:Pen,color:string,tier:number,rotor:boolean,openField:boolean) {
  // Joined plots share one continuous planted surface below the mill.
  if (!openField) {
    block(p,[0,0,0],61,61,4,["#bf8128","#a86729","#895425"]);
    for(let i=0;i<4;i++) {
      block(p,[0,-22.5+i*15,4],59,13,2,[i%2?"#ffd45b":"#ffbe34","#ffe189","#c28927"]);
    }
  }
  place(p,...millOrigin,millScale,()=>mill(p,tier,rotor));
  badge(p,color,"left",openField ? [-22.5,-15,27] : [-30.5,7,5]);
  // Leave a gap around the hub. Two clusters of ears read as a field without
  // turning each furrow into a row of equally spaced marks.
  for(const [x,z,scale] of [[21,-21,.56],[21,-7,.48],[8,-1,.6],[22,7,.62],
    [-20,18,.42],[-6,19,.59],[8,19,.5],[22,21,.46]]) {
    if (tier===3 && x>6 && z>15) continue;
    place(p,x,z,6,scale,()=>wheat(p));
  }
  if (tier===3) {
    block(p,[15,20,6],22,13,13,["#ffdc60","#f2ae27","#c9791c"]);
    for (const x of [10,20]) block(p,[x,20,6],2.6,14,14,["#fff4bf",paper,"#e8c186"]);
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

function stroke(p:Pen, color:string, width:number, ...points:Point[]) {
  p.line("M"+points.map(point=>project(...point).join(" ")).join("L"),color,width);
}

// Round logs run along the grain of the tile. Highlight only the fresh cut.
function trunk(p:Pen, [x,z,h]:Point, length:number, r:number, tied=false) {
  const end = x+length;
  function jacket(a:number, b:number, colors:Paint) {
    const section = (u:number, i:number):Point => {
      const t = (i-1)*Math.PI/4;
      return [u,z+r*Math.sin(t),h+r*Math.cos(t)];
    };
    for (const [i,tone] of [0,0,1,2].entries()) {
      face(p,colors[tone],section(a,i),section(b,i),section(b,i+1),section(a,i+1));
    }
  }
  jacket(x,end,["#eb9740","#b65a29","#754028"]);
  stroke(p,"#fbc16a",1.2,[x+2,z,h+r],[end-2,z,h+r]);
  if(tied) jacket(end-10,end-6,iron);
  plane(p,"left",[x,z,h],()=>{
    p.oval(0,0,r+1,r+1,"#773a21");
    p.oval(0,0,r-.9,r-.9,"#ffdd91");
    p.oval(.4,.4,r*.46,r*.46,"#e09549");
    p.oval(.6,.6,r*.28,r*.28,"#ffc46d");
  });
}

function camp(p:Pen, color:string, tier:number) {
  shadow(p,0,0,70,51);
  face(p,"#9c4525",[-25,-26,1],[13,-26,1],[13,9,1],[-25,9,1]);
  face(p,"#ffcd6f",[-25,-26,1],[-25,10,1],[-25,-8,38]);
  face(p,"#713722",[-25,-21,1],[-25,5,1],[-25,-8,33]);
  face(p,"#d46328",[-27,-27,0],[14,-27,0],[14,-8,38],[-27,-8,38]);
  face(p,"#f69532",[-27,-8,38],[14,-8,38],[14,12,1],[-27,12,1]);
  stroke(p,"#ffdb87",3,[-27,-27,1],[-27,-8,38],[14,-8,38]);
  stroke(p,"#fff0b0",3.6,[-27,-8,38],[-27,12,1]);
  face(p,"#ffe2a2",[-27,-20,2],[-27,-8,34],[-27,-15,6]);
  stroke(p,"#823f24",2.9,[-26,-8,0],[-26,-8,43]);
  if(tier>=2) stroke(p,"#ffdf92",3,[8,-8,38],[8,12,1]);
  if(tier===3) {
    block(p,[11,-14,23],6,6,24,iron);
    block(p,[11,-14,47],9,9,4,iron);
  }
  trunk(p,[-12,15,8],36,8);
  trunk(p,[-9,27,6],33,6);
  if(tier>=2) trunk(p,[-15,22,19],35,7,true);
  badge(p,color,"right",[-3,2,22]);
}

function mine(p:Pen,color:string,tier:number) {
  shadow(p,2,0,56,39);
  if(tier===3) {
    for(const x of [-30,30]) block(p,[x,0,0],7,39,3,oak);
    for(const z of [-12,12]) block(p,[0,z,3],74,4,3,iron);
  }
  block(p,[0,0,7],39,20,21,iron,52,30);
  if(tier>=2) {
    // A bright reinforcing band and two corner irons on the tipper box.
    for(const x of [-16,16])
      face(p,"#ffe0a1",[x-2,10,8],[x+2,10,8],[x+2,15,26],[x-2,15,26]);
    block(p,[0,0,22],53,31,5,["#ffe7a7","#edac51","#bf742d"]);
  }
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
export const millScale=.68;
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
    const span=tier===3?45:39;
    block(p,[-5,-5,16],span,span,5,["#ffc459","#9a4d26","#834027"]);
    block(p,[-5,-5,21],29,29,26,stone,22,22);
  }
  if(tier===3) {
    for(const z of [-24,-5,14])block(p,[-25,z,20],2,2,6,oak);
    block(p,[-25,-5,26],3,43,3,oak);
  }
  block(p,[-5,-5,46],30,30,20,["#78afca","#4687b3","#24537e"],1,1);
  if(!rotor) plane(p,"right",axle,()=>sails(p));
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

// Two slim runs of piles embrace the water. The harbour office stands at
// their junction. Draw both orientations in world space to keep the sun fixed.
function dock(p:Pen, color:string, tier:number, side:number) {
  const quay:Paint=["#f5c780","#ac6940","#7d4733"];
  const fender:Paint=["#fff2c4","#425568","#233d50"];
  const navy:Paint=["#4e9eba","#245881","#153e61"];
  const walls:Paint=[paper,"#ffe6ad","#dbaa72"];
  const c=side*38, deck=100*mooringDeck/scaleOf(tier);
  const course=-side;
  // The two piers follow the edges of the tile.
  for(const alongX of [true,false]) {
    const at = (u:number,v:number,h=0):Point => alongX ? [u,v,h] : [v,u,h];
    const start = c+course*7, end = -side*23;
    const length = Math.abs(end-start);
    const center = (start+end)/2;
    const rect=(u:number,v:number,h:number,w:number,d:number,rise:number,paint:Paint) =>
      block(p,at(u,v,h),alongX?w:d,alongX?d:w,rise,paint);
    stroke(p,"#22788790",5,at(start,c,0),at(end,c,0));
    stroke(p,"#d1fff3",1.8,at(start,c+course*10),at(c+course*25,c+course*10));
    stroke(p,"#d1fff3",1.8,at(c+course*44,c+course*10),at(end,c+course*10));
    for(const offset of [18,55]) {
      const u=c+course*offset;
      rect(u,c,0,5,13,deck-2,fender);
    }
    rect(center,c,deck-5,length,14,5,quay);
    for(let i=1;i<6;i++) {
      const u=start+course*length*i/6;
      stroke(p,"#ad6d3d",1.05,at(u,c-6.8,deck),at(u,c+6.8,deck));
    }
    // Iron mooring posts, painted caps and a narrow rubbing rail.
    const front=alongX ? c+6 : c-6;
    stroke(p,"#ffe7b4",1.4,at(start,front,deck),at(end,front,deck));
    for(const offset of [20,56]) {
      const u=c+course*offset;
      rect(u,front,0,5,5,deck+4,fender);
      rect(u,front,deck+4,6,6,2,[paper,paper,"#e8cf9a"]);
    }
    if(tier>=2) {
      rect(end-course*4,c,deck,7,6,5,iron);
      rect(end-course*4,c,deck+5,10,6,2,fender);
    }
  }

  // Keep the eaves inside the 120-wide sheet without moving the gangway.
  const office=side*35.5;
  place(p,office,office,deck,1,()=>{
    block(p,[0,0,-deck],23,23,deck,quay);
    block(p,[0,0,0],18,18,16,walls);
    block(p,[0,0,1],19,19,3,navy);
    for(const wall of ["left","right"] as const) {
      plane(p,wall,wall==="left"?[-9,0,5]:[0,9,5],()=>{
        p.path("M-8 0H8V-9H-8Z","#15384b");
        p.path("M-6 -7H-2V-2H-6ZM1 -7H6V-2H1Z","#9adae2");
      });
    }
    if(tier>=2) block(p,[0,0,14],27,27,3,[paper,"#ffcf80","#d28a39"]);
    block(p,[0,0,16],26,26,10,navy,7,7);
    block(p,[0,0,26],6,6,2,iron);
    // The signal pennant always flies inwards, leaving space at the edge of the plate.
    if(tier===3) {
      // A single amber leading light tops the harbour office.
      block(p,[0,0,28],11,11,10,["#fff8d0","#fff2a0","#fab23b"]);
      block(p,[0,0,38],15,15,5,["#f68453","#cf4525","#9c301e"],6,6);
    }
    const pole = tier===3?60:46;
    stroke(p,ink,2.2,[0,0,tier===3?43:27],[0,0,pole]);
    const [x,y]=project(0,0,pole);
    p.at(x,y,1,()=>{
      p.path("M0 1L20 5L0 11Z",color,paper,1.5);
      p.oval(0,-.8,1.9,1.9,"#edab42");
    },0,side===1);
    plane(p,side===-1?"right":"left",side===-1?[0,12,5]:[-12,0,5],()=>{
      p.oval(0,0,7,7,paper);
      p.oval(0,0,3.5,3.5,"#754634");
      p.line("M-5 -1V1M5 -1V1M-1 -5H1M-1 5H1","#e94025",3.6);
    });
  });
}
