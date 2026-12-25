import { wonder } from "./wonders";
import type { NationId } from "../../nations/types";
import type { MonumentId } from "../../game/types";
import { Pen, jade, paper, straw, ink, timber } from "./pen";
import { badge, block, facets, face, place, ring, shadow, type Paint, type Point } from "./iso";

type Civic = MonumentId | "temple" | "forestTemple" | "mountainTemple" | "waterTemple";

// The outside petals screen the centre of the cup only on the near side.
function cup(p:Pen,water:boolean,back:boolean) {
  const colors=water?["#8ae2db","#378baa"]:["#ffaba2","#c74461"];
  const directions=back?[0,-1,1,-2,2]:[-3,3,-4,4,5];
  for(const i of directions){
    const a=i*Math.PI/5-Math.PI/4;
    const pt=(r:number,w:number,h:number):Point=>[
      r*Math.cos(a)-w*Math.sin(a),r*Math.sin(a)+w*Math.cos(a),h
    ];
    const root=pt(6,0,11),tip=pt(30,0,water?49:42),crease=pt(24,0,29);
    face(p,colors[0],root,pt(21,-8,32),tip,crease);
    face(p,colors[1],root,crease,tip,pt(21,8,32));
  }
}

export function civic(p: Pen, id: Civic, color: string, tier: number, nation: NationId) {
  const base:Paint=[paper,"#e3ba76","#a77146"];
  const w=id==="gateOfPower"?59:43, d=id==="gateOfPower"?32:43;
  shadow(p,4,-4,w+12,d+9);
  block(p,[0,0,0],w,d,7,base);
  if(tier>=2) {
    // The west steps leave the owner's enamel visible on the other side.
    block(p,[0,0,7],w-6,d-6,2,["#f3d18f",straw,"#b07a44"]);
    block(p,[-w/2-5,0,0],10,18,3,base);
    block(p,[-w/2-2,0,3],5,18,3,base);
  }
  badge(p,color,"right",[0,d/2,4]);
  switch(id) {
    case "temple":
    case "waterTemple": {
      const water=id==="waterTemple";
      facets(p,[straw,jade,ink],[ring(12,8),ring(14,17)]);
      cup(p,water,true);
      if(water) {
        facets(p,["#ffffef","#e2fafa","#94baca"],[ring(6,21),ring(16,32),ring(15,41),ring(10,48),ring(3,51)]);
        place(p,-10,-1,46,1,()=>p.oval(0,0,3,3,"#fff"));
      } else {
        facets(p,["#ffdc4c","#ff9d2d","#e46032"],[ring(6,22),ring(15,39),ring(8,49,7,2,1),ring(0,65,0,5,0)]);
        face(p,"#fff675",[-8,6,27],[-12,5,37],[-5,4,53],[1,13,39]);
      }
      cup(p,water,false);
      if(tier===3) {
        for(const [x,z] of [[-17,4],[-4,17]]) {
          if(water) facets(p,[paper,"#abeeee","#55aac7"],[ring(4,16,4,x,z),ring(5,22,5,x,z),ring(2,26,2,x,z)]);
          else face(p,straw,[x-5,z,16],[x-10,z,32],[x,z,23]);
        }
      }
      return;
    }
    case "forestTemple":
      block(p,[0,0,8],21,21,16,[straw,timber,"#784135"],9,9);
      facets(p,["#a9d757","#56af50","#187352"],[ring(9,21),ring(20,30)]);
      facets(p,["#ecbd50",straw,"#bc8229"],[ring(20,30),ring(23,34)]);
      // Narrow gold belt around the canopy, leaving the crown visible.
      facets(p,["#a9d757","#56af50","#187352"],[ring(23,34),ring(25,36),ring(21,49),ring(11,57)]);
      place(p,-16,16,32,1,()=>p.path("M0 -8L6 0L0 8L-6 0Z","#ffeb89"));
      if(tier===3) for(const [x,z] of [[-22,0],[0,22]])
        place(p,x,z,34,1,()=>p.path("M-1 0H1V6L4 12H-4L-1 6Z",straw));
      return;
    case "mountainTemple":
      block(p,[0,0,8],25,25,38,["#7bc4d4","#5899bd","#2c537d"],19,19);
      block(p,[0,0,46],22,22,21,[straw,paper,straw],0,0);
      face(p,paper,[-12,0,17],[-11,-6,29],[-10,0,40],[-11,6,29]);
      if(tier===3) for(const x of [-6,6]) {
        block(p,[x,14,8],7,7,11,[paper,"#65b3cf","#376293"],5,5);
        block(p,[x,14,19],6,6,7,[straw,paper,straw],0,0);
      }
      return;
    default: return wonder(p, id, nation, color, tier);
  }
}
