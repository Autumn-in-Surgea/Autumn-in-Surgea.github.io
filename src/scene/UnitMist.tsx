import type { RefObject } from "react";
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { BufferGeometry, Group, Mesh, MeshBasicMaterial } from "three";
import { geometry } from "./models";
import { BOARD_UNIT_RENDER_ORDER } from "./unitModels";

const noPick = () => {};
// Fixed camera: ±X/±Z is screen-horizontal. The little banks open to
// either side without suggesting which way the unseen piece travelled.
const billows = [
  { side: -.13, y: .28, width: .31, height: .23, color: "#b4cddd" },
  { side: .15, y: .29, width: .29, height: .21, color: "#c2dcea" },
  { side: .03, y: .45, width: .28, height: .25, color: "#d5e7ef" },
  { side: -.09, y: .14, width: .29, height: .15, color: "#e4f3f8" },
  { side: .13, y: .15, width: .23, height: .14, color: "#f4fbff" },
];

export function UnitMist({ presence }: { presence: RefObject<number> }) {
  const root = useRef<Group>(null);
  useFrame(() => {
    const group = root.current;
    if (!group) return;
    const t = presence.current;
    group.visible = t > 0 && t < 1;
    if (!group.visible) return;
    const density = Math.sin(Math.PI * t);
    for (let i = 0; i < billows.length; i++) {
      const cloud = group.children[i] as Mesh<BufferGeometry, MeshBasicMaterial>;
      const { side, y, width, height } = billows[i];
      const spread = side * (.65 + t * 1.25);
      const size = .55 + .53 * density;
      cloud.position.set(spread, y * size + t * .1, spread);
      cloud.scale.set(width * size, height * size, width * size);
      cloud.material.opacity = .85 * density;
    }
  });
  return <group ref={root} visible={false} name="unit-mist">
    {billows.map(({ color }, i) => (
      <mesh key={color} geometry={geometry.sphere} raycast={noPick} renderOrder={BOARD_UNIT_RENDER_ORDER + 2 + i * .01}>
        <meshBasicMaterial color={color} transparent depthTest={false} depthWrite={false} toneMapped={false} />
      </mesh>
    ))}
  </group>;
}
