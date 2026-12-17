import { useFrame } from "@react-three/fiber";
import { portraitTexture, type FaceExpression } from "../nations/_shared/pawns/face";
import { hasCrew } from "../nations/_shared/pawns/fleet";
import { usePlaybackClock } from "./playbackClock";
import { memo, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import type { HeroId, Position, UnitType } from "../game/types";
import { miniatureMaterial } from "./miniature";
import { foreignTerritoryBrightness } from "./territoryMaterials";
import { makeGlowGeometry, silhouetteGlowProps, unitSilhouetteMask, writeSilhouette } from "./silhouetteGlow";
import { BOARD_UNIT_SCALE } from "./unitMetrics";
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
// Keep the label just in front of the feet or nearest wheel.
const landHealthAnchor: [number, number, number] = [-.126, 0, .126];
const heroHealthAnchor: [number, number, number] = [-.16, 0, .16];
const armoredCarHealthAnchor: [number, number, number] = [-.208, 0, .208];
const navalHealthOffsets: Partial<Record<UnitType, number>> = {
  raft: 0.24, dinghy: 0.19, pirate: 0.20, scout: 0.20, rammer: 0.22,
  bomber: 0.24, juggernaut: 0.26,
};

export function unitHealthAnchor(type: UnitType, heroId?: HeroId): [number, number, number] {
  // Follow the near diagonal so the number stays centered for either ship heading.
  const offset = navalHealthOffsets[type];
  const [x, y, z] = offset !== undefined ? [-offset, 0, offset]
    : type === "giant" ? armoredCarHealthAnchor : heroId ? heroHealthAnchor : landHealthAnchor;
  return [x * BOARD_UNIT_SCALE, y * BOARD_UNIT_SCALE, z * BOARD_UNIT_SCALE];
}

/** A named piece one row behind the pair may cover a face at
 * board zoom. Slide its plate along the screen horizontal, away from the pair. */
export function heroLabelShift(at: Position, pair?: Position) {
  if (!pair) return 0;
  const dx = at.x - pair.x, dy = at.y - pair.y;
  return dx - dy === 1 && Math.abs(dx + dy) === 1 ? .145 * (dx + dy) : 0;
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

type Faces = Record<FaceExpression, THREE.MeshStandardMaterial>;
const expressions = new Map<THREE.MeshStandardMaterial, Faces>();
const storyExpressions = new Map<THREE.MeshStandardMaterial, Faces>();
const alternatingExpressions = new Map<THREE.MeshStandardMaterial, Faces>();
function faceMaterials(base: THREE.MeshStandardMaterial, story: boolean, alternate = false) {
  const cache = alternate ? alternatingExpressions : story ? storyExpressions : expressions;
  let faces = cache.get(base);
  if (!faces) {
    const face = (expression: FaceExpression) => {
      const material = base.clone();
      // Even an exhausted pawn must read clearly during its brief last pose.
      if (expression === "defeated") material.color.copy(foregroundMaterial.color);
      material.map = portraitTexture(expression, story, alternate);
      return material;
    };
    faces = { open: face("open"), blink: face("blink"), defeated: face("defeated") };
    cache.set(base, faces);
  }
  return faces;
}

function phaseFor(id?: string) {
  let phase = 0;
  if (id) for (const c of id) phase = (phase*37+c.charCodeAt(0)*859) % 4663;
  return phase;
}

export const UnitModel = memo(function UnitModel({
  type,
  heroId,
  companionId,
  color,
  playerOwned,
  actionsSpent = false,
  foreignTerritory = false,
  getGeometry,
  blinkKey,
  defeatedAt,
  pose,
}: {
  type: UnitType;
  heroId?: HeroId;
  companionId?: HeroId;
  color: string;
  playerOwned: boolean;
  actionsSpent?: boolean;
  foreignTerritory?: boolean;
  blinkKey?: string;
  defeatedAt?: number;
  pose?: RefObject<THREE.Group | null>;
  getGeometry: (type: UnitType, facing?: UnitFacing, heroId?: HeroId, companionId?: HeroId) => UnitGeometry;
}) {
  const geometry = useMemo(() => getGeometry(type,"right",heroId,companionId), [type,getGeometry,heroId,companionId]);
  // Generate the opposite heading only if the piece actually turns. Uniform
  // paint, facial animation and the silhouette then share that same pose.
  const left = useMemo(() => {
    let sculpt: UnitGeometry | undefined;
    return () => sculpt ??= getGeometry(type,"left",heroId,companionId);
  }, [type,getGeometry,heroId,companionId]);
  const spent = playerOwned && actionsSpent;
  const onForeignGround = playerOwned && foreignTerritory;
  // Use the stronger of the two darkening treatments on a spent unit in foreign territory.
  const body = spent ? spentMaterial : onForeignGround ? foreignMaterial : foregroundMaterial;
  const mesh = useRef<THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>>(null);
  const enamel = useRef<THREE.Mesh>(null), outline = useRef<THREE.Mesh>(null);
  const faces = faceMaterials(body, !!heroId && hasCrew(type));
  const alternating = companionId === "oriha" && heroId === "myoukin" && hasCrew(type) && blinkKey
    ? faceMaterials(body,true,true) : undefined;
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
    const beat = (clock.time + phase) % 4663;
    mesh.current.material = defeatedAt !== undefined && clock.time >= defeatedAt ? faces.defeated :
      blinkKey && beat < 123 ? alternating?.blink ?? faces.blink :
      alternating && beat > 1850 && beat < 1973 ? alternating.open : faces.open;
  });
  const brightness = spent ? spentBrightness : onForeignGround ? foreignTerritoryBrightness : 1;
  return (
    <group dispose={null} scale={BOARD_UNIT_SCALE}>
      <mesh {...foregroundProps} ref={mesh} geometry={geometry.body} material={faces.open} castShadow receiveShadow />
      <mesh {...foregroundProps} ref={enamel} geometry={geometry.enamel} material={getGlaze(color, brightness)} castShadow receiveShadow />
      {playerOwned && !spent && <mesh {...outlineProps} ref={outline} name="unit-outline-glow" geometry={outlineGeometry(geometry)} />}
    </group>
  );
});
