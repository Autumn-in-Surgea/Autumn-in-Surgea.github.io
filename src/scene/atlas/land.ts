import { block, facets, face, place, project, ring, shadow, type Point, type Paint } from "./iso";
import type { NationId } from "../../nations/types";
import { Pen } from "./pen";

// Each region has one canopy palette, a second seasonal crown and three
// mineral planes. The same planes are repeated at different scales.
const region = {
  imperia:  ["#226452","#419356","#90c44e","#db7829","#ffc446","#60717b","#93a0a1","#b7c1b9"],
  determia: ["#255567","#39877b","#84b993","#69a4ad","#d7eddb","#536c89","#7c97ad","#aec1ca"],
  nosta:    ["#455e40","#748d38","#b3c949","#e68b2c","#ffd75e","#796e65","#a0907b","#c1b7a1"],
  ida:      ["#3e6744","#759440","#b2bf3e","#d4562f","#ff9641","#985e46","#c08761","#e4ae78"],
  rina:     ["#195e56","#368e5e","#74c04c","#6ea83c","#b5d841","#4c726e","#79a199","#a3bdb0"],
} as const;
export type LandLayer = "native" | "standing" | "removed" | "worked" | "developed";

const bark:Paint=["#ebbe71","#945935","#603b2a"];

export function tree(p:Pen,nation:NationId,accent:boolean) {
  const [shade,leaf,lit,rust,gold]=region[nation];
  shadow(p,4,-2,31,24);
  block(p,[0,0,0],5,5,19,bark,4,4);
  if(accent || nation==="rina" || nation==="nosta") {
    const highlight=nation==="determia"?"#f4fffa":nation==="rina"?"#d4ed76":"#ffdf78";
    const paint:Paint=accent?[highlight,gold,rust]:[lit,leaf,shade];
    facets(p,paint,[ring(8,10),ring(16,20),ring(16,26),ring(10,34,10,-2,-2),ring(6,37,6,-2,-2)]);
    if(nation==="rina") {
      place(p,-9,2,0,.75,()=>facets(p,[lit,leaf,shade],[ring(6,12),ring(12,22),ring(9,29),ring(5,31)]));
    }
    return;
  }
  // Square skirts align with the streets. Break the symmetry of the two
  // crowns with a tighter, lighter upper storey.
  const skirt:Paint=[lit,leaf,shade];
  const snow=nation==="determia";
  block(p,[0,0,13],25,25,23,skirt,1,1);
  block(p,[0,0,24],20,20,2,[leaf,shade,shade],19,19);
  block(p,[0,0,26],20,20,18,[lit,lit,leaf],5,5);
  block(p,[0,0,43],6,6,7,snow?["#fffaf2",gold,"#9dcfc9"]:[lit,lit,leaf],0,0);
}

export function woods(p:Pen,nation:NationId,layout:number,part:LandLayer,loggingTurns=0) {
  const turn=[-3,3,0,1][layout];
  function plant(x:number,z:number,s:number,accent=false) {
    p.at(60,60,1,()=>place(p,x,z,0,s,()=>tree(p,nation,accent)));
  }
  function stump(x:number,z:number) {
    p.at(60,60,1,()=>place(p,x,z,0,1,()=>facets(p,bark,[ring(5,0),ring(4,5)])));
  }
  if(part==="native"||part==="standing"||part==="developed"){
    plant(26,-25+turn,.78);
    plant(2+turn,-26,.86,layout===2);
    if(loggingTurns>=2) stump(27,1-turn);
    else plant(27,1-turn,.79,layout===1);
    if(loggingTurns>=1) stump(-22,-24);
    else plant(-22,-24,.65);
  }
  if(part==="native"||part==="removed"){
    plant(1,0,1.04,layout===0||layout===3);
    plant(19,26,.76);
    plant(-21,4,.72);
  } else if(part==="worked"||part==="developed") {
    stump(19,26);
  }
}

export function peak(p:Pen,nation:NationId,rock=false) {
  const [,,,,,shade,stone,sun]=region[nation];
  const colors:Paint=[sun,stone,shade];
  const base:Point[]=[[26,8,0],[11,21,0],[-7,16,0],[-21,18,0],[-27,-4,0],[-22,-20,0],[-2,-24,0],[14,-18,0]];
  const shoulder:Point[]=[[12,4,29],[7,11,25],[-4,7,31],[-10,12,23],[-11,0,29],[-15,-10,25],[1,-13,28],[9,-9,31]];
  const tip:Point=[1,-2,rock?39:50];
  facets(p,colors,[base,shoulder]);
  face(p,sun,base[4],shoulder[4],[-9,-13,16],base[5]);
  face(p,stone,shoulder[1],base[0],base[1]);
  face(p,shade,base[3],[-12,11,11],shoulder[3]);
  const cap:Paint=rock?colors:["#ffffee","#fff8e2","#c3d9df"];
  for(let i=0;i<8;i++) {
    const a=shoulder[i], b=shoulder[(i+1)%8];
    const [x,y]=project(...a),[u,v]=project(...b),[tx,ty]=project(...tip);
    if((u-x)*(ty-y)-(v-y)*(tx-x)>0)
      face(p,cap[[2,2,2,1,1,0,0,2][i]],a,b,tip);
  }
}

export const mountainScale = 1.2;

export function peaks(p:Pen,nation:NationId,layout:number,part:LandLayer) {
  if(part==="native"||part==="standing"||part==="developed") {
    p.at(60,60,mountainScale,()=>{
      const d=layout%2===1?-1:1;
      shadow(p,6,-4,75,62);
      place(p,16*d+8,16*d-8,0,layout>1?.76:.68,()=>peak(p,nation));
      place(p,-7*d,-7*d,0,layout>1?.91:1,()=>peak(p,nation));
      place(p,-25*d-3,-25*d+3,0,.31,()=>peak(p,nation,true));
    });
  }
  if(part==="native"||part==="removed"){
    p.at(60,60,mountainScale,()=>{
      place(p,-6,22,0,.45,()=>peak(p,nation,true));
      place(p,-27,1,0,.29,()=>peak(p,nation,true));
    });
  }
}
