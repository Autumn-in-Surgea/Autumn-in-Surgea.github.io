import { useFrame } from "@react-three/fiber";
import type { RefObject } from "react";
import { Matrix4, PlaneGeometry, ShaderMaterial, Vector3, type Group, type InstancedMesh } from "three";
import type { Unit } from "../game/types";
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
      float falloff = 1.0 - smoothstep(0.12,1.0,length(radius));
      gl_FragColor = vec4(0.012,0.022,0.047,0.42 * falloff * density);
      #include <colorspace_fragment>
    }
  `,
});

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
export function useUnitShadow(batch: Batch, index: number, pose: RefObject<Group | null>, unit: Unit) {
  const paired = !!unit.companionId;
  const mounted = unit.type === "rider" || unit.type === "knight";
  const radius = pieceRadius(unit.type);
  const width = paired ? .47 : mounted ? .22 : radius;
  const depth = paired ? .235 : mounted ? .36 : unit.type === "giant" ? .39 : radius * .88;
  useFrame(() => {
    const mesh = batch.current, model = pose.current;
    if (index < 0 || !mesh || !model?.parent) return;
    const root = model.parent.position;
    const { x, y, z } = model.position;
    const lift = Math.min(1,Math.max(0,y)/.43);
    const size = model.visible ? model.scale.x : 0;
    const spread = BOARD_UNIT_SCALE * size * (1 + .15*lift);
    const alpha = Math.min(1,size) * (1 - .72*lift);
    // The pair stays screen-horizontal in both headings. Keep the shadow
    // flat on the travel path while the model rises and tilts above it.
    transform.makeRotationY(paired ? -Math.PI/4 : model.rotation.y)
      .scale(scale.set(width*spread,alpha,depth*spread))
      .setPosition(root.x+x,root.y-.035,root.z+z);
    mesh.setMatrixAt(index,transform);
    if (index === 0) mesh.instanceMatrix.needsUpdate = true;
  });
}
