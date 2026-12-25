import { block, facets, face, place, plane, ring, shadow, type Paint } from "./iso";
import { Pen, clay, ink, paper, slate, straw } from "./pen";

export function lighthouse(p:Pen) {
  const white:Paint=[paper,paper,"#c6d7d2"];
  const red:Paint=["#ff9264","#ea5834","#a9372e"];
  const iron:Paint=[slate,ink,"#273e51"];
  shadow(p,5,-3,60,47);
  facets(p,iron,[ring(28,0),ring(23,7)]);
  for(let i=0;i<5;i++){
    const r=18-i*1.35, y=7+i*8;
    facets(p,i%2===0?white:red,[ring(r,y),ring(r-1.35,y+8)]);
  }
  plane(p,"left",[-15,0,6],()=>p.path("M-4 0V-9Q0 -14 4 -9V0Z",ink));
  facets(p,iron,[ring(17,46),ring(17,50)]);
  block(p,[0,0,50],16,16,12,[straw,"#fff199","#ffb12e"]);
  for(const [x,z] of [[-8,-8],[-8,8],[8,8]])block(p,[x,z,50],2,2,13,iron);
  block(p,[0,0,62],23,23,12,iron,3,3);
  place(p,0,0,74,1,()=>p.oval(0,0,2,2,straw));
}

export function ruin(p:Pen) {
  const stone:Paint=[paper,"#deca9f","#a19277"];
  const base:Paint=["#eddab1","#ba9c6c","#8c765b"];
  shadow(p,5,-4,61,56);
  block(p,[0,0,0],52,48,5,base);
  block(p,[0,0,5],45,41,3,stone);
  for(const [x,z,h] of [[15,-14,36],[-14,-14,36],[15,15,22],[-14,14,8]]) {
    block(p,[x,z,8],13,13,3,base);
    facets(p,stone,[ring(6,11,6,x,z),ring(5,h+9,5,x,z)]);
    if(h===36)block(p,[x,z,45],14,14,4,base);
  }
  block(p,[0,-14,49],44,14,7,stone);
  block(p,[0,-14,56],46,16,3,base);
  face(p,"#588052",[-21,-20,59],[-7,-16,59],[-16,-6,55],[-20,-5,38]);
  face(p,"#93ae4d",[-21,-20,59],[-5,-16,59],[-14,-9,59]);
  facets(p,[paper,"#ad96e3","#62468e"],[ring(0,8),ring(10,21),ring(0,34)]);
  face(p,clay,[-14,20,5],[3,20,7],[-3,21,5]);
}
