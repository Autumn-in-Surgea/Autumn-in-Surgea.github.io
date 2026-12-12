import { useFrame } from "@react-three/fiber";
import { portraitTexture } from "../nations/_shared/pawns/face";
import { hasCrew } from "../nations/_shared/pawns/fleet";
import { usePlaybackClock } from "./playbackClock";
import { memo, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import type { HeroId, UnitType } from "../game/types";
import { miniatureMaterial } from "./miniature";
import { foreignTerritoryBrightness } from "./territoryMaterials";
import { makeGlowGeometry, silhouetteGlowProps, unitSilhouetteMask, writeSilhouette } from "./silhouetteGlow";
import { unitFacingYaw, type UnitFacing } from "./unitFacing";

const glazes = new Map<string, THREE.MeshStandardMaterial>();
const spentBrightness = 0.40;
// Both painted meshes of every unit make one shared screen-space occupancy mask.
const foregroundMaterial = writeSilhouette(miniatureMaterial.clone(), unitSilhouetteMask);
// Draw all pieces after board overlays, keeping depth testing between pieces.
// Keep hand-cut facets on the clothes and soft painted curves on the cheeks.
foregroundMaterial.flatShading = false;
foregroundMaterial.metalness = .018;
foregroundMaterial.roughness = .84;
foregroundMaterial.transparent = true;
foregroundMaterial.blending = THREE.NoBlending;

const spentMaterial = foregroundMaterial.clone();
const foreignMaterial = foregroundMaterial.clone();
spentMaterial.color.multiplyScalar(spentBrightness);
foreignMaterial.color.multiplyScalar(foreignTerritoryBrightness);

export const BOARD_UNIT_RENDER_ORDER = 5;
// Project the label onto the front rim of the plinth, clear of the hands.
const landHealthAnchor: [number, number, number] = [-0.109, 0.064, 0.109];
const heroHealthAnchor: [number, number, number] = [-0.152, 0.046, 0.152];
const armoredCarHealthAnchor: [number, number, number] = [-0.145, 0.09, 0.145];
const navalHealthOffsets: Partial<Record<UnitType, number>> = {
  raft: 0.24, dinghy: 0.19, pirate: 0.20, scout: 0.20, rammer: 0.22,
  bomber: 0.24, juggernaut: 0.26,
};

export function unitHealthAnchor(type: UnitType, heroId?: HeroId): [number, number, number] {
  if (type === "giant") return armoredCarHealthAnchor;
  // Follow the near diagonal so the number stays centered for either ship heading.
  const offset = navalHealthOffsets[type];
  if (offset !== undefined) return [-offset, 0, offset];
  return heroId ? heroHealthAnchor : landHealthAnchor;
}

const clearedFrame = new WeakMap<THREE.WebGLRenderer, number>();
const foregroundProps = {
  renderOrder: BOARD_UNIT_RENDER_ORDER,
  onBeforeRender(renderer: THREE.WebGLRenderer) {
    const frame = renderer.info.render.frame;
    if (clearedFrame.get(renderer) === frame) return;
    // The board fog and water can leave depth writes disabled.
    renderer.state.buffers.depth.setMask(true);
    renderer.clear(false, true, true);
    clearedFrame.set(renderer, frame);
  },
};

type UnitGeometry = { body: THREE.BufferGeometry; enamel: THREE.BufferGeometry };

const outlines = new WeakMap<UnitGeometry, THREE.InstancedBufferGeometry>();
const outlineProps = silhouetteGlowProps(unitSilhouetteMask, BOARD_UNIT_RENDER_ORDER + 1);

function outlineGeometry(geometry: UnitGeometry) {
  let shell = outlines.get(geometry);
  if (!shell) {
    shell = makeGlowGeometry(geometry.body, geometry.enamel);
    outlines.set(geometry, shell);
  }
  return shell;
}

function getGlaze(color: string, brightness: number) {
  const key = `${color}:${brightness}`;
  let glaze = glazes.get(key);
  if (!glaze) {
    glaze = foregroundMaterial.clone();
    glaze.color.set(color).multiplyScalar(brightness);
    glazes.set(key, glaze);
  }
  return glaze;
}

const expressions = new Map<THREE.MeshStandardMaterial, [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial]>();
const storyExpressions = new Map<THREE.MeshStandardMaterial, [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial]>();
function faceMaterials(base: THREE.MeshStandardMaterial, story: boolean) {
  const cache = story ? storyExpressions : expressions;
  let pair = cache.get(base);
  if (!pair) {
    pair = [base.clone(), base.clone()];
    pair[0].map = portraitTexture(false,story);
    pair[1].map = portraitTexture(true,story);
    cache.set(base,pair);
  }
  return pair;
}

function phaseFor(id?: string) {
  let phase = 0;
  if (id) for (const c of id) phase = (phase*37+c.charCodeAt(0)*859) % 4663;
  return phase;
}

export const UnitModel = memo(function UnitModel({
  type,
  heroId,
  color,
  playerOwned,
  actionsSpent = false,
  foreignTerritory = false,
  getGeometry,
  blinkKey,
  pose,
}: {
  type: UnitType;
  heroId?: HeroId;
  color: string;
  playerOwned: boolean;
  actionsSpent?: boolean;
  foreignTerritory?: boolean;
  blinkKey?: string;
  pose?: RefObject<THREE.Group | null>;
  getGeometry: (type: UnitType, facing?: UnitFacing, heroId?: HeroId) => UnitGeometry;
}) {
  const geometry = useMemo(() => getGeometry(type,"right",heroId), [type,getGeometry,heroId]);
  // Generate the opposite heading only if the piece actually turns. Uniform
  // paint, facial animation and the silhouette then share that same pose.
  const left = useMemo(() => {
    let sculpt: UnitGeometry | undefined;
    return () => sculpt ??= getGeometry(type,"left",heroId);
  }, [type,getGeometry,heroId]);
  const spent = playerOwned && actionsSpent;
  const onForeignGround = playerOwned && foreignTerritory;
  // Use the stronger of the two darkening treatments on a spent unit in foreign territory.
  const body = spent ? spentMaterial : onForeignGround ? foreignMaterial : foregroundMaterial;
  const mesh = useRef<THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>>(null);
  const enamel = useRef<THREE.Mesh>(null), outline = useRef<THREE.Mesh>(null);
  const [eyes,blink] = faceMaterials(body, !!heroId && hasCrew(type));
  const phase = phaseFor(blinkKey);
  const clock = usePlaybackClock();
  useFrame(() => {
    if (!mesh.current || !enamel.current) return;
    const sculpt = pose?.current?.rotation.y === unitFacingYaw.left ? left() : geometry;
    if (mesh.current.geometry !== sculpt.body) {
      mesh.current.geometry = sculpt.body;
      enamel.current.geometry = sculpt.enamel;
    }
    if (outline.current) outline.current.geometry = outlineGeometry(sculpt);
    const closed = blinkKey && (clock.time + phase) % 4663 < 123;
    mesh.current.material = closed ? blink : eyes;
  });
  const brightness = spent ? spentBrightness : onForeignGround ? foreignTerritoryBrightness : 1;
  return (
    <group dispose={null}>
      <mesh {...foregroundProps} ref={mesh} geometry={geometry.body} material={eyes} castShadow receiveShadow />
      <mesh {...foregroundProps} ref={enamel} geometry={geometry.enamel} material={getGlaze(color, brightness)} castShadow receiveShadow />
      {playerOwned && !spent && <mesh {...outlineProps} ref={outline} name="unit-outline-glow" geometry={outlineGeometry(geometry)} />}
    </group>
  );
});
