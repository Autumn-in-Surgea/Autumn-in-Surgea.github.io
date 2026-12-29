import { it, expect } from "vitest";
import { stickStep, travelScore } from "../../src/ui/navigation";

it("keeps neutral sticks still and maps all eight screen directions to adjacent isometric cells",()=>{
  expect(stickStep(.18,.13)).toBeNull();
  expect(stickStep(0,0)).toBeNull();
  const neighbours=new Set();
  for(let i=0;i<8;i++) {
    const a=i*Math.PI/4, x=Math.cos(a), y=Math.sin(a);
    const {dx,dy}=stickStep(x,y)!;
    expect(Math.max(Math.abs(dx),Math.abs(dy))).toBe(1);
    expect((dx+dy)*x+(dy-dx)*y).toBeGreaterThan(1.4);
    neighbours.add(dx+","+dy);
  }
  expect(neighbours.size).toBe(8);
});

it("moves focus in the requested direction, preferring a wide row over an unrelated control",()=>{
  const box=(x:number,y:number,w=38)=>({left:x,right:x+w,top:y,bottom:y+40});
  const start=box(40,50);
  expect(travelScore(start,box(40,0),"Down")).toBe(Infinity);
  expect(travelScore(start,box(40,50),"Down")).toBe(Infinity);
  expect(travelScore(start,box(40,108,280),"Down")).toBeLessThan(travelScore(start,box(252,65),"Down"));
  expect(travelScore(start,box(100,52),"Right")).toBeLessThan(travelScore(start,box(100,126),"Right"));
});
