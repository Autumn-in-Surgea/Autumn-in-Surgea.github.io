import { useFrame } from "@react-three/fiber";
import type { RefObject } from "react";
import { Matrix4, PlaneGeometry, ShaderMaterial, Vector3, type Group, type InstancedMesh } from "three";
import type { Unit } from "../game/types";
import { isVessel } from "../nations/_shared/pawns/fleet";
import { BOARD_UNIT_SCALE, pieceRadius } from "./unitMetrics";

const plane = new PlaneGeometry(2,2).rotateX(-Math.PI/2);
const ignoreRaycast = () => {};
const shadow = new ShaderMaterial({
  // Draw on the board before selection rings and the foreground depth clear.
  transparent: true, depthWrite: false, depthTest: false, toneMapped: false,
  vertexShader: `
    varying vec2 radius;
    varying float density;
    void main() {
      radius = uv * 2.0 - 1.0;
      // A horizontal plane leaves the instance's Y scale free for opacity.
      density = instanceMatrix[1].y;
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.0);
    }
  `,
  fragmentShader: `
    varying vec2 radius;
    varying float density;
    void main() {
      if (density >= 2.0) {
        // A dark contact edge and two narrow, interrupted bow waves. Use
        // derivatives so the foam fades smoothly at distant zooms.
        vec2 p = radius;
        float r = length(p * vec2(1.07, 1.0));
        float edge = max(fwidth(r), 0.016);
        float contact = 1.0 - smoothstep(0.57, 0.94, r);
        float bow = smoothstep(0.19,0.45,p.y) * (1.0-smoothstep(0.77,0.89,p.y));
        float stern = smoothstep(0.5,0.71,-p.y) * (1.0-smoothstep(0.77,0.94,-p.y));
        float foam = (bow + 0.7 * stern) * (1.0-smoothstep(0.009,0.023+edge,abs(r-0.837)));
        foam *= min(1.0,0.043/edge);
        gl_FragColor = vec4(mix(vec3(0.01,0.12,0.19), vec3(0.87,1.0,0.97), foam),
          max(contact * 0.5, foam * 0.68) * (density - 2.0));
      } else {
        float falloff = 1.0 - smoothstep(0.12,1.0,length(radius));
        gl_FragColor = vec4(0.012,0.022,0.047,0.42 * falloff * density);
      }
      #include <colorspace_fragment>
    }
  `,
});

function hasWaterline(type: Unit["type"]) {
  return type === "juggernaut" || type === "bomber";
}

export function hasUnitShadow(type: Unit["type"]) {
  return !isVessel(type) || hasWaterline(type);
}

type Batch = RefObject<InstancedMesh | null>;

export function UnitShadows({ batch, count }: { batch: Batch; count: number }) {
  // Avoid re-allocating a buffer whenever one piece crosses the view edge.
  const capacity = 2 ** Math.ceil(Math.log2(Math.max(16,count)));
  return <instancedMesh ref={batch} name="unit-contact-shadows" args={[plane,shadow,capacity]}
    count={count} frustumCulled={false} raycast={ignoreRaycast} renderOrder={1.5} />;
}

const transform = new Matrix4(), scale = new Vector3();

// Subscribe after useUnitMotion so the same pose drives visibility, including
// reduced motion, recoil, lifting, death and brief crossings of the fog.
export function useUnitShadow(batch: Batch, index: number, pose: RefObject<Group | null>, unit: Unit, moored: boolean) {
  const paired = !!unit.companionId;
  const mounted = unit.type === "rider" || unit.type === "knight";
  const radius = pieceRadius(unit.type);
  const warship = hasWaterline(unit.type);
  const width = warship ? (unit.type === "juggernaut" ? .36 : .26) : paired ? .47 : mounted ? .22 : radius;
  const depth = warship ? .596 : paired ? .235 : mounted ? .36 : unit.type === "giant" ? .39 : radius * .88;
  useFrame(() => {
    const mesh = batch.current, model = pose.current;
    if (index < 0 || !mesh || !model?.parent) return;
    const root = model.parent.position;
    const { x, y, z } = model.position;
    const lift = Math.min(1,Math.max(0,y)/.43);
    const size = model.visible ? model.scale.x : 0;
    const spread = BOARD_UNIT_SCALE * size * (1 + .15*lift);
    const alpha = Math.min(1,size) * (1 - .72*lift);
    // Y scale is unused by the flat quad. Pack land opacity into [0,1]
    // and water into [2,3] so both fit the same instanced draw call.
    const density = warship ? 2 + alpha * (moored ? .34 : 1) : alpha;
    transform.makeRotationY(paired ? -Math.PI/4 : model.rotation.y)
      .scale(scale.set(width*spread,density,depth*spread))
      .setPosition(root.x+x,root.y-.035,root.z+z);
    // Compare at GPU precision, against the destination slot. A viewport
    // change can give a stationary unit a different slot in the batch.
    const buffer = mesh.instanceMatrix;
    for (let i = 0; i < 16; i++) {
      if (buffer.array[index*16+i] === Math.fround(transform.elements[i])) continue;
      mesh.setMatrixAt(index,transform);
      buffer.needsUpdate = true;
      break;
    }
  });
}
