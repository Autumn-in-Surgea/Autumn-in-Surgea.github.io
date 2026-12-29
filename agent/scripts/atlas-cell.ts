import { drawTown } from "./town-preview";
import type { BuildingVisualTier } from "../../src/scene/buildingVisualTier";
import type { BuildingId, Resource, Terrain } from "../../src/game/types";
import type { NationId } from "../../src/nations/types";
import { getTerrainColor } from "../../src/nations/terrainColors";
import { face, groundRatio } from "../../src/scene/atlas/iso";
import { Pen } from "../../src/scene/atlas/pen";
import { paint, type Plate } from "../../src/scene/atlas/plates";

// Recolour the ink directly. A Canvas filter would allocate an atlas-sized
// intermediate surface for every stroke on the 100-cell print sheet.
class Silhouette extends Pen {
  override path(d:string, _fill:string, stroke?:string, weight?:number) {
    super.path(d, "#26383e", stroke && "#26383e", weight);
  }
  override line(d:string, _color:string, width?:number) {
    super.line(d, "#26383e", width);
  }
  override oval(x:number, y:number, rx:number, ry:number, _fill:string, angle?:number) {
    super.oval(x, y, rx, ry, "#26383e", angle);
  }
}

// Use exactly the same paths and registration as the match, at print resolution.
export function cell(ctx: CanvasRenderingContext2D, x:number,y:number,zoom:number,
  nation:NationId, terrain:Terrain, options:{
    loggingTurns?:number;
    building?:BuildingId; color?:string; tier?:BuildingVisualTier; layout?:number;
    resource?:Resource; landmark?:"ruin"|"lighthouse"; mono?:boolean;
  }) {
  const {building,resource,landmark,color,tier,layout,mono}=options;
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(zoom,zoom);
  ctx.translate(-60,-60);
  const p=new Pen(ctx);
  const tint=getTerrainColor(nation,terrain,resource==="crop"||building==="farm");
  p.at(60,60,1,()=>face(p,mono?"#e8e5dc":tint,[-50,-50,0],[50,-50,0],[50,50,0],[-50,50,0]));
  const ink = mono ? new Silhouette(ctx) : p;
  const draw=(plate:Plate)=>paint(ink,plate);
  if(terrain==="mountain" || terrain==="forest")
    draw({kind:terrain,nation,layout:layout??0,loggingTurns:options.loggingTurns,layer:building?"developed":"native"});
  if(resource) draw({kind:"resource",type:resource});
  if(landmark) draw({kind:landmark});
  if(building==="mine") draw({kind:"resource",type:"ore",section:"remaining"});
  if(building==="town") {
    drawTown(ctx,nation,color??"#6348ae",tier??2,zoom<1,!!mono);
  } else if(building) {
    if(building==="bridge") {
      ctx.translate(60,60);
      ctx.scale(1,groundRatio);
      ctx.rotate(-Math.PI/4);
      ctx.translate(-60,-50);
    }
    draw({kind:"facility",nation,type:building,color:color??"#6348ae",tier:tier??2});
  }
  ctx.restore();
}
