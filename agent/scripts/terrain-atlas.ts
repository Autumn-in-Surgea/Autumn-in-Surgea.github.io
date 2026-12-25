import { NATIONS } from "../../src/nations/registry";
import { cell } from "./atlas-cell";
import type { Terrain, Resource } from "../../src/game/types";

const atlas = document.querySelector("canvas")!;
const download = document.querySelector("a")!;
const distant = document.querySelector("input")!;
const preset = document.querySelector("select")!;
type View = [string, Terrain, Resource?];
const views: View[] = [
  ["林地","forest"], ["鹿群","forest","animal"], ["山岭","mountain"], ["矿脉","mountain","ore"],
  ["水果","plain","fruit"], ["麦田","plain","crop"], ["鱼群","shallow","fish"], ["海星","deep","starfish"],
  ["遗迹","plain"], ["灯塔","shallow"],
];
const w=202, h=209, left=142, top=70, scale=2;
atlas.width = (left+views.length*w+22)*scale;
atlas.height = (top+NATIONS.length*h+12)*scale;
const ctx=atlas.getContext("2d")!;
ctx.scale(scale,scale);
function draw(){
  const simple=distant.checked, variant=+preset.value;
  ctx.fillStyle="#edf2f3";
  ctx.fillRect(0,0,atlas.width,atlas.height);
  ctx.fillStyle="#193855";
  ctx.font="700 21px Han";
  ctx.textAlign="center";
  ctx.fillText("西陆经略",78,46);
  views.forEach(([name],j)=>ctx.fillText(name,left+(j+.5)*w,46));
  NATIONS.forEach((nation,i)=>{
    const y=top+i*h;
    ctx.fillStyle="#ccdadf";
    ctx.fillRect(22,y,atlas.width/scale-44,1);
    ctx.fillStyle=nation.boardColor;
    ctx.fillRect(56,y+h/2-34,42,5);
    ctx.fillStyle="#193855";
    ctx.fillText(nation.name,78,y+h/2+10);
    views.forEach(([name,terrain,kind],j)=>{
      cell(ctx,left+(j+.5)*w,y+h/2,simple ? .74 : 1.33,nation.id,terrain,{
        resource:kind,layout:variant,landmark:name==="遗迹"?"ruin":name==="灯塔"?"lighthouse":undefined,
      });
    });
  });
  download.href=atlas.toDataURL();
}
await document.fonts.load("700 21px Han");
addEventListener("change",draw);
draw();
