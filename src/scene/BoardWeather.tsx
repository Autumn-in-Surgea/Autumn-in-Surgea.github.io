import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { GameState } from "../game/types";
import { getVisibleResource } from "../game/rules/engine";
import { terrainCapOffset, terrainHeight } from "./terrainElevation";
import { BOARD_FACILITY_SCALE } from "./buildingVisualTier";
import { berthSide } from "./portLayout";
import { hasFieldSurface } from "./boardStyle";
import { sightBrightness } from "./territoryMaterials";

const noPick = () => {};
// The folds follow world coordinates across instance boundaries. Fog has a
// single height for picking, and never samples the terrain or objects below.
export const fogTile = new THREE.PlaneGeometry(1,1,5,5).rotateX(-Math.PI/2).translate(0,.015,0);
export const fogMaterial = new THREE.ShaderMaterial({
  vertexShader: `
    varying float mist;
    varying vec2 cell;
    void main(){
      vec4 p = instanceMatrix * vec4(position,1.);
      float a = sin(p.x*2.1 + cos(p.z*2.6)) + cos(p.z*3.7 + sin(p.x*2.4));
      float b = sin(p.x*1.34+p.z*.87) + cos(p.z*.96 - p.x*1.5);
      mist = .5 + .105*a + .14*b;
      p.y += mist*.023;
      cell = uv;
      gl_Position = projectionMatrix * modelViewMatrix * p;
    }`,
  fragmentShader: `
    varying float mist;
    varying vec2 cell;
    void main(){
      vec2 edge = abs(cell-.5);
      float line = smoothstep(.484,.5,max(edge.x,edge.y));
      float grain = floor(mist*9.)/9.;
      vec3 shade = mix(vec3(.59,.724,.70),vec3(.982,.927,.744),mix(mist,grain,.36));
      // Thin, paired wash lines and registration dots belong to the paper,
      // not to the terrain. Fade them before they get smaller than a pixel.
      float fade = 1. - smoothstep(.02,.05,fwidth(cell.x));
      float stroke = abs(abs(mist-.305)-.034)/max(fwidth(mist),.0001);
      float ink = 1. - smoothstep(.08,1.15,stroke);
      float pin = 1. - smoothstep(.01,.021,length(.5-edge));
      shade += step(.63,mist)*.018;
      gl_FragColor = vec4(shade*(1.-.032*line-fade*(.067*ink+.16*pin)),1.);
      #include <colorspace_fragment>
    }`,
});

type Marks = { position: number[]; uv: number[]; light: number[]; opacity:number[]; index: number[] };
function patch(): Marks { return { position: [], uv: [], light: [], opacity:[], index: [] }; }
function meshData(data: Marks, previous?: THREE.BufferGeometry) {
  // All bands have the same UVs and winding. Compare positions at the
  // storage precision before replacing an otherwise identical GPU buffer.
  const old = previous?.getAttribute("position").array;
  const oldOpacity = previous?.getAttribute("opacity").array;
  const oldLight = previous?.getAttribute("light").array;
  if (previous && old?.length === data.position.length &&
    data.opacity.every((value,i) => value === oldOpacity?.[i]) &&
    data.light.every((value,i) => value === oldLight?.[i]) &&
    data.position.every((value,i) => Math.fround(value) === old[i])) return previous;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(data.position,3));
  geometry.setAttribute("uv",new THREE.Float32BufferAttribute(data.uv,2));
  geometry.setAttribute("light",new THREE.Float32BufferAttribute(data.light,1));
  geometry.setAttribute("opacity",new THREE.Float32BufferAttribute(data.opacity,1));
  geometry.setIndex(data.index);
  return geometry;
}
function band(data: Marks, x: number, h: number, z: number, dx: number, dz: number, length: number, width: number, light: number, opacity=1) {
  const i = data.position.length / 3;
  for (const [a,b] of [[-1,0],[-1,1],[1,1],[1,0]]) {
    data.position.push(x+dz*length*a-dx*width*b,h,z-dx*length*a-dz*width*b);
    data.uv.push(a,b);
    data.light.push(light);
    data.opacity.push(Math.fround(opacity));
  }
  data.index.push(i,i+1,i+2,i,i+2,i+3);
}
const directions = [[0,1],[0,-1],[1,0],[-1,0]];
interface GroundMarks {
  surf: THREE.BufferGeometry;
  shadows: THREE.BufferGeometry;
}
export function groundMarks(game: GameState, tileIds: readonly number[], explored: ReadonlySet<number>,
  previous?: GroundMarks, sight?: ReadonlySet<number>): GroundMarks {
  const size = game.options.size, origin = (size-1)/2;
  const surf = patch(), shadows = patch();
  for (const id of tileIds) {
    if (!explored.has(id)) continue;
    const t = game.tiles[id];
    const light = sightBrightness(id, sight);
    const x = t.x-origin, z = t.y-origin, h = terrainHeight(t)+terrainCapOffset+.0035;
    if (t.terrain === "shallow" || t.terrain === "deep") {
      for (const [dx,dz] of directions) {
        const tx = t.x+dx, tz = t.y+dz, next = tz*size+tx;
        if (tx<0 || tx>=size || tz<0 || tz>=size || !explored.has(next)) continue;
        const terrain = game.tiles[next].terrain;
        if (terrain === "shallow" || terrain === "deep") continue;
        band(surf,x+.485*dx,h,z+.485*dz,dx,dz,.47,.085,light);
      }
    }
    // Keep the broad grounding under cities and terrain, but fit each small
    // illustration to its base so adjacent shadows never form a dark band.
    if (hasFieldSurface(game, t)) continue;
    if (t.building === "port") {
      // The central water stays open. Ground just the signal house on its piles.
      const quay = .27 * berthSide(game, t, explored);
      band(shadows,x+quay,h,z+quay+.14,0,1,.16,.32,light,.14);
      continue;
    }
    const sizeOfShadow = t.cityId ? .453 * BOARD_FACILITY_SCALE :
      t.terrain === "forest" || t.terrain === "mountain" ? .426 :
        t.building ? .281 * BOARD_FACILITY_SCALE : t.lighthouse || t.ruin ? .30 : getVisibleResource(game,t,0) ? .185 : 0;
    if (sizeOfShadow) {
      band(shadows,x+.024,h,z+sizeOfShadow-.028,0,1,sizeOfShadow,sizeOfShadow*2,light,t.cityId ? .23 : .05);
    }
  }
  return {
    surf: meshData(surf,previous?.surf),
    shadows: meshData(shadows,previous?.shadows),
  };
}

const vertexShader = `
  attribute float light;
  attribute float opacity;
  varying float density;
  varying float brightness;
  varying vec2 st;
  varying vec2 world;
  void main(){
    brightness=light;
    density=opacity;
    st=uv;
    world=position.xz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;
const shadow = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, vertexShader,
  fragmentShader: `
    varying float brightness;
    varying float density;
    varying vec2 st;
    void main(){
      float d = length(vec2(st.x, st.y*2.-1.));
      gl_FragColor=vec4(vec3(.038,.079,.075)*brightness,(1.-smoothstep(.24,1.,d))*density);
      #include <colorspace_fragment>
    }
  `,
});

const foam = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, vertexShader,
  fragmentShader: `
    varying float brightness;
    varying vec2 st;
    varying vec2 world;
    void main() {
      float phase = 5.*(world.x + world.y);
      float y = st.y - .09*sin(phase) - .05*sin(phase*2.);
      float wash = 1.-smoothstep(.07,.76,y);
      float lip = 1.-smoothstep(.02,.125,abs(.54-y));
      float alpha = (.54*wash + lip*.49) * (1.-smoothstep(.78,1.,abs(st.x)));
      gl_FragColor = vec4(vec3(.75,1.,.98)*brightness,alpha);
      #include <colorspace_fragment>
    }
  `,
});

/** Two transparent draws for the current viewport. Keeps objects grounded
 * even on devices where the actual directional shadow map is disabled. */
export function BoardWeather({ game, tileIds, explored, sight }: {
  game: GameState; tileIds: readonly number[]; explored: ReadonlySet<number>; sight?: ReadonlySet<number>;
}) {
  const previous = useRef<GroundMarks | undefined>(undefined);
  const marks = useMemo(() => groundMarks(game,tileIds,explored,previous.current,sight),[game,tileIds,explored,sight]);
  useLayoutEffect(() => { previous.current = marks; },[marks]);
  const { surf, shadows } = marks;
  useEffect(() => () => surf.dispose(),[surf]);
  useEffect(() => () => shadows.dispose(),[shadows]);
  return <>
    <mesh geometry={shadows} material={shadow} raycast={noPick} dispose={null} renderOrder={-.2} />
    <mesh geometry={surf} material={foam} raycast={noPick} dispose={null} renderOrder={-.1} />
  </>;
}
