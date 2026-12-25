import { mapCameraDirection } from "../boardView";
import { Pen, pin } from "./pen";

// Draft all surfaces in hundredths of a tile. x,z are the same axes as
// the city lots, height is world Y. The canvas' vertical axis points down.
export type Point = [x:number, z:number, height:number];
export type Paint = readonly [top:string, left:string, right:string];
const { x, y, z } = mapCameraDirection;
const level = Math.hypot(x,z);
export const groundRatio = y;
const rightX = z/level, rightZ = -x/level;
const downX = x*y/level, downZ = z*y/level;

export function project(x:number, z:number, h=0): [number,number] {
  return [rightX*x+rightZ*z, downX*x+downZ*z-level*h];
}

export function place(p:Pen,x:number,z:number,h:number,scale:number,draw:()=>void) {
  p.at(...project(x,z,h),scale,draw);
}

// Draw detail in the plane it belongs to. A round axle, a grain field and
// a door will have different foreshortening even at the same anchor.
export function plane(p:Pen, side:"left"|"right"|"top", origin:Point, draw:()=>void) {
  const [u,v] = project(...origin);
  if(side==="top") p.transform(rightX,downX,rightZ,downZ,u,v,draw);
  else if(side==="left") p.transform(rightZ,downZ,0,level,u,v,draw);
  else p.transform(rightX,downX,0,level,u,v,draw);
}

export function badge(p:Pen,color:string,side:"left"|"right",origin:Point) {
  plane(p,side,origin,()=>p.at(0,0,1.38,()=>pin(p,color,0,0)));
}

export function face(p:Pen,color:string,...points:Point[]) {
  const d=points.map(v=>project(...v).join(" ")).join("L");
  // Overlap shared edges by a fraction of a pen unit to avoid white seams.
  p.path("M"+d+"Z",color,color,.38);
}

export function shadow(p:Pen,x:number,z:number,w:number,d:number,opacity="32") {
  plane(p,"top",[x,z,0],()=>p.oval(0,0,w/2,d/2,"#314133"+opacity));
}

export function block(p:Pen, center:Point, w:number, d:number, rise:number, colors:Paint,
  topW=w, topD=d) {
  const [x,z,y]=center;
  const l=x-w/2, r=x+w/2, b=z-d/2, f=z+d/2, h=y+rise;
  const L=x-topW/2, R=x+topW/2, B=z-topD/2, F=z+topD/2;
  // A low hip roof can reveal its far slopes above the ridge.
  if((w-topW)*(-downX)>2*rise*level)
    face(p,colors[0],[r,b,y],[r,f,y],[R,F,h],[R,B,h]);
  if((d-topD)*downZ>2*rise*level)
    face(p,colors[0],[l,b,y],[r,b,y],[R,B,h],[L,B,h]);
  face(p,colors[1],[l,b,y],[l,f,y],[L,F,h],[L,B,h]);
  face(p,colors[2],[l,f,y],[r,f,y],[R,F,h],[L,F,h]);
  face(p,colors[0],[L,B,h],[R,B,h],[R,F,h],[L,F,h]);
}

// Horizontal sections in ascending height. Only front-facing facets
// survive projection, including the back slopes visible from above.
export function facets(p:Pen, colors:Paint, sections:Point[][]) {
  for(let j=1;j<sections.length;j++) {
    const a=sections[j-1], b=sections[j];
    for(let i=0;i<a.length;i++) {
      const k=(i+1)%a.length;
      const [ax,ay]=project(...a[i]), [bx,by]=project(...a[k]);
      const [cx,cy]=project(...b[i]), [dx,dy]=project(...b[k]);
      if((dx-ax)*(cy-by)-(dy-ay)*(cx-bx)<=.001) continue;
      const vx=a[k][0]-a[i][0], vz=a[k][1]-a[i][1];
      const side=vz+vx;
      const rise=b[i][2]-a[i][2];
      const inset=(b[i][0]-a[i][0])*(-vz)+(b[i][1]-a[i][1])*vx;
      const upper=inset>rise*Math.hypot(vx,vz)*.77;
      const tone=side>.001 || (upper && vz<vx+.001) ? 0 : vz <= vx+.001 ? 1 : 2;
      face(p,colors[tone],a[i],a[k],b[k],b[i]);
    }
  }
  const top=sections[sections.length-1];
  if(top[0][0]!==top[1][0]||top[0][1]!==top[1][1]) face(p,colors[0],...top);
}

export function ring(radius:number,h:number,depth=radius,x=0,z=0,sides=8):Point[] {
  return Array.from({length:sides},(_,i)=>{
    const a=2*Math.PI*(i+.5)/sides;
    return [x+radius*Math.cos(a),z+depth*Math.sin(a),h];
  });
}
