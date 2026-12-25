import type { Resource } from "../../game/types";
import { Pen, paper, timber } from "./pen";
import { block, facets, face, place, plane, ring, shadow } from "./iso";

export function wheat(p: Pen) {
  block(p,[0,0,0],2,2,22,["#e9aa20","#c6891d","#905821"]);
  face(p,"#af811f",[0,0,2],[0,-10,18],[2,-5,14],[0,0,8]);
  face(p,"#e6a321",[0,0,5],[7,0,12],[11,0,16],[6,0,7]);
  for(let i=0;i<3;i++){
    const y=13+i*7;
    const x=i*.8;
    block(p,[x,0,y],5,5,8,["#ffec83","#ffcc32","#dc8f13"],10,10);
    face(p,"#ffea70",[x-2.5,-2.5,y],[x-5,-5,y+8],[x-5,5,y+8]);
  }
  block(p,[2,0,34],10,10,9,["#fff195","#ffe878","#ffb91d"],1,1);
}

export function nugget(p:Pen) {
  facets(p,["#ffe364","#ffbc1b","#c47d22"],[
    ring(9,0,10),ring(12,8,10),ring(8,19,7,1,-1),ring(4,21,4,1,-2)
  ]);
  face(p,"#fff59f",[-7,-3,18],[-3,-6,21],[4,-4,21],[-2,-1,21]);
}

function apple(p:Pen) {
  shadow(p,4,-2,37,28);
  facets(p,["#ff834a","#f25227","#b93122"],[
    ring(8,0,10),ring(16,9),ring(18,20),ring(14,27),ring(9,30)
  ]);
  facets(p,["#a03420","#d24625","#b53222"],[ring(7,30),ring(2,27)]);
  face(p,"#ffbf80",[-16,-5,22],[-13,-6,27],[-12,1,27],[-16,-1,23]);
  block(p,[0,0,27],3,3,11,["#ac6a42",timber,"#693526"]);
  face(p,"#33955b",[0,0,34],[6,-5,41],[20,1,38],[12,6,34]);
  face(p,"#9bce38",[0,0,34],[6,-5,41],[20,1,38]);
}

// The animal faces the near end of the x lane. Legs share the body
// footprint. The muzzle turns out across the near shoulder.
function deer(p:Pen) {
  shadow(p,3,0,46,20);
  for (const x of [13,-13]) for (const z of [-5,5]) {
    const foot=x+(z<0?4:-3);
    face(p,z<0?"#713621":"#9d502c",[foot-2,z,0],[foot+2,z,0],[x+3,z,21],[x-3,z,21]);
  }
  facets(p,["#db823d","#a1522a","#b35728"],[
    ring(13,14,5),ring(21,21,9),ring(17,30,7,0,-1)
  ]);
  face(p,"#ffe1a8",[-17,5,18],[-1,7,16],[10,6,18],[-7,6,13]);
  face(p,paper,[15,2,26],[25,3,34],[19,6,24]);
  for(const x of [0,7,14]) place(p,x,5,29,1,()=>p.oval(0,0,1.9,1.3,paper));
  face(p,"#a7552d",[-21,4,21],[-27,4,40],[-18,4,43],[-10,4,23]);
  face(p,"#ffedbc",[-21,4,21],[-27,4,40],[-24,5,41],[-17,5,23]);
  place(p,-22,2,41,1,()=>{
    for(const d of [-1,1])p.at(d*4,-3,1,()=>{
      p.path("M0 0L-6 -10L-10 -15L-5 -13L-5 -20L-2 -11L2 -17L1 -10L-1 -7L3 0Z","#693826");
    },d*.36,d>0);
    p.path("M-8 -1L-14 -8L-6 -7L1 -5L11 -9L8 -3L4 -1L2 6L-7 11L-15 8L-10 3Z","#a75128");
    p.path("M-10 3L-6 -7L4 -4L-4 4L-15 8Z","#eb904a");
    p.path("M-15 8L-6 6L-2 8L-8 12Z","#ffe0a3");
    p.oval(-4,1,1.95,1.95,"#312331");
    p.oval(-14,8,2.35,2.15,"#312331");
  });
}

function fish(p:Pen) {
  p.path("M-24 0L-15 -9L-3 -11L17 -3L27 -11L24 0L27 10L16 3L-4 10L-17 7Z","#206580");
  p.path("M-24 0L-15 -9L-3 -11L17 -3L24 0L-5 6L-17 4Z","#55a6bd");
  p.path("M-24 0L-16 3L-4 5L16 1L-3 9L-17 7Z","#b1e7da");
  p.path("M-3 -3L6 7L-4 6Z","#266481");
  p.oval(-14,-2,2.1,2,"#164866");
}

export function goods(p: Pen,kind: Resource,section?: "remaining" | "extracted") {
  switch(kind) {
    case "fruit":
      p.at(60,66,.9,()=>apple(p));
      return;
    case "animal":
      p.at(64,76,.84,()=>deer(p));
      return;
    case "crop":
      p.at(60,62,1,()=>{
        shadow(p,3,-2,44,38);
        for(const [x,z,s] of [[10,-10,.79],[-4,-10,.87],[11,5,.9],[-17,-10,.71],[-3,6,.98],[-16,6,.8]])
          place(p,x,z,0,s,()=>wheat(p));
      });
      return;
    case "ore":
      for(const [x,y,s] of [[45,73,.76],[77,72,.74],[61,78,1.1]]) {
        if(section && (section==="remaining")!==(s<1)) continue;
        p.at(x,y,s,()=>{shadow(p,1,0,26,22);nugget(p);});
      }
      return;
    case "fish":
      p.at(60,60,.91,()=>plane(p,"top",[0,0,0],()=>{
        p.at(2,-13,.96,()=>fish(p));
        p.at(-4,13,.82,()=>fish(p));
      }));
      return;
    case "starfish":
      p.at(60,60,1.04,()=>plane(p,"top",[0,0,0],()=>{
        for(let i=0;i<5;i++)p.at(0,0,1,()=>{
          p.path("M0 0L-6 -8L0 -24L6 -8Z","#ed8b32");
          p.path("M0 0L-6 -8L0 -24Z","#ffce54");
          p.oval(0,-9,1.5,1.5,paper);
        },i*2*Math.PI/5);
        p.oval(0,0,4,4,"#ffe993");
      }));
  }
}
