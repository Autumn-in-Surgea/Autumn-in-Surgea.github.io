import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { GameState } from "../game/types";
import { getVisibleResource } from "../game/rules/engine";
import { miniatureMaterial } from "./miniature";
import { ShoreBuilder, type ShoreBatch } from "./shoreBatch";
import { terrainCapOffset, terrainHeight } from "./terrainElevation";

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
      p.y += mist*.135;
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
      vec3 shade = mix(vec3(.28,.426,.576),vec3(.73,.824,.90),mix(mist,grain,.52));
      shade += step(.63,mist)*.034;
      gl_FragColor = vec4(shade*(1.-.06*line),1.);
      #include <colorspace_fragment>
    }`,
});

type Marks = { position: number[]; uv: number[]; index: number[] };
function patch(): Marks { return { position: [], uv: [], index: [] }; }
function meshData(data: Marks, previous?: THREE.BufferGeometry) {
  // All bands have the same UVs and winding. Compare positions at the
  // storage precision before replacing an otherwise identical GPU buffer.
  const old = previous?.getAttribute("position").array;
  if (previous && old?.length === data.position.length &&
    data.position.every((value,i) => Math.fround(value) === old[i])) return previous;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(data.position,3));
  geometry.setAttribute("uv",new THREE.Float32BufferAttribute(data.uv,2));
  geometry.setIndex(data.index);
  return geometry;
}
function band(data: Marks, x: number, h: number, z: number, dx: number, dz: number, length: number, width: number) {
  const i = data.position.length / 3;
  for (const [a,b] of [[-1,0],[-1,1],[1,1],[1,0]]) {
    data.position.push(x+dz*length*a-dx*width*b,h,z-dx*length*a-dz*width*b);
    data.uv.push(a,b);
  }
  data.index.push(i,i+1,i+2,i,i+2,i+3);
}
const directions = [[0,1],[0,-1],[1,0],[-1,0]];
interface GroundMarks extends ShoreBatch {
  surf: THREE.BufferGeometry;
  shadows: THREE.BufferGeometry;
}
export function groundMarks(game: GameState, tileIds: readonly number[], visible: ReadonlySet<number>,
  previous?: GroundMarks): GroundMarks {
  const size = game.options.size, origin = (size-1)/2;
  const surf = patch(), shadows = patch(), shore = new ShoreBuilder(size,previous);
  for (const id of tileIds) {
    if (!visible.has(id)) continue;
    const t = game.tiles[id];
    const x = t.x-origin, z = t.y-origin, h = terrainHeight(t)+terrainCapOffset+.0035;
    if (t.terrain === "shallow" || t.terrain === "deep") {
      for (const [direction,[dx,dz]] of directions.entries()) {
        const tx = t.x+dx, tz = t.y+dz, next = tz*size+tx;
        if (tx<0 || tx>=size || tz<0 || tz>=size || !visible.has(next)) continue;
        const terrain = game.tiles[next].terrain;
        if (terrain === "shallow" || terrain === "deep") continue;
        if (!t.building && !t.lighthouse) {
          shore.add(t,game.tiles[next],direction,h);
        }
        band(surf,x+.485*dx,h,z+.485*dz,dx,dz,.47,.144);
      }
    }
    const sizeOfShadow = t.cityId || t.building ? .453 :
      t.terrain === "forest" || t.terrain === "mountain" ? .426 :
        t.lighthouse || t.ruin || getVisibleResource(game,t,0) ? .30 : 0;
    if (sizeOfShadow) {
      band(shadows,x+.024,h,z+sizeOfShadow-.028,0,1,sizeOfShadow,sizeOfShadow*2);
    }
  }
  return {
    ...shore.finish(),
    surf: meshData(surf,previous?.surf),
    shadows: meshData(shadows,previous?.shadows),
  };
}

const vertexShader = `
  varying vec2 st;
  varying vec2 world;
  void main(){
    st=uv;
    world=position.xz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;
const shadow = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, vertexShader,
  fragmentShader: `
    varying vec2 st;
    void main(){
      float d = length(vec2(st.x, st.y*2.-1.));
      gl_FragColor=vec4(.018,.046,.093,(1.-smoothstep(.34,1.,d))*.265);
      #include <colorspace_fragment>
    }
  `,
});

/** Two transparent draws for the current viewport. Keeps objects grounded
 * even on devices where the actual directional shadow map is disabled. */
export function BoardWeather({ game, tileIds, visible, reducedMotion }: {
  game: GameState; tileIds: readonly number[]; visible: ReadonlySet<number>; reducedMotion: boolean;
}) {
  const previous = useRef<GroundMarks | undefined>(undefined);
  const marks = useMemo(() => groundMarks(game,tileIds,visible,previous.current),[game,tileIds,visible]);
  useLayoutEffect(() => { previous.current = marks; },[marks]);
  const { surf, shadows, shore } = marks;
  useEffect(() => () => surf.dispose(),[surf]);
  useEffect(() => () => shadows.dispose(),[shadows]);
  useEffect(() => () => shore.dispose(),[shore]);
  const time = useRef({ t: { value: 0 } });
  useFrame((_, dt) => {
    if (!reducedMotion) time.current.t.value += Math.min(dt,.075);
  });
  return <>
    {shore.index?.count ? <mesh geometry={shore} material={miniatureMaterial} raycast={noPick} receiveShadow dispose={null} /> : null}
    <mesh geometry={shadows} material={shadow} raycast={noPick} dispose={null} renderOrder={-.2} />
    <mesh geometry={surf} raycast={noPick} renderOrder={-.1}>
      <shaderMaterial side={THREE.DoubleSide} forceSinglePass transparent depthWrite={false}
        uniforms={time.current} vertexShader={vertexShader}
        fragmentShader={`
          uniform float t;
          varying vec2 st;
          varying vec2 world;
          void main() {
            float phase = t*2. + 5.*(world.x + world.y);
            float y = st.y - .09*sin(phase) - .05*sin(phase*2.+t);
            float wash = 1.-smoothstep(.07,.76,y);
            float lip = 1.-smoothstep(.02,.125,abs(.54-y));
            float alpha = (.54*wash + lip*.49) * (1.-smoothstep(.78,1.,abs(st.x)));
            gl_FragColor = vec4(.75,1.,.98,alpha);
            #include <colorspace_fragment>
          }
        `} />
    </mesh>
  </>;
}
