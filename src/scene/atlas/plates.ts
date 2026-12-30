import { CanvasTexture, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from "three";
import type { BuildingId, Resource } from "../../game/types";
import type { NationId } from "../../nations/types";
import { mapCameraDirection } from "../boardView";
import { BOARD_FACILITY_SCALE, scaleOf } from "../buildingVisualTier";
import { token, type Token } from "./tokens";
import { goods } from "./goods";
import { type LandLayer, peaks, woods } from "./land";
import { Pen } from "./pen";
import { lighthouse, ruin } from "./landmarks";
import { facility, sails } from "./works";

export type Plate =
  | { kind:"forest" | "mountain"; nation:NationId; layout:number; layer:LandLayer; loggingTurns?:number }
  | { kind:"resource"; type:Resource; hint?:boolean; section?:"remaining" | "extracted" }
  | { kind:"facility"; type:Exclude<BuildingId,"town">; nation:NationId; tier:number; color:string; moving?:boolean; portSide?:number; openField?:boolean }
  | { kind:"token"; type:Token }
  | { kind:"rotor" | "ruin" | "lighthouse" };

export { scaleOf };
// Keep the log ends inside the clearing, clear of the next tile's skyline.
const placements: Partial<Record<BuildingId, [number, number, number]>> = {
  lumberHut: [55, 69, .83],
  mine: [66, 74, .83],
  forestTemple: [66, 74, .83],
  mountainTemple: [66, 74, .83],
};

export function paint(p: Pen, art: Plate) {
  switch(art.kind) {
    case "mountain": return peaks(p,art.nation,art.layout,art.layer);
    case "forest": return woods(p,art.nation,art.layout,art.layer,art.loggingTurns);
    case "resource": {
      // Deer and ore fit the clearing at the front of their terrain.
      // Give free-standing stock a wider margin around the tile centre.
      if (art.type === "ore" || art.type === "animal") return goods(p,art.type,art.section);
      const scale = .85;
      const inset = 60 * (1 - scale);
      return p.at(inset, inset, scale, () => goods(p,art.type,art.section));
    }
    case "token": return p.at(60,60,1,()=>token(p,art.type));
    case "rotor": return p.at(60,60,1,()=>sails(p));
    case "facility": {
      if (art.type==="bridge") return p.transform(BOARD_FACILITY_SCALE,0,0,1,60,50,()=>facility(p,art.type,art.color,art.tier,false,art.nation));
      const [x,y,fit] = placements[art.type] ?? [60,60,1];
      const scale = art.type === "factory" && art.tier === 3 ? 1.06 : fit;
      return p.at(x,y,scaleOf(art.tier)*scale,
        ()=>facility(p,art.type,art.color,art.tier,!!art.moving,art.nation,art.portSide,art.openField));
    }
    case "lighthouse": return p.at(60,60,1,()=>lighthouse(p));
    case "ruin": return p.at(60,61,.89,()=>ruin(p));
  }
}

// Front-facing ink is projected back into the scene at a fixed depth. The
// visible area of a plate is independent of zoom and independent of tilt.
export const pitch = -Math.asin(mapCameraDirection.y);
export const bearing = Math.atan2(mapCameraDirection.x,mapCameraDirection.z);
export function anchor(y:number, depth:number, x=60) {
  return new Vector3((x-60)/100,(60-y)/100,depth).applyAxisAngle(new Vector3(1,0,0),pitch)
    .applyAxisAngle(new Vector3(0,1,0),bearing);
}

export class Plates {
  private pages = new Map<string,MeshBasicMaterial>();
  readonly span = new PlaneGeometry(1.2,1).rotateX(-Math.PI/2);
  readonly sheet = new PlaneGeometry(1.2,1).translate(0,.1,0);
  get(art: Plate, brightness = 1): MeshBasicMaterial {
    const key = JSON.stringify(art);
    const id = brightness===1 ? key : key+"@"+brightness;
    const found = this.pages.get(id);
    if (found) return found;
    if(brightness!==1) {
      const dim = this.get(art).clone();
      dim.color.multiplyScalar(brightness);
      this.pages.set(id,dim);
      return dim;
    }
    const canvas = document.createElement("canvas");
    const scale = art.kind==="resource" || art.kind==="rotor" ? 4 : 3;
    canvas.width = scale*120;
    canvas.height = scale*100;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(scale,scale);
    paint(new Pen(ctx),art);
    if(art.kind==="resource" && art.hint) {
      outlineResource(ctx, canvas);
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    const mat = new MeshBasicMaterial({map, toneMapped:false, alphaTest:.025, transparent:true, depthWrite:false});
    this.pages.set(id,mat);
    return mat;
  }
  dispose() {
    const textures = new Set([...this.pages.values()].map(m=>m.map));
    for(const map of textures) map?.dispose();
    for(const material of this.pages.values()) material.dispose();
    this.pages.clear();
    this.sheet.dispose();
    this.span.dispose();
  }
}

// Rasterise the rim only once per resource, behind all its shapes together.
// Suppress low-alpha cast shadows. A fine keyline keeps the warm white edge
// readable against snow, ripe crops and the brightest shore tiles.
function outlineResource(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) {
  const mask = document.createElement("canvas");
  mask.width = canvas.width;
  mask.height = canvas.height;
  const edge = mask.getContext("2d")!;
  edge.drawImage(canvas, 0, 0);
  edge.globalCompositeOperation = "destination-in";
  edge.drawImage(canvas, 0, 0);
  edge.drawImage(canvas, 0, 0);
  edge.globalCompositeOperation = "source-in";
  ctx.save();
  ctx.globalCompositeOperation = "destination-over";
  function rim(radius: number, color: string, opacity: number) {
    edge.fillStyle = color;
    edge.fillRect(0, 0, mask.width, mask.height);
    ctx.globalAlpha = opacity;
    for (let i = 0; i < 16; i++) {
      const angle = Math.PI * i / 8;
      ctx.drawImage(mask, radius * Math.cos(angle), radius * Math.sin(angle), 120, 100);
    }
  }
  rim(1.85, "#fffce6", .84);
  rim(2.25, "#385d55", .17);
  ctx.restore();
}
