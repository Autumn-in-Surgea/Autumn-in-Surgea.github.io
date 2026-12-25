import type { BuildingVisualTier as Tier } from "../../scene/buildingVisualTier";
import { Miniature } from "../../scene/miniature";
import type { NationId } from "../types";

// All functional tiles have one shared silhouette and one small owner fitting.
export type Shop = { m: Miniature; tier: Tier; simple: boolean; nation: NationId; coat: string };
export type Point = [number, number, number];
export type XY = [number, number];
export const ink = "#283041", iron = "#475874", brass = "#ffb532", cream = "#fff6d8";
export const walnut = "#703b2c", cedar = "#b4602e", maple = "#ffc06a";
export const front = -Math.PI / 4;
export const sides = [-1, 1];

// All fittings are built facing local +Z. A single rotation later sets the
// viewing angle, including the position of the moving windmill bearing.
export function pin({m, nation, coat}: Shop, x: number, y: number, z: number, w: number) {
  m.part("octagon",brass,x,y,z,w,.026,w,Math.PI/2);
  const r = w*.73;
  switch (nation) {
    case "imperia": m.box(coat,x,y,z+.016,r*.75,r*.75,.018,0,0,Math.PI/4); break;
    case "determia": m.box(coat,x,y,z+.016,r*.83,r*.83,.018); break;
    case "nosta": m.part("gem",coat,x,y,z+.013,r,r*1.12,.061); break;
    case "ida": case "rina": {
      const count = nation === "ida" ? 5 : 6;
      const radius = nation === "ida" ? .5 : .57;
      cut(m,coat,coat,Array.from({length: count}, (_, i) => {
        const angle = i*Math.PI*2/count + (nation === "ida" ? Math.PI/2 : 0);
        return [x+r*radius*Math.cos(angle),y+r*.5*Math.sin(angle)];
      }),z+.016,.024);
      break;
    }
  }
}

// Convex cutouts in the front plane. Keep the edge a separate, darker face
// so a pale blade still reads against the bright ground at board scale.
export function cut(m: Miniature, color: string, edge: string, points: XY[], z: number, depth: number) {
  const ring = (at: number) => points.map(([x,y]): Point => [x,y,at]);
  const a = ring(z+depth*.5), b = ring(z-depth*.5);
  m.face(color,a);
  for (let i=0;i<a.length;i++) {
    const j = (i+1)%a.length;
    m.face(edge,[a[i],b[i],b[j],a[j]]);
  }
  m.face(edge,b.reverse());
}
