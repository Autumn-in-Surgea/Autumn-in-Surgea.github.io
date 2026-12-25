import { block, face, facets, place, plane, project, ring, type Paint } from "./iso";
import type { MonumentId } from "../../game/types";
import type { NationId } from "../../nations/types";
import { Pen, paper, straw, ink, clay, jade } from "./pen";

// Each column has its own masonry and roof vocabulary. The task is read
// from the large central object, even on a custom faction's recoloured set.
const masonry = {
  imperia:  ["#432d73", "#d65332", "#ffdc99"],
  determia: ["#29425b", "#6595b0", "#c7e0e7"],
  nosta:    ["#613344", "#b14d2b", "#ffe7ad"],
  ida:      ["#803555", "#ed8b4a", "#ffdeac"],
  rina:     ["#164962", "#237d87", "#9ce8d7"],
} satisfies Record<NationId, string[]>;

function pair(p: Pen, draw: () => void) {
  for (const mirror of [false, true]) p.at(0, 0, 1, draw, 0, mirror);
}

// Dove, folded steel wings, a long-necked swan, an ibis and a fork-tailed tern.
function peace(p: Pen, n: NationId, roof: string) {
  const [dark,wall,lit] = masonry[n];
  p.path("M-15 -10L-6 -21H6L15 -10L0 -7Z",dark);
  p.path("M-15 -12L-6 -23H6L15 -12L0 -9Z",roof);
  p.path("M-5 -16L0 -29L5 -16Z",straw);
  switch(n) {
    case "imperia":
      p.path("M-9 -17L-3 -28L-20 -34L-30 -58L-13 -51L-3 -42L6 -62V-41L12 -45L20 -43L26 -38L15 -34L7 -23Z","#93b4c0");
      p.path("M-9 -18L-3 -28L-17 -37L-29 -56L-8 -44L0 -33L12 -44L19 -42L22 -38L14 -37L8 -26Z",paper);
      p.oval(16,-41,1.4,1.4,ink);
      p.line("M21 -37L18 -29L27 -22",jade,1.8);
      p.path("M18 -29L26 -36H30L25 -29ZM22 -24L12 -32L14 -25Z",jade);
      break;
    case "determia":
      pair(p,()=>{
        p.path("M0 -28L-7 -42L-34 -56L-26 -31L-4 -23Z",wall);
        p.path("M-5 -30L-31 -45L-34 -56L-7 -42Z",paper,wall,1.25);
        p.path("M-7 -27L-27 -35L-30 -41L-7 -32Z",lit);
      });
      p.path("M-6 -41L1 -51L10 -47L5 -43L3 -25L-6 -19L-2 -30Z",paper,dark,1.2);
      p.path("M-4 -34L1 -40L5 -34L1 -27Z",straw);
      break;
    case "nosta":
      p.path("M-30 -33Q-21 -15 -2 -20Q21 -16 20 -32Q10 -46 20 -50L26 -49L21 -56Q1 -60 9 -34L4 -30L-15 -36Z",paper,"#ab662e",1.7);
      p.path("M7 -26Q-16 -20 -24 -56L-4 -45L-9 -54Q6 -48 7 -26Z",lit,"#ba7030",1.3);
      p.path("M2 -28L-17 -45L-10 -31Z","#ce9652");
      p.oval(20,-53,1.6,1.6,dark);
      p.path("M24 -53L31 -47L24 -49Z",wall);
      break;
    case "ida":
      p.path("M-30 -15L-3 -34L0 -55L7 -46L6 -34L16 -47L24 -46L31 -38L21 -42L10 -27L-3 -22Z",lit,"#bf5942",1.6);
      p.path("M-1 -26L-15 -27L-30 -63L-16 -55L-8 -39L-12 -54L-2 -45Z",paper,"#bf5942",1.5);
      p.path("M-30 -63L-16 -55L-10 -44L-24 -49Z",roof);
      p.oval(20,-44,1.5,1.5,dark);
      p.path("M24 -46Q37 -42 30 -32L30 -38Z",dark);
      break;
    case "rina":
      p.path("M-34 -49L-11 -47L2 -38L25 -63L31 -43L24 -50L11 -33L27 -35L33 -31L11 -29L-5 -16L-2 -26L-20 -21L-6 -33Z",wall);
      p.path("M-34 -49L-10 -50L4 -40L25 -63L27 -54L9 -33L26 -35L29 -32L9 -29L-14 -23L-4 -33L-14 -43Z",paper,wall,1.1);
      p.path("M14 -33L21 -37L28 -35L22 -32Z",dark);
  }
}

function eye(p: Pen, n: NationId, roof: string) {
  const [dark,wall,lit] = masonry[n];
  p.path("M-17 -10L0 -32L17 -10L0 -7Z",dark);
  p.at(0,-36,1,()=>{
    switch(n) {
      case "imperia":
        for(let i=0;i<12;i++) p.at(0,0,1,()=>p.path("M-3 -19L0 -30L3 -19Z",straw), i*Math.PI/6);
        p.oval(0,0,21,21,wall);
        p.oval(0,0,18,18,straw);
        break;
      case "determia":
        p.path("M-30 -5L0 -28L30 -5V6L0 25L-30 6Z",dark);
        p.path("M-26 -6L0 -25L26 -6L0 14Z",wall);
        p.path("M-26 -6L0 -25V14Z",lit);
        p.line("M-22 11L0 22L22 11",roof,4);
        break;
      case "nosta":
        pair(p,()=>{
          p.path("M-8 8L-20 -2L-33 -6L-23 -7L-31 -21L-17 -12L-15 -27L-5 -11Z",wall);
          p.path("M-10 6L-25 -16L-14 -7L-12 -18L0 -5Z",roof);
        });
        p.path("M-13 -12L0 -28L13 -12L0 18Z",dark);
        break;
      case "ida":
        for(let i=0;i<8;i++) p.at(0,0,1,()=>p.path("M-9 -6Q-16 -21 0 -29Q16 -21 9 -6Z",i%2?roof:wall),i*Math.PI/4);
        p.oval(0,0,18,18,straw);
        break;
      case "rina":
        p.oval(0,0,26,26,dark);
        p.oval(0,0,22,22,lit);
        p.oval(0,0,18,18,wall);
        for(let i=0;i<4;i++) p.at(0,0,1,()=>p.path("M-5 -18L0 -32L5 -18Z",straw,dark),i*Math.PI/2);
    }
    p.path("M-24 0Q0 -25 24 0Q0 25 -24 0Z",paper,dark,2.5);
    p.oval(0,0,11,11,roof);
    p.oval(0,0,6,6,ink);
    p.oval(-3,-4,3,3,paper);
  });
}

function bazaar(p:Pen,n:NationId,roof:string,tier:number) {
  const [dark,wall,lit] = masonry[n];
  block(p,[0,0,8],21,18,10,[lit,roof,dark],12,10);
  block(p,[0,0,18],8,8,32,[lit,wall,dark]);
  block(p,[0,0,47],57,6,5,[straw,roof,dark]);
  plane(p,"right",[0,2,2],()=>{
    switch (n) {
      case "imperia":
        p.path("M-33 -52L-22 -48L0 -57L22 -48L33 -52L24 -42L0 -49L-24 -42Z",wall);
        p.path("M-7 -52L0 -63L7 -52L0 -44Z",roof,straw,2);
        break;
      case "determia":
        p.path("M-30 -52H-9V-61H9V-52H30V-43H-30Z",wall);
        p.path("M-30 -52H-9V-61H9V-56H-4V-48H-30Z",lit);
        p.line("M-24 -42L-6 -27M24 -42L6 -27",dark,3);
        p.oval(0,-51,5,5,straw);
        break;
      case "nosta":
        p.line("M-28 -42L0 -59L28 -42M-24 -44H24",wall,5);
        p.path("M-8 -49L0 -63L8 -49L0 -37Z",roof,dark,2);
        break;
      case "ida":
        p.path("M-32 -40Q-22 -67 0 -51Q22 -67 32 -40L23 -45Q12 -54 0 -41Q-12 -54 -23 -45Z",roof);
        p.oval(0,-55,8,8,straw);
        p.oval(3,-58,6,6,wall);
        break;
      case "rina":
        p.path("M-33 -55L0 -47L33 -55L25 -43H-25Z",wall);
        p.path("M-11 -50L0 -65L11 -50L0 -37Z",roof,dark,2);
        p.oval(0,-51,5,5,paper);
    }
  });
  for(const x of [-23,23]) {
    for(const z of [-10,10]) {
      const [u,v]=project(x,z,26), [a,b]=project(x,0,49);
      p.line(`M${u} ${v}L${a} ${b}`,dark,1.75);
    }
    facets(p,[lit,straw,wall],[ring(4,19,4,x),ring(12,27,12,x)]);
    plane(p,"top",[x,0,27],()=>p.oval(0,0,9,9,"#d49743"));
    if(tier===3) facets(p,[paper,straw,"#bb782b"],[ring(6,27,6,x),ring(6,32,6,x)]);
  }
}

function park(p:Pen,n:NationId,roof:string,tier:number) {
  const [dark,wall,lit]=masonry[n];
  block(p,[0,0,8],21,21,11,[lit,roof,dark],29,29);
  block(p,[0,0,19],32,32,3,[wall,straw,wall]);
  block(p,[0,0,22],26,26,1,[dark,dark,dark]);
  if(tier===3) for(const x of [-14,0,14])
    facets(p,["#b6d555","#78af45",jade],[ring(5,9,4,x,16),ring(6,13,5,x,16),ring(3,17,3,x,16)]);
  const leaf:Paint=["#aad150","#5aab48",jade];
  switch(n) {
    case "imperia":
      face(p,dark,[-6,1,23],[1,0,32],[-6,-1,47],[4,0,51],[7,3,32],[2,3,23]);
      for(const [x,z,y,r] of [[-9,-6,34,14],[9,8,42,15],[-2,-1,55,17]]) {
        facets(p,leaf,[ring(r,y,r*.83,x,z),ring(r*.72,y+6,r*.6,x,z),ring(3,y+9,3,x,z)]);
      }
      break;
    case "determia":
      for(const [x,z,y] of [[6,-6,65],[9,8,50],[-8,-7,46]]) {
        block(p,[x,z,22],17,17,y-22,["#85cdba","#55ad95",jade],1,1);
        block(p,[x,z,y-17],10,10,18,[lit,paper,lit],0,0);
      }
      break;
    case "nosta":
      block(p,[0,0,21],4,4,21,[lit,jade,jade]);
      for(const [x,z] of [[10,-10],[10,10],[-10,-10],[-10,10]]) {
        facets(p,leaf,[ring(2,34,2,x*.3,z*.3),ring(12,44,12,x,z),ring(8,51,8,x,z)]);
      }
      facets(p,[lit,roof,wall],[ring(7,46),ring(2,56)]);
      break;
    case "ida":
      block(p,[0,0,23],8,8,26,[lit,wall,dark],6,6);
      for(let i=0;i<8;i++) {
        const a=i*Math.PI/4-Math.PI/2;
        const x=Math.cos(a),z=Math.sin(a);
        face(p,jade,[0,0,50],[16*x-7*z,16*z+7*x,54],[29*x,29*z,40]);
        face(p,"#91bd36",[0,0,50],[16*x+7*z,16*z-7*x,54],[29*x,29*z,40]);
      }
      facets(p,[straw,"#e27b33",wall],[ring(6,51),ring(2,59)]);
      break;
    case "rina":
      for(let i=0;i<6;i++) {
        const a=i*Math.PI/3-Math.PI/2;
        const x=Math.cos(a),z=Math.sin(a);
        face(p,wall,[0,0,22],[18*x-9*z,18*z+9*x,40],[26*x,26*z,51]);
        face(p,roof,[0,0,22],[18*x+9*z,18*z-9*x,40],[26*x,26*z,51]);
      }
      facets(p,[paper,lit,roof],[ring(4,37),ring(10,51),ring(0,65)]);
  }
}

// Roofs wrap around the corner. The same ridge, lantern or drum recurs
// on the tomb, city gate and school of each country.
function roofline(p:Pen,n:NationId,roof:string,y:number,w:number,d:number) {
  const [dark,wall,lit]=masonry[n];
  const tiles:Paint=[roof,roof,dark], cornice:Paint=[straw,wall,dark];
  switch(n) {
    case "imperia":
      block(p,[0,0,y],w,d,4,cornice);
      block(p,[0,0,y+4],w+4,d+4,13,tiles,w*.6,3);
      block(p,[0,0,y+17],w*.7,4,3,[straw,straw,wall]);
      break;
    case "determia":
      block(p,[0,0,y],w,d,8,[lit,wall,dark]);
      block(p,[0,0,y+8],w*.52,d*.78,7,tiles);
      block(p,[0,0,y+15],w*.32,d*.59,4,[lit,wall,dark]);
      break;
    case "nosta":
      block(p,[0,0,y],w,d,4,cornice);
      block(p,[0,0,y+4],w,d,20,tiles,1,d);
      face(p,wall,[-w*.42,d/2,y+4],[w*.42,d/2,y+4],[0,d/2,y+21]);
      plane(p,"right",[0,d/2,y+10],()=>p.path("M0 -7L4 0L0 5L-4 0Z",lit));
      break;
    case "ida":
      block(p,[0,0,y],w,d,3,cornice);
      facets(p,[lit,roof,dark],[ring(d*.5,y+3),ring(d*.45,y+11),ring(d*.26,y+17),ring(1,y+21)]);
      place(p,0,0,y+22,1,()=>p.oval(0,0,3,3,straw));
      break;
    case "rina":
      block(p,[0,0,y],w,d,8,tiles,w*.52,d*.53);
      block(p,[0,0,y+8],w*.4,d*.4,6,[lit,lit,wall]);
      block(p,[0,0,y+14],w*.69,d*.69,8,tiles,5,5);
  }
}

function tomb(p:Pen,n:NationId,roof:string,tier:number) {
  const [dark,wall,lit]=masonry[n];
  if(n==="imperia") {
    for(let i=0;i<4;i++) {
      const size=42-i*7, h=8+i*10;
      block(p,[0,0,h],size,size,9,[wall,roof,dark],size-4,size-4);
      block(p,[0,0,h+9],size-3,size-3,2,[straw,straw,wall]);
    }
    block(p,[0,0,49],17,17,15,[straw,paper,straw],0,0);
  } else if(n==="determia") {
    for(const x of [14,0,-14]) {
      const h=x===0?53:36;
      block(p,[x,0,8],14,32,h,[lit,wall,x===0?roof:dark],12,24);
      block(p,[x,0,h+8],12,24,3,[lit,lit,wall]);
    }
    plane(p,"right",[0,14,45],()=>p.path("M0 -8L5 0L0 8L-5 0Z",straw));
  } else {
    block(p,[0,0,8],34,34,24,[lit,lit,wall]);
    if(n==="rina") block(p,[0,0,16],41,41,6,[lit,roof,dark],32,32);
    if(n==="nosta")block(p,[0,0,27],36,36,4,[lit,wall,dark]);
    roofline(p,n,roof,32,41,41);
  }
  plane(p,"left",[-20,0,8],()=>{
    p.path("M-8 0V-14L0 -21L8 -14V0Z",straw);
    p.path("M-5 0V-12L0 -17L5 -12V0Z",ink);
  });
  if(tier===3) for(const z of [-15,15]) {
    block(p,[-21,z,7],6,6,11,[lit,wall,dark]);
    block(p,[-21,z,18],7,7,5,[lit,paper,straw],0,0);
  }
}

function gate(p:Pen,n:NationId,roof:string,tier:number) {
  const [dark,wall,lit]=masonry[n];
  for(const x of [19,-19]) {
    block(p,[x,0,8],16,20,6,[lit,wall,dark]);
    block(p,[x,0,14],11,14,26,[lit,n==="imperia"?wall:lit,dark]);
    if(n==="ida")block(p,[x,0,38],13,16,15,[lit,roof,wall],1,1);
    if(n==="determia")block(p,[x,8,9],6,9,27,[lit,wall,roof]);
  }
  if(tier===3) for(const x of [-19,19])
    plane(p,"right",[x,14,36],()=>p.path("M-4 0H4V17L0 14L-4 17Z",roof,straw,1.6));
  block(p,[0,0,38],53,18,6,[straw,wall,wall]);
  roofline(p,n,roof,44,n==="ida"?32:59,25);
  plane(p,"right",[0,10,40],()=>p.path("M-5 -4H5V7L0 10L-5 7Z",straw,dark));
}

function library(p:Pen,n:NationId,roof:string,tier:number) {
  const [dark,wall,lit]=masonry[n];
  block(p,[0,0,8],24,24,37,[lit,wall,dark],21,21);
  block(p,[0,0,13],26,26,4,[lit,roof,dark]);
  for(const z of [-6,0,6]) plane(p,"left",[-11,z,30],()=>p.path("M-1.6 -8H1.6V8H-1.6Z",lit));
  if(tier===3) {
    block(p,[-14,-3,9],9,18,4,[paper,wall,dark]);
    for(const z of [-9,-3,3])block(p,[-15,z,13],6,4,22,[lit,straw,wall]);
    block(p,[-15,-3,35],9,19,4,[straw,roof,dark]);
  }
  roofline(p,n,roof,45,35,35);
  // An open codex leans on the lectern. The pages meet along the spine.
  for(const s of [-1,1]) {
    face(p,clay,[0,21,15],[s*23,16,19],[s*23,10,42],[0,15,38]);
    face(p,paper,[0,21,18],[s*20,16,21],[s*20,10,44],[0,15,39]);
    for(const y of [24,30,36]) {
      const z=21-(y-18)*.28;
      face(p,"#c29254",[s*4,z-1,y],[s*16,z-4,y+3],[s*16,z-4,y+5],[s*4,z-1,y+2]);
    }
  }
  face(p,roof,[3,15,40],[8,14,41],[8,20,18],[3,21,21]);
}

const reliefs = { altarOfPeace:peace,eyeOfGod:eye };
export function wonder(p:Pen,id:MonumentId,n:NationId,roof:string,tier:number) {
  switch(id) {
    case "emperorTomb": return tomb(p,n,roof,tier);
    case "towerOfWisdom": return library(p,n,roof,tier);
    case "parkOfFortune": return park(p,n,roof,tier);
    case "grandBazaar": return bazaar(p,n,roof,tier);
    case "gateOfPower": return gate(p,n,roof,tier);
  }
  // Cast emblems on a stepped plinth. Trace the return and the face at
  // different depths, preserving the national design on the exposed face.
  const [dark,wall,lit]=masonry[n];
  block(p,[0,0,8],28,22,6,[lit,wall,dark],20,16);
  if(tier===3) for(const x of [-16,16]) {
    if(id==="altarOfPeace") {
      facets(p,[lit,wall,dark],[ring(4,9,4,x,5),ring(3,17,3,x,5)]);
      facets(p,[paper,straw,"#de7835"],[ring(4,17,4,x,5),ring(0,25,0,x,5)]);
    } else {
      block(p,[x,5,9],6,6,9,[lit,roof,dark]);
      block(p,[x,5,18],7,7,7,[paper,lit,straw],0,0);
    }
  }
  // Tilt the display towards the sky like the book on the lectern.
  // The lower edge follows the street and the top leans into the lot.
  const [xx,xy]=project(.97,0), [yx,yy]=project(0,.43,-.78);
  const edge=new ReliefEdge(p,dark);
  for(const z of [9,10,11,12]) {
    p.transform(xx,xy,yx,yy,...project(0,z,2),()=>reliefs[id](z===12?p:edge,n,roof));
  }
}

class ReliefEdge extends Pen {
  constructor(private base:Pen,private shade:string) { super(base.ctx); }
  override path(d:string) { this.base.path(d,this.shade); }
  override oval(x:number,y:number,rx:number,ry:number,_fill:string,angle?:number) {
    this.base.oval(x,y,rx,ry,this.shade,angle);
  }
  override line(d:string,_color:string,width?:number) { this.base.line(d,this.shade,width); }
  override at(...args:Parameters<Pen["at"]>) { this.base.at(...args); }
}
