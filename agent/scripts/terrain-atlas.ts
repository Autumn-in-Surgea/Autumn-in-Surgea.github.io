// Renders the live terrain meshes. This sheet and its renderer stay outside dist.
import * as THREE from "three";
import { NATIONS } from "../../src/nations/registry";
import { getTerrainAssets } from "../../src/nations/models";
import { miniatureMaterial } from "../../src/scene/miniature";
import { terrainCapOffset } from "../../src/scene/terrainElevation";
import type { Terrain, Resource } from "../../src/game/types";

const atlas = document.querySelector("canvas")!;
const download = document.querySelector("a")!;
const distant = document.querySelector("input")!;
const preset = document.querySelector("select")!;
type View = [string, Terrain, Resource?];
const views: View[] = [
  ["林地","forest"], ["鹿群","forest","animal"], ["山岭","mountain"], ["矿脉","mountain","ore"],
  ["柿林","plain","fruit"], ["麦田","plain","crop"], ["锦鲤","shallow","fish"], ["海星","deep","starfish"],
  ["遗迹","plain"], ["灯塔","shallow"],
];
const w=202, h=209, left=142, top=70, scale=2;
atlas.width = (left+views.length*w+22)*scale;
atlas.height = (top+NATIONS.length*h+12)*scale;
const ctx=atlas.getContext("2d")!;
ctx.scale(scale,scale);
const renderer = new THREE.WebGLRenderer({alpha:true,antialias:true});
renderer.setSize(w*scale,h*scale,false);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const camera=new THREE.OrthographicCamera(-w/2,w/2,h/2,-h/2,.1,60);
camera.position.set(-13,17.13,13);
camera.lookAt(0,.13,0);
camera.zoom=129;
camera.updateProjectionMatrix();
const scene=new THREE.Scene();
const sun=new THREE.DirectionalLight("#ffefd5",1.95);
sun.position.set(-10,16,5);
sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-1,right:1,top:1,bottom:-1,near:.1,far:60});
sun.shadow.normalBias=.015;
sun.shadow.bias=-.00021;
const fill=new THREE.DirectionalLight("#e1ecfa",.65);
fill.position.set(8,6,-10);
scene.add(sun,fill,new THREE.AmbientLight("#fffaff",.62),new THREE.HemisphereLight("#edf3ff","#afb5c6",1.18));
const cap=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshStandardMaterial({flatShading:true}));
cap.position.y=-terrainCapOffset;
cap.receiveShadow=true;
const plinth=cap.clone();
plinth.material=cap.material.clone();
plinth.position.y=-.16;
plinth.scale.set(.984,.24,.984);
scene.add(cap,plinth);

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
    const pack=getTerrainAssets(nation.id);
    views.forEach(([name,terrain,kind],j)=>{
      const shell=pack.shells[terrain];
      cap.geometry=shell.cap; cap.material.color.set(shell.color);
      plinth.geometry=shell.plinth; plinth.material.color.set(shell.plinthColor);
      const meshes: THREE.Mesh[]=[];
      function add(data?:THREE.BufferGeometry){
        if(!data)return;
        const mesh=new THREE.Mesh(data,miniatureMaterial);
        mesh.castShadow=mesh.receiveShadow=true;
        scene.add(mesh);
        meshes.push(mesh);
      }
      add(pack.details[terrain]?.(simple,variant));
      if(kind)add(pack.resource(kind,simple));
      if(name==="遗迹") add(pack.ruin());
      if(name==="灯塔") add(pack.lighthouse());
      renderer.render(scene,camera);
      ctx.drawImage(renderer.domElement,left+j*w,y,w,h);
      for(const mesh of meshes){scene.remove(mesh);mesh.geometry.dispose();}
    });
  });
  download.href=atlas.toDataURL();
}
await document.fonts.load("700 21px Han");
addEventListener("change",draw);
draw();
