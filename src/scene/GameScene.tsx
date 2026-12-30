import scrollBackground from "../assets/scroll.svg";
import {
  Component,
  createContext,
  useContext,
  useCallback,
  Suspense,
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode, Ref, RefObject } from "react";
import { Canvas, events, useFrame, useThree } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { factionForOwner } from "../nations/registry";
import { hasCrew } from "../nations/_shared/pawns/fleet";
import { getTerrainAssets } from "../nations/models";
import { boardColorForOwner, MODEL_SETS } from "./factionModels";
import { SceneQuality } from "./SceneQuality";
import {
  alignShadowTarget, boardFitZoom, mapCameraDirection, mapCameraOffset, openingFrame, openingScenery,
  shadowSpan, sunlightOffset, preferDistantModels, sceneryTileIds,
} from "./boardView";
import { Overview, planOverview } from "./Overview";
import { knownTerrainHeight, terrainCapOffset } from "./terrainElevation";
import { TerrainInlays } from "./TerrainInlays";
import { neighbourhood } from "./sceneryContinuity";
import { JoinedScenery } from "./JoinedScenery";
import { hasFieldSurface, quietSurface } from "./boardStyle";
import { heroCaption, labelBand, planQuietLabels, quietPixelsPerTile, showBoardHealth, type Plate, type ViewBand } from "./quietLabels";
import { getIndustryLevel } from "../game/rules/cityEconomy";
import { facilityTier, type RoadVisualTier } from "./buildingVisualTier";
import { TerritoryBorders } from "./TerritoryBorders";
import { CityTerritoryOutline } from "./CityTerritoryOutline";
import { ShippingLanes } from "./ShippingLanes";
import { renderTileScenery } from "./TileScenery";
import { PopulationFlights } from "./PopulationFlights";
import { populationFlightSeconds } from "./populationFlightMotion";
import { getPopulationFlights } from "../store/populationPlayback";
import { CitySiegeScenery } from "./CitySiegeScenery";
import { siegeStartsAt, visibleCitySieges } from "./citySiege";
import { buildTileTiers, type StructureChange } from "../store/structurePlayback";
import { BoardWeather, fogTile, fogMaterial } from "./BoardWeather";
import { BoardTideAtmosphere } from "./TideAtmosphere";
import { worldTide } from "../game/rules/tides";
import { paperSurface, paperSides } from "./atlas/paper";
import { BoardFrame, tilePlinth } from "./BoardFrame";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { bindBoardGestures, canHoverBoard, takeBoardTap } from "./boardGestures";
import type { BoardEditorMode, BoardEditorPointer } from "./boardGestures";
import type { City, GameEvent, GameState, Tile } from "../game/types";
import { getCityStats, getUnitsWithAvailableActions, getVisibleResource, isUnitVisible, UNITS } from "../game";
import { PlaybackContext, useBoardClock, usePlaybackClock } from "./playbackClock";
import { cannonLaunches, playSound } from "../ui/sound";
import { ShotEffect, projectileName } from "./ShotEffect";
import { carryStrikes, collapseDuration, hitFeedbackDuration, planEncounter } from "./combatMotion";
import type { CombatFrame, Strike } from "./combatMotion";
import { legEndsAt } from "./unitSight";
import { UnitMist } from "./UnitMist";
import { UnitShadows, useUnitShadow, hasUnitShadow } from "./UnitShadow";
import { unitAppearDuration, usePresentedUnits, useUnitMotion } from "./unitMotion";
import { getMapBadges, MapBadgeLayer, MapBadgePositions } from "./ActionBadges";
import type { MapBadgesProps, OpenBadge } from "./ActionBadges";
import { clampProgress, easeInOut, easeOut, getFreshEvents, unitDefeatedAt } from "./motion";
import type { PresentedUnit } from "./motion";
import { BOARD_UNIT_SCALE } from "./unitMetrics";
import { BOARD_UNIT_RENDER_ORDER, heroLabelShift, unitHealthAnchor } from "./unitModels";
import { SelectionHalo, SquareOutline } from "./boardHighlights";
import { OutsideSight, sightBrightness } from "./territoryMaterials";
import type { PlaybackStep } from "../store/actionPlayback";
import {
  boardNumberFontSize, cityNameplateAnchor, cityNameplateDetails, drawCityDetails, measureCityDetails,
  type CityNameplateDetails, type CityNameplateMotion,
} from "./cityNameplate";
import { cityMeterMotionMs, labelBounce, labelBounceMs, sampleCityNameplate } from "./labelMotion";
import { cityStatusMark, cityMarkWidth, drawCityStatusMark, type CityStatusMark } from "./cityStatusMark";
import { roadCuts, type RoadCuts } from "../game/story/roadCuts";

import {
  geometry,
  Piece,
  WorldModelLibrary,
  terrainHeight,
  UnitModel,
} from "./models";

export interface GameSceneProps {
  game: GameState;
  selectedTile: number | null;
  selectedUnit: string | null;
  reachable: number[];
  attackTargets: string[];
  cursorTile?: number | null;
  observing?: boolean;
  focusedTarget?: string | null;
  swapTargetTile?: number | null;
  onTileClick: (id: number) => void;
  onActionBadge?: OpenBadge;
  onResultReady?: () => void;
  playbackStep?: PlaybackStep | null;
  attachPlayback?: () => () => void;
  onPlaybackDone?: (id: number) => void;
  resetKey: number;
  reducedMotion?: boolean;
  replayRate?: 1 | 2;
  showCityDetails?: boolean;
  showResourceHints?: boolean;
  showVision?: boolean;
  tideFilter?: boolean;
  tidePaused?: boolean;
  /** Used by the local side-by-side atlas. */
  sceneryContinuity?: boolean;
  preview?: boolean;
  editor?: {
    mode: BoardEditorMode;
    onPointer: BoardEditorPointer;
    focus?: { tile: number };
    outline?: number[];
    invalid?: number;
  };
}

const mapViewAngles = new THREE.Spherical().setFromVector3(mapCameraOffset);
const panCoastSeconds = 0.125;

// The story map is much wider than the shadow frustum. Keep the sunlight
// parallel and move the frustum by whole tiles, so panning does not cause
// detail to swim or leave outlying capitals without shadows.
function BoardSun({ animated, drifting, tiles, game, selected, selectedUnit }: {
  animated: boolean; drifting: boolean; tiles: number[]; game: GameState;
  selected: number | null; selectedUnit: string | null;
}) {
  const sun = useRef<THREE.DirectionalLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  const center = useRef(new THREE.Vector3());
  const clock = usePlaybackClock();
  const still = useThree(state => state.frameloop === "demand");
  const refresh = useRef<{ until?: number; last: number }>({ last: -Infinity });
  useLayoutEffect(() => {
    refresh.current = { last: -Infinity };
  }, [game, tiles, selected, selectedUnit, animated, drifting, still]);
  useFrame(({ camera, size }) => {
    const light = sun.current;
    if (!light) return;
    const point = center.current.copy(camera.position);
    point.addScaledVector(mapCameraDirection, -point.y / mapCameraDirection.y);
    const view = light.shadow.camera;
    const span = shadowSpan(size.width, size.height, camera.zoom, view.right);
    alignShadowTarget(point, 2 * span / light.shadow.mapSize.x);
    const moved = !point.equals(target.position) || span !== view.right;
    const time = refresh.current;
    // Include the selection bounce and the settling frame after a replay.
    time.until ??= clock.time + (still ? 0 : 395);
    // Of the idle animations only floating units cast moving shadows. Always
    // capture the first settled pose, even if the clock stepped over the deadline.
    if (!moved && !animated && time.last >= time.until && (!drifting || clock.time - time.last < 140)) return;
    time.last = clock.time;
    light.shadow.needsUpdate = true;
    target.position.copy(point);
    light.position.copy(point).add(sunlightOffset);
    if (span !== view.right) {
      view.top = view.right = span;
      view.bottom = view.left = -span;
      view.updateProjectionMatrix();
    }
  });
  return <>
    <primitive object={target} />
    <directionalLight ref={sun} target={target} position={sunlightOffset} intensity={1.95} color="#ffefd5"
      castShadow shadow-autoUpdate={false} shadow-mapSize-width={1024} shadow-mapSize-height={1024}
      shadow-camera-near={.1} shadow-camera-far={68} shadow-bias={-.00021} shadow-normalBias={.015} />
  </>;
}

function CameraRig({
  game,
  resetKey,
  preview,
  selectedTile,
  cityPanel,
  playbackStep,
  reducedMotion,
  replayRate = 1,
  editor,
  boardShells,
  onReplayFocus,
  onDrag,
}: Pick<
  GameSceneProps,
  "game" | "resetKey" | "preview" | "selectedTile" | "playbackStep" | "reducedMotion" | "replayRate" | "editor"
> & { cityPanel: boolean; boardShells: RefObject<THREE.Group | null>; onReplayFocus: (id: number) => void; onDrag: () => void }) {
  const { camera, gl, size, invalidate } = useThree();
  const cameraControls = useRef<OrbitControls | null>(null);
  const seed = game.options.seed;
  const n = game.options.size;
  const automaticPan = useRef<{
    from: THREE.Vector3;
    to: THREE.Vector3;
    elapsed: number;
    duration: number;
    replayId?: number;
  } | null>(null);
  const panStep = useRef(new THREE.Vector3());
  const coastVelocity = useRef(new THREE.Vector3());
  const editorInput = useRef(editor);
  const isEditor = editor !== undefined;
  useLayoutEffect(() => {
    editorInput.current = editor;
    gl.domElement.style.cursor = editor?.mode === "paint" ? "crosshair" : editor?.mode === "city" ? "move" : "grab";
  }, [editor, gl]);
  const finishPan = useCallback(() => {
    const id = automaticPan.current?.replayId;
    automaticPan.current = null;
    if (id !== undefined) onReplayFocus(id);
  }, [onReplayFocus]);
  useLayoutEffect(() => {
    // Binding in render leaks listeners when React discards a render.
    const controls = new OrbitControls(camera);
    cameraControls.current = controls;
    controls.enableRotate = false;
    controls.minPolarAngle = controls.maxPolarAngle = mapViewAngles.phi;
    controls.minAzimuthAngle = controls.maxAzimuthAngle = mapViewAngles.theta;
    // Track the pointer directly. Apply the inertial tail only after release.
    controls.enableDamping = false;
    controls.screenSpacePanning = true;
    // Keep direct manipulation 1:1 on touchscreens. Give mouse drags a short extra reach.
    controls.panSpeed = 1.12;
    controls.zoomSpeed = 1.38;
    controls.zoomToCursor = true;
    controls.mouseButtons = {
      LEFT: THREE.MOUSE.PAN,
      MIDDLE: isEditor ? THREE.MOUSE.PAN : THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };
    controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
    controls.maxZoom = 226;
    const choosePanAction = (event: PointerEvent) => {
      controls.panSpeed = event.pointerType === "touch" || isEditor ? 1 : 1.12;
      if (event.pointerType === "touch") {
        const mode = editorInput.current?.mode;
        controls.touches.ONE = mode && mode !== "pan" ? null : THREE.TOUCH.PAN;
        return;
      }
      // OrbitControls swaps the rotate and pan bindings when a modifier is held.
      const action = event.ctrlKey || event.metaKey || event.shiftKey
        ? THREE.MOUSE.ROTATE
        : THREE.MOUSE.PAN;
      controls.mouseButtons.LEFT = controls.mouseButtons.RIGHT = action;
    };
    const canvas = gl.domElement;
    const right = new THREE.Vector3(), up = new THREE.Vector3();
    const pointer = new THREE.Vector2(), raycaster = new THREE.Raycaster();
    const hits: THREE.Intersection[] = [];
    function pickTile(event: PointerEvent) {
      const shells = boardShells.current;
      const { left, top, right, bottom, width, height } = canvas.getBoundingClientRect();
      if (!shells || event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom) return null;
      pointer.set((event.clientX - left) / width * 2 - 1, 1 - (event.clientY - top) / height * 2);
      camera.updateMatrixWorld();
      raycaster.setFromCamera(pointer, camera);
      hits.length = 0;
      raycaster.intersectObject(shells, true, hits);
      const hit = hits[0];
      if (hit?.instanceId === undefined) return null;
      const tiles = hit.object.userData.boardTiles as Tile[];
      return tiles[hit.instanceId]?.id ?? null;
    }
    const disconnectGestures = bindBoardGestures(canvas, onDrag, (vx, vy) => {
      if (!(camera instanceof THREE.OrthographicCamera) || !canvas.clientWidth || !canvas.clientHeight) return;
      const speedScale = Math.min(controls.panSpeed, 1650 / Math.hypot(vx, vy));
      const dx = vx * speedScale * (camera.right - camera.left) / (camera.zoom * canvas.clientWidth);
      const dy = vy * speedScale * (camera.top - camera.bottom) / (camera.zoom * canvas.clientHeight);
      right.setFromMatrixColumn(camera.matrix, 0);
      up.setFromMatrixColumn(camera.matrix, 1);
      coastVelocity.current.copy(right).multiplyScalar(-dx).addScaledVector(up, dy);
    }, isEditor ? {
      mode: () => editorInput.current?.mode ?? "pan",
      pick: pickTile,
      onPointer: (phase, tile) => {
        coastVelocity.current.set(0, 0, 0);
        editorInput.current?.onPointer(phase, tile);
      },
    } : undefined);
    const startCameraInput = () => {
      coastVelocity.current.set(0, 0, 0);
      finishPan();
    };
    const cameraChanged = () => {
      camera.updateMatrixWorld();
      invalidate();
    };
    canvas.addEventListener("pointerdown", choosePanAction, true);
    controls.addEventListener("start", startCameraInput);
    controls.addEventListener("change", cameraChanged);
    controls.connect(canvas);
    return () => {
      canvas.removeEventListener("pointerdown", choosePanAction, true);
      disconnectGestures();
      controls.removeEventListener("start", startCameraInput);
      controls.removeEventListener("change", cameraChanged);
      controls.dispose();
      cameraControls.current = null;
    };
  }, [camera, gl, n, onDrag, finishPan, isEditor, boardShells, invalidate]);
  useLayoutEffect(() => {
    const controls = cameraControls.current;
    if (!controls) return;
    const frame = openingFrame(game, size, !!preview || isEditor);
    automaticPan.current = null;
    coastVelocity.current.set(0, 0, 0);
    controls.target.copy(frame.target);
    camera.position.copy(frame.position);
    camera.zoom = frame.zoom;
    camera.updateProjectionMatrix();
    controls.update();
    camera.updateMatrixWorld();
    // A new seed or explicit reset reframes the map; actions preserve the user's camera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed, n, resetKey, preview, isEditor, camera, gl]);
  const editorFocus = editor?.focus;
  useLayoutEffect(() => {
    const controls = cameraControls.current;
    if (!controls || !editorFocus) return;
    const offset = (n - 1) / 2;
    const { tile } = editorFocus;
    automaticPan.current = null;
    coastVelocity.current.set(0, 0, 0);
    const destination = new THREE.Vector3(tile % n - offset, 0, Math.floor(tile / n) - offset);
    camera.position.add(destination).sub(controls.target);
    controls.target.copy(destination);
    camera.zoom = Math.max(camera.zoom, Math.min(108, size.width / 6.5, size.height / 4.8));
    camera.updateProjectionMatrix();
    controls.update();
    camera.updateMatrixWorld();
    // Selection and brush moves must not interrupt free panning after a jump.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editorFocus, n, camera]);
  useLayoutEffect(() => {
    const controls = cameraControls.current;
    if (controls) {
      const minimum = Math.max(5, 180 / n);
      const fit = boardFitZoom(size.width, size.height, n);
      controls.minZoom = (n > 48 || isEditor) && fit > 0 ? Math.min(minimum, fit) : minimum;
    }
    camera.updateProjectionMatrix();
  }, [camera, gl, n, size, onDrag, finishPan, isEditor]);
  const replayTile = playbackStep?.focusTile ?? null;
  const replayId = playbackStep?.id;
  useLayoutEffect(() => {
    if (replayTile === null || replayId === undefined) return;
    automaticPan.current = null;
    coastVelocity.current.set(0, 0, 0);
    const controls = cameraControls.current;
    if (!controls) {
      onReplayFocus(replayId);
      return;
    }
    const offset = (n - 1) / 2;
    const point = new THREE.Vector3(replayTile % n - offset, 0, Math.floor(replayTile / n) - offset);
    camera.updateMatrixWorld();
    const projected = panStep.current.copy(point).project(camera);
    if (Math.abs(projected.x) <= 0.76 && Math.abs(projected.y) <= 0.72) {
      onReplayFocus(replayId);
      return;
    }
    const from = controls.target.clone();
    automaticPan.current = {
      from,
      to: point,
      elapsed: 0,
      duration: Math.min(0.43, 0.16 + from.distanceTo(point) * 0.021),
      replayId,
    };
  }, [camera, n, resetKey, replayTile, replayId, onReplayFocus]);
  useEffect(() => {
    if (replayTile !== null) return;
    automaticPan.current = null;
    const controls = cameraControls.current;
    if (preview || isEditor || selectedTile === null || !controls) return;
    const offset = (n - 1) / 2;
    const point = new THREE.Vector3(
      (selectedTile % n) - offset,
      0.15,
      Math.floor(selectedTile / n) - offset,
    );
    camera.updateMatrixWorld();
    const projected = panStep.current.copy(point).project(camera);
    // The drawer takes up nearly half the height of a landscape phone.
    // Place a newly selected tile between both bars when it would be obscured.
    const shortScreen = size.height <= 480;
    // Measure the actual edges, including safe areas and a pending reward row.
    const hud = gl.domElement.closest(".is-playing");
    const top = (hud?.querySelector(".hud-statbar")?.getBoundingClientRect().bottom ?? size.top) - size.top;
    const drawer = hud?.querySelector(".hud-drawer-stack:has(.hud-selection[data-open=true])");
    const drawerTop = drawer ? drawer.getBoundingClientRect().top - size.top : size.height - (shortScreen ? 162 : 222);
    const bottom = drawerTop - (cityPanel ? 66 : 53);
    const lowerLimit = 1 - 2 * bottom / size.height;
    if (
      Math.abs(projected.x) > .84 ||
      projected.y > Math.min(.74, 1 - 2 * (top + 34) / size.height) || projected.y < lowerLimit
    ) {
      point.y = 0;
      if (camera instanceof THREE.OrthographicCamera && (size.height < 620 || (cityPanel && bottom < size.height / 2))) {
        const center = (top + drawerTop) / 2;
        // In landscape the upgrade badge sits higher than the plate extends
        // below the city. Give it room while keeping the stats above the bar.
        const aim = cityPanel && shortScreen ? Math.min(center + 16, drawerTop - 52) : center;
        const lift = size.height / 2 - aim;
        const step = Math.SQRT1_2 * lift / (mapCameraDirection.y * camera.zoom);
        point.x -= step;
        point.z += step;
      }
      const from = controls.target.clone();
      automaticPan.current = {
        from,
        to: point,
        elapsed: 0,
        duration: Math.min(0.245, 0.105 + from.distanceTo(point) * 0.016),
      };
      invalidate();
    }
  }, [selectedTile, cityPanel, preview, isEditor, n, camera, gl, replayTile, size.height, size.top, invalidate]);
  useFrame((_, delta) => {
    const controls = cameraControls.current;
    if (!controls) return;
    const step = Math.min(delta, 0.05);
    const pan = automaticPan.current;
    const velocity = coastVelocity.current;
    if (pan || reducedMotion) velocity.set(0, 0, 0);
    const coasting = velocity.lengthSq() * camera.zoom ** 2 > 14 ** 2;
    if (coasting) {
      const retention = Math.exp(-step / panCoastSeconds);
      const distance = panCoastSeconds * (1 - retention);
      camera.position.addScaledVector(velocity, distance);
      controls.target.addScaledVector(velocity, distance);
      velocity.multiplyScalar(retention);
    }
    if (pan) {
      const rate = pan.replayId === undefined ? 1 : replayRate;
      pan.elapsed = reducedMotion ? pan.duration : Math.min(pan.duration, pan.elapsed + Math.min(delta, .085) * rate);
      const progress = pan.elapsed / pan.duration;
      panStep.current.lerpVectors(pan.from, pan.to, easeInOut(progress));
      camera.position.add(panStep.current).sub(controls.target);
      controls.target.copy(panStep.current);
    }

    const bound = n * 0.7;
    const x = THREE.MathUtils.clamp(controls.target.x, -bound, bound);
    const z = THREE.MathUtils.clamp(controls.target.z, -bound, bound);
    const dy =
      THREE.MathUtils.clamp(controls.target.y, -3, 3) - controls.target.y;
    if (!pan && !coasting && x === controls.target.x && z === controls.target.z && dy === 0) return;
    camera.position.x += x - controls.target.x;
    camera.position.y += dy;
    camera.position.z += z - controls.target.z;
    controls.target.set(x, controls.target.y + dy, z);
    camera.updateMatrixWorld();
    if (pan && pan.elapsed === pan.duration) finishPan();
  }, -1);
  return null;
}

const defaultLabelStyle = {
  font: '"Source Han Serif SC", "Songti SC", serif',
  size: 14,
};
const MapLabelStyle = createContext(defaultLabelStyle);
type LabelKind = "city" | "health" | "feedback";
const labelOrder: Record<LabelKind, number> = { city: 9, health: 10, feedback: 11 };
// Board labels are painted at this texture resolution per world-space tile.
const labelPixelsPerTile = 246;
const labelFontSize = { city: 36, health: boardNumberFontSize };
const ignoreLabelRaycast = () => {};

// Keep the fine strokes of small labels while still filtering minified
// glyphs during a pan. This is one shared sprite shader for all plaques.
function labelSampling(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>",
    "diffuseColor *= texture2D(map, vMapUv, -0.72);");
}

interface LabelDetails {
  cityDetails?: CityNameplateDetails;
  cityBackgroundOpacity?: number;
  cityMark?: CityStatusMark;
  heroName?: string;
}

function paintLabel(
  texture: THREE.CanvasTexture,
  text: string,
  foreground: string,
  kind: LabelKind,
  style: typeof defaultLabelStyle,
  { cityDetails, cityBackgroundOpacity = .84, cityMark, heroName }: LabelDetails,
  cityMotion?: CityNameplateMotion,
) {
  const canvas = texture.image as HTMLCanvasElement;
  const ctx = canvas.getContext("2d")!;
  const size = kind === "feedback" ? style.size * 2 : labelFontSize[kind];
  const font = kind === "health" && !heroName ? `700 ${size}px Arial, sans-serif` : `600 ${size}px ${style.font}`;
  ctx.font = font;
  // Glyph bounds are relative to the active baseline. Measure with the drawing baseline.
  ctx.textBaseline = "alphabetic";
  const metrics = ctx.measureText(text);
  const padding = kind === "city" ? 22 : kind === "health" ? 16 : 18;
  const nameWidth = heroName ? Math.ceil(ctx.measureText(heroName).width) + 14 : 0;
  const markWidth = cityMarkWidth(cityMark);
  const titleWidth = Math.ceil(metrics.width) + padding + nameWidth + markWidth;
  const titleHeight = size + (kind === "city" ? 8 : 16);
  const detailRow = cityDetails && measureCityDetails(ctx, cityDetails, style.font);
  const titleInset = detailRow?.titleInset ?? 0;
  const width = Math.ceil(Math.max(titleWidth + titleInset, detailRow?.width ?? 0));
  const height = titleHeight + (detailRow?.height ?? 0);
  if (width !== canvas.width || height !== canvas.height) {
    // WebGL storage is fixed-size. Only resize for a different label width or row count.
    texture.dispose();
    canvas.width = width;
    canvas.height = height;
  } else ctx.clearRect(0, 0, width, height);
  if (heroName) {
    ctx.beginPath();
    ctx.roundRect(1.5, 1.5, width - 3, height - 3, 12);
    ctx.fillStyle = "#102c24f2";
    ctx.fill();
    ctx.strokeStyle = "#c9aa6c";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#ffe3a2";
    ctx.font = font;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(heroName, nameWidth / 2 + 2, height / 2 + 1);
  } else if (kind !== "health") {
    ctx.fillStyle = kind === "city"
      ? detailRow ? "#0b221b" : "#153a30"
      : "#f5f0e3f2";
    ctx.save();
    ctx.globalAlpha = kind === "city" ? cityBackgroundOpacity : 1;
    ctx.beginPath();
    ctx.roundRect(1, 1, canvas.width - 2, canvas.height - 2, kind === "city" ? 9 : 11);
    ctx.fill();
    ctx.restore();
  }
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const x = (canvas.width + nameWidth - markWidth - titleInset) / 2;
  const y = (titleHeight + metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2;
  if (kind === "health" || kind === "city") {
    ctx.lineJoin = "round";
    ctx.lineWidth = kind === "health" && !heroName ? 8 : 1.5;
    ctx.strokeStyle = kind === "health" ? "#182523" : "#0a211bbb";
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = foreground;
  ctx.fillText(text, x, y);
  if (cityMark) drawCityStatusMark(ctx, cityMark, x + metrics.width / 2 + 10, titleHeight);
  if (detailRow) drawCityDetails(ctx, detailRow, titleHeight, canvas.width, cityMotion);
  texture.needsUpdate = true;
}

function Label({
  text,
  color,
  kind,
  position,
  opacity = 1,
  materialRef,
  cityDetails,
  cityBackgroundOpacity,
  cityAnchor,
  heroName,
  cityMark,
  reducedMotion = false,
  minimumTextPixels,
  preserveLabelSize = false,
  hideUntilZoom,
  plate,
}: LabelDetails & {
  plate?: Plate;
  cityAnchor?: THREE.Vector2Like;
  text: string;
  color: string;
  kind: LabelKind;
  position: [number, number, number];
  opacity?: number;
  materialRef?: Ref<THREE.SpriteMaterial>;
  reducedMotion?: boolean;
  minimumTextPixels?: number;
  preserveLabelSize?: boolean;
  hideUntilZoom?: number;
}) {
  const style = useContext(MapLabelStyle);
  const showDetails = !!cityDetails;
  const { development = 0, needed = 0, units = 0, income = 0 } = cityDetails ?? {};
  const [texture] = useState(() => {
    const canvasTexture = new THREE.CanvasTexture(document.createElement("canvas"));
    canvasTexture.colorSpace = THREE.SRGBColorSpace;
    return canvasTexture;
  });
  useEffect(() => () => texture.dispose(), [texture]);
  const sprite = useRef<THREE.Sprite>(null);
  const initialAnchor = useRef<THREE.Vector2Tuple>(cityAnchor ? [cityAnchor.x, cityAnchor.y] : [.5, .5]);
  const clock = usePlaybackClock();
  const previous = useRef({ text, details: cityDetails });
  const painted = useRef(cityDetails);
  const motion = useRef<{
    since: number;
    nextPaint: number;
    city?: { from: CityNameplateDetails; to: CityNameplateDetails };
  } | null>(null);
  const pixelsPerUnit = kind === "feedback" ? 2 : plate ? quietPixelsPerTile : labelPixelsPerTile;
  const originY = position[1];
  const labelScale = useRef(1 / pixelsPerUnit);
  function draw(details?: CityNameplateDetails, cityMotion?: CityNameplateMotion) {
    if (!sprite.current) return;
    paintLabel(texture, text, color, kind, style, { cityDetails: details, cityBackgroundOpacity, heroName, cityMark }, cityMotion);
    painted.current = details;
    sprite.current.scale.set(texture.image.width * labelScale.current, texture.image.height * labelScale.current, 1);
  }
  useLayoutEffect(() => {
    const next = showDetails ? { development, needed, units, income } : undefined;
    const last = previous.current;
    previous.current = { text, details: next };
    const from = painted.current;
    const change = next && last.details &&
      (development !== last.details.development || needed !== last.details.needed || units !== last.details.units ||
        income !== last.details.income);
    if (!reducedMotion && from && next && change) {
      motion.current = { since: clock.time, nextPaint: clock.time, city: { from, to: next } };
      return;
    }
    motion.current = !reducedMotion && kind === "health" && text !== last.text
      ? { since: clock.time, nextPaint: clock.time }
      : null;
    draw(next);
    if (sprite.current && kind === "health") {
      sprite.current.position.y = originY;
      sprite.current.material.opacity = opacity;
    }
  }, [texture, style, text, color, kind, showDetails, development, needed, units, income, reducedMotion, clock, originY, opacity,
    cityBackgroundOpacity, heroName, cityMark, pixelsPerUnit]);
  const placed = useRef(false);
  useFrame(({ camera, size }, delta) => {
    if (!plate && cityAnchor && sprite.current)
      sprite.current.center.lerp(cityAnchor, reducedMotion ? 1 : 1 - Math.exp(-32 * delta));
    if (minimumTextPixels && sprite.current && camera instanceof THREE.OrthographicCamera && size.height > 0 && camera.zoom > 0) {
      // On small editor overviews only the capitals and current selection fit.
      sprite.current.visible = !plate?.hidden && (!hideUntilZoom || camera.zoom >= hideUntilZoom);
      const worldPerPixel = (camera.top - camera.bottom) / (camera.zoom * size.height);
      // In overview let labels shrink with the board. Editor names remain readable.
      const minimum = minimumTextPixels * (preserveLabelSize ? 1 : Math.min(1, camera.zoom / 60));
      const fontSize = labelFontSize[kind === "feedback" ? "city" : kind];
      const scale = Math.max(1 / pixelsPerUnit, worldPerPixel * minimum / fontSize);
      labelScale.current = scale;
      sprite.current.scale.set(texture.image.width * scale, texture.image.height * scale, 1);
      if (plate) {
        const c = sprite.current.center;
        const speed = reducedMotion || !placed.current ? 1 : 1 - Math.exp(-34 * delta);
        c.x += (.5 - plate.x / sprite.current.scale.x - c.x) * speed;
        c.y += (.5 + plate.y / sprite.current.scale.y - c.y) * speed;
      } else if (placed.current && !cityAnchor) sprite.current.center.set(.5, .5);
      placed.current = !!plate;
    }
    const active = motion.current;
    if (!active || !sprite.current) return;
    const progress = clampProgress((clock.time - active.since) / (active.city ? cityMeterMotionMs : labelBounceMs));
    const pulse = labelBounce(progress);
    if (active.city) {
      if (clock.time < active.nextPaint && progress < 1) return;
      active.nextPaint = clock.time + 32;
      const { from, to } = active.city;
      draw(sampleCityNameplate(from, to, progress), { previous: from, target: to, pulse });
    } else {
      sprite.current.scale.set(
        texture.image.width * labelScale.current * (1 + pulse * 0.16),
        texture.image.height * labelScale.current * (1 + pulse * 0.26), 1,
      );
      sprite.current.position.y = originY + pulse * 0.05;
      if (text === "0") sprite.current.material.opacity = opacity * (1 - easeInOut((progress - 0.38) / 0.62));
    }
    if (progress === 1) motion.current = null;
  });
  return (
    <sprite
      ref={sprite}
      name={`board-label-${kind}`}
      position={position}
      center={initialAnchor.current}
      renderOrder={labelOrder[kind]}
      raycast={ignoreLabelRaycast}
    >
      <spriteMaterial
        ref={materialRef}
        map={texture}
        onBeforeCompile={labelSampling}
        transparent
        toneMapped={false}
        depthWrite={false}
        depthTest={false}
        opacity={opacity}
      />
    </sprite>
  );
}

const fogShell = { cap: fogTile, plinth: tilePlinth, color: "#9db0ca", plinthColor: "#c4caba" };
const boardShell = (tile: Tile, known: boolean) =>
  known ? getTerrainAssets(tile.terrainVariant).shells[tile.terrain] : fogShell;

interface ShellBatch {
  cap: THREE.BufferGeometry;
  plinth: THREE.BufferGeometry;
  tiles: Tile[];
  fields?: Set<number>;
}

// Cull offscreen patches on large boards and share two draws per shell geometry pair.
const BoardTiles = memo(function BoardTiles({ game, explored, ...props }: {
  game: GameState;
  ground?: Uint8Array;
  explored: Set<number>;
  sight?: ReadonlySet<number>;
  offset: number;
  onClick: (id: number) => void;
  onHover: (id: number | null) => void;
}) {
  const size = game.options.size;
  const patches = useMemo(() => {
    const span = size <= 24 ? size : 8;
    const across = Math.ceil(size / span);
    const groups = Array.from({ length: across * across }, () => new Map<string, ShellBatch>());
    for (const tile of game.tiles) {
      const group = groups[Math.floor(tile.y / span) * across + Math.floor(tile.x / span)];
      const { cap, plinth } = boardShell(tile, explored.has(tile.id));
      const key = `${cap.id}:${plinth.id}`;
      let batch = group.get(key);
      if (!batch) {
        batch = { cap, plinth, tiles: [] };
        group.set(key, batch);
      }
      batch.tiles.push(tile);
      if (explored.has(tile.id) && hasFieldSurface(game, tile))
        (batch.fields ??= new Set()).add(tile.id);
    }
    return groups;
  }, [game.tiles, game.players[0].technologies, explored, size]);
  return <>{patches.flatMap((batches, index) => [...batches].map(([key, batch]) =>
    <BoardPatch key={`${index}:${key}`} {...batch} explored={explored} {...props} />
  ))}</>;
});

function BoardPatch({ tiles, cap, plinth, fields, explored, sight, offset, onClick, onHover, ground }: ShellBatch & {
  ground?: Uint8Array;
  explored: Set<number>;
  sight?: ReadonlySet<number>;
  offset: number;
  onClick: (id: number) => void;
  onHover: (id: number | null) => void;
}) {
  const baseRef = useRef<THREE.InstancedMesh>(null);
  const topRef = useRef<THREE.InstancedMesh>(null);
  // An instance has four possible shared sides. The cap is otherwise
  // identical across patches, so never put per-patch data on the prototype.
  const surfaceMesh = useMemo(() => {
    if (cap === fogTile) return cap;
    const copy = cap.clone();
    copy.setAttribute("joins", new THREE.InstancedBufferAttribute(new Uint8Array(tiles.length), 1));
    return copy;
  }, [cap, tiles.length]);
  useEffect(() => () => { if (surfaceMesh !== fogTile) surfaceMesh.dispose(); }, [surfaceMesh]);
  useLayoutEffect(() => {
    const joins = surfaceMesh.getAttribute("joins");
    if (!joins) return;
    for (let i = 0; i < tiles.length; ++i) joins.setX(i, ground?.[tiles[i].id] ?? 0);
    joins.needsUpdate = true;
  }, [surfaceMesh, tiles, ground]);
  const lastLayout = useRef<{
    tiles: Tile[]; fields?: Set<number>; explored: Set<number>; sight?: ReadonlySet<number>; offset: number;
    base: THREE.InstancedMesh; top: THREE.InstancedMesh;
  } | null>(null);
  useLayoutEffect(() => {
    const base = baseRef.current, top = topRef.current;
    if (!base || !top) return;
    const last = lastLayout.current;
    const previous = last && last.base === base && last.top === top && last.offset === offset ? last : null;
    lastLayout.current = { tiles, fields, explored, sight, offset, base, top };
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    let moved = false, recolored = false;
    tiles.forEach((tile, i) => {
      const known = explored.has(tile.id);
      const surface = knownTerrainHeight(tile, known);
      const old = previous?.tiles[i];
      const wasKnown = !!old && !!previous?.explored.has(old.id);
      if (!old || old.id !== tile.id || knownTerrainHeight(old, wasKnown) !== surface) {
        const x = tile.x - offset, z = tile.y - offset;
        matrix.makeScale(0.984, surface + 0.30, 0.984).setPosition(x, (surface - 0.33) / 2, z);
        base.setMatrixAt(i, matrix);
        matrix.makeTranslation(x, surface, z);
        top.setMatrixAt(i, matrix);
        moved = true;
      }
      const light = known ? sightBrightness(tile.id, sight) : 1;
      const wasLight = wasKnown ? sightBrightness(old.id, previous?.sight) : 1;
      const field = !!fields?.has(tile.id);
      if (!old || old.id !== tile.id || field !== !!previous?.fields?.has(old.id) ||
        known !== wasKnown || light !== wasLight ||
        (known && (old.terrain !== tile.terrain || old.terrainVariant !== tile.terrainVariant))) {
        const fleck = ((tile.x * 73 + tile.y * 129 + tile.x * tile.y * 17) % 19) - 9;
        const brightness = light * (known ? 1 + fleck * .0015 : 1);
        const shell = boardShell(tile, known);
        base.setColorAt(i, color.set(shell.plinthColor).multiplyScalar(brightness));
        top.setColorAt(i, color.set(known && field ? quietSurface(tile, true) : shell.color).multiplyScalar(brightness));
        recolored = true;
      }
    });
    for (const mesh of [base, top]) {
      if (moved) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
      }
      if (recolored && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }, [tiles, fields, explored, sight, offset]);
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta < 6 && e.instanceId !== undefined)
      onClick(tiles[e.instanceId].id);
  };
  const hover = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (e.instanceId !== undefined) onHover(tiles[e.instanceId].id);
    glCursor("pointer");
  };
  const pickData = { boardTiles: tiles };
  return (
    <>
      <instancedMesh
        ref={baseRef}
        args={[plinth, paperSides, tiles.length]}
        userData={pickData}
        receiveShadow
        onClick={click}
        onPointerMove={hover}
        onPointerOut={() => onHover(null)}
      />
      <instancedMesh
        ref={topRef}
        args={[surfaceMesh, cap === fogTile ? fogMaterial : paperSurface, tiles.length]}
        userData={pickData}
        receiveShadow
        onClick={click}
        onPointerMove={hover}
        onPointerOut={() => {
          onHover(null);
          glCursor("grab");
        }}
      />
    </>
  );
}

// One immutable frame for all visible squares. Passing a full board through
// every scenery layer makes the development renderer diff it for each tile.
const TileFrame = createContext<GameState | null>(null);

const TileView = memo(function TileView({
  tile,
  cuts,
  knownTiles,
  selected,
  pressAt,
  reachable,
  targeted,
  onClick,
  offset,
  simple,
  reducedMotion,
  showCityNames,
  showCityDetails,
  cityAnchor,
  editor,
  checkResourceAvailability,
  openField,
  showResourceHints,
  dimmed,
  plate,
  occupied,
  city,
  siegeStart,
  roadTier,
  change,
  issuedAt,
  hovered,
  onHover,
}: {
  tile: Tile;
  cuts?: RoadCuts;
  knownTiles: ReadonlySet<number>;
  selected: boolean;
  pressAt?: number;
  reachable: boolean;
  targeted: boolean;
  onClick: (id: number) => void;
  offset: number;
  simple: boolean;
  reducedMotion: boolean;
  showCityNames: boolean;
  showCityDetails: boolean;
  cityAnchor?: THREE.Vector2Like;
  editor: boolean;
  checkResourceAvailability: boolean;
  openField?: boolean;
  showResourceHints: boolean;
  dimmed: boolean;
  plate?: Plate;
  occupied: boolean;
  city?: City;
  siegeStart?: number;
  roadTier: RoadVisualTier;
  change?: StructureChange;
  issuedAt: number;
  hovered: boolean;
  onHover: (id: number | null) => void;
}) {
  const game = useContext(TileFrame)!;
  const explored = knownTiles.has(tile.id);
  const surface = knownTerrainHeight(tile, explored);
  const cityLabelOffset = city && city.owner !== null && city.level >= 5 ? 0.34 : 0.27;
  const cityLabel = useMemo(() => {
    if (!explored || !city || city.owner === null || !showCityNames || editor) return;
    const detailed = city.owner === 0 && showCityDetails;
    const stats = getCityStats(game, city, cuts);
    return {
      details: detailed ? cityNameplateDetails(stats) : undefined,
      mark: cityStatusMark(stats, city.owner === 0, siegeStart !== undefined),
    };
  }, [city, game, cuts, editor, explored, siegeStart, showCityDetails, showCityNames]);
  const click = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta < 6) onClick(tile.id);
  };
  const enter = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    onHover(tile.id);
    glCursor("pointer");
  };
  const leave = () => {
    onHover(null);
    glCursor("grab");
  };
  const industryLevel = explored ? getIndustryLevel(game, tile) : undefined;
  const scenery = explored && renderTileScenery({
    game, tile, occupied, city, roadTier, tier: facilityTier(roadTier, industryLevel), knownTiles, simple, checkResourceAvailability,
    showResourceHints: showResourceHints && !dimmed, openField, change, pressAt, issuedAt,
    surfaceY: surface + terrainCapOffset, reducedMotion,
  });
  return (
    <group
      position={[tile.x - offset, 0, tile.y - offset]}
      onClick={click}
      onPointerOver={enter}
      onPointerOut={leave}
    >
      {explored && (
        <group position={[0, surface + terrainCapOffset, 0]}>
          <OutsideSight.Provider value={dimmed}>
            {city ? <CitySiegeScenery startsAt={siegeStart} tileId={tile.id} reducedMotion={reducedMotion}>
              {scenery}
            </CitySiegeScenery> : scenery}
          </OutsideSight.Provider>
          {showCityNames && city?.name && (
            <Label
              kind="city"
              text={editor && selected && !simple ? `${city.name} · ${city.level} 级` : city.name}
              color={editor && selected ? "#ffdb85" : "#fff9e6"}
              cityBackgroundOpacity={editor ? .86 : .84}
              cityAnchor={cityAnchor}
              plate={plate}
              cityDetails={cityLabel?.details}
              cityMark={cityLabel?.mark}
              reducedMotion={reducedMotion}
              minimumTextPixels={plate ? 12 : !editor || (selected && !simple) ? 13 : 8}
              preserveLabelSize={editor}
              hideUntilZoom={editor && !selected && city.capitalOf === null ? 7 : undefined}
              // Keep the plate centered just in front of the city.
              position={plate ? [0,0,0] : [-cityLabelOffset, 0.04, cityLabelOffset]}
            />
          )}
        </group>
      )}
      {(selected || targeted || reachable || hovered) && (
        <SquareOutline
          reducedMotion={reducedMotion}
          kind={targeted ? "target" : selected ? "selection" : reachable ? "reachable" : "hover"}
          height={surface + 0.06}
        />
      )}
    </group>
  );
});

function glCursor(cursor: string) {
  const canvas = document.querySelector(
    ".game-scene canvas",
  ) as HTMLCanvasElement | null;
  if (canvas) canvas.style.cursor = cursor;
}

// The panel reads the resolved rules immediately. On the board the HP number
// changes on contact, even when several AI hits arrived in a single snapshot.
function UnitHealth({ record, reducedMotion, shift, plate }: { record: PresentedUnit; reducedMotion: boolean; shift: number; plate?: Plate }) {
  const { unit, cue } = record;
  const playback = usePlaybackClock();
  const hits = cue.impacts;
  const [phase, setPhase] = useState({ serial: cue.serial, landed: 0 });
  const previousPhase = useRef(phase);
  useFrame(() => {
    if (reducedMotion || !hits?.length) return;
    let landed = 0;
    while (landed < hits.length && cue.issuedAt + hits[landed].impact * 1000 <= playback.time) landed++;
    if (previousPhase.current.serial === cue.serial && previousPhase.current.landed === landed) return;
    previousPhase.current = { serial: cue.serial, landed };
    setPhase(previousPhase.current);
  });
  const landed = phase.serial === cue.serial ? phase.landed : 0;
  let hp = unit.hp;
  if (hits?.length && !reducedMotion) {
    const pending = hits.slice(landed);
    if (cue.dying) {
      hp = landed >= hits.length ? 0
        : Math.max(1, (cue.initialHp ?? hp) - hits.slice(0, landed).reduce((sum, hit) => sum + hit.damage, 0));
    } else {
      hp = Math.min(unit.maxHp, hp + pending.reduce((sum, hit) => sum + hit.damage, 0));
    }
  } else if (cue.dying) return null;
  if (!cue.dying && !showBoardHealth(unit, hp)) return null;
  const [x,y,z] = unitHealthAnchor(unit.type, unit.heroId);
  return (
    <Label
      kind="health"
      minimumTextPixels={plate ? 11 : 12}
      plate={plate}
      text={cue.dying && hp === 0 && !hasCrew(unit.type) ? ">_<" : String(hp)}
      heroName={!plate || plate.expanded ? heroCaption(unit) : undefined}
      color={hp <= unit.maxHp * 0.4 ? "#ffc6ae" : "#fff9e8"}
      position={plate ? [0,0,0] : [x+shift,y,z+shift]}
      reducedMotion={reducedMotion}
    />
  );
}

function AnimatedUnit({
  record,
  shadows,
  shadowIndex,
  game,
  offset,
  selected,
  targeted,
  labelShift,
  observing,
  plate,
  actionsSpent,
  onClick,
  reducedMotion,
  onFinish,
}: {
  record: PresentedUnit;
  shadows: RefObject<THREE.InstancedMesh | null>;
  shadowIndex: number;
  game: GameState;
  offset: number;
  selected: boolean;
  targeted: boolean;
  observing?: boolean;
  labelShift: number;
  plate?: Plate;
  actionsSpent: boolean;
  onClick: (id: number) => void;
  reducedMotion: boolean;
  onFinish: (id: string, serial: number) => void;
}) {
  const { unit, cue } = record;
  const { root, model, label, initial, presence } = useUnitMotion(
    record,
    game,
    offset,
    reducedMotion,
    onFinish,
    selected,
  );
  const tile = game.tiles[unit.y * game.options.size + unit.x];
  useUnitShadow(shadows, shadowIndex, model, unit, tile.building === "port");
  const color = boardColorForOwner(game.players, unit.owner);
  const { modelSet } = factionForOwner(game.players, unit.owner);
  const leaving = cue.journey?.at(-1)?.exited;
  return (
    <group
      ref={root}
      position={initial}
      onClick={leaving || cue.dying ? undefined : (event) => {
        event.stopPropagation();
        if (event.delta < 6) onClick(tile.id);
      }}
    >
      {(selected || targeted) && !cue.dying && !leaving && (
        <SelectionHalo kind={targeted && unit.owner !== 0 ? "target" : "selection"} reducedMotion={reducedMotion} />
      )}
      <group ref={model}>
        <UnitModel
          getGeometry={MODEL_SETS[modelSet].unit}
          pose={model}
          blinkKey={reducedMotion ? undefined : unit.id}
          defeatedAt={unitDefeatedAt(cue)}
          type={unit.type}
          heroId={unit.heroId}
          companionId={unit.companionId}
          color={color}
          playerOwned={unit.owner === 0}
          actionsSpent={actionsSpent}
        />
      </group>
      <group ref={label} visible={!observing}>
        {(cue.dying || showBoardHealth(unit)) &&
          <UnitHealth record={record} reducedMotion={reducedMotion} shift={labelShift} plate={plate} />}
      </group>
      {!reducedMotion && cue.journey?.some(leg => leg.entered || leg.exited) && <UnitMist presence={presence} />}
      {!observing && !cue.dying && unit.owner === 0 && !actionsSpent && (
        <Piece
          shape="sphere"
          position={[-0.12 * BOARD_UNIT_SCALE, 0.06 * BOARD_UNIT_SCALE, 0.24 * BOARD_UNIT_SCALE]}
          scale={[0.035, 0.035, 0.035]}
          color="#fff4c6"
        />
      )}
    </group>
  );
}

type SceneEffect = GameEvent & {
  strike?: Strike;
  issuedAt?: number;
  feedback?: "build" | "harvest" | "road" | "terrain";
};

function tileFeedbackFor(old: Tile, tile: Tile): SceneEffect["feedback"] {
  if (old.building !== tile.building && tile.building) return "build";
  if (!old.road && tile.road) return "road";
  if (old.terrain !== tile.terrain) return "terrain";
  if (old.resource && !tile.resource && !tile.building) return "harvest";
}

const feedbackDuration = (event: SceneEffect, reducedMotion: boolean) =>
  reducedMotion ? 0.65 : event.strike ? hitFeedbackDuration : event.feedback ? 0.85 : 1.05;

function EventEffect({
  event,
  offset,
  height,
  onDone,
  reducedMotion,
}: {
  event: SceneEffect;
  offset: number;
  height: number;
  onDone: () => void;
  reducedMotion: boolean;
}) {
  const playback = usePlaybackClock();
  const label = useRef<THREE.Group>(null);
  const ink = useRef<THREE.SpriteMaterial>(null);
  const ring = useRef<THREE.Mesh>(null);
  const start = useRef(playback.time);
  const done = useRef(false);
  const at = event.at!;
  const accent =
    event.type === "attack"
      ? "#914c3e"
      : event.type === "promotion"
        ? "#75618e"
        : event.type === "capture" || event.type === "upgrade"
          ? "#b59a55"
          : "#4d7162";
  const ringMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [accent],
  );
  useEffect(() => () => ringMaterial.dispose(), [ringMaterial]);
  const duration = feedbackDuration(event, reducedMotion);
  useFrame(({ camera, size, invalidate }) => {
    // Reduced motion still shows the briefly fading ring and its result.
    if (reducedMotion && !done.current) invalidate();
    const elapsed = event.strike && event.issuedAt !== undefined
      ? (playback.time - event.issuedAt) / 1000 - (reducedMotion ? 0 : event.strike.impact)
      : (playback.time - start.current) / 1000;
    if (ring.current) ring.current.visible = elapsed >= 0;
    if (label.current) label.current.visible = elapsed >= 0;
    if (elapsed < 0) return;
    const progress = Math.min(1, elapsed / duration);
    const arrival = easeOut(elapsed / 0.11);
    if (ink.current) {
      ink.current.opacity = reducedMotion
        ? 1
        : arrival * (1 - easeInOut((progress - 0.58) / 0.42));
    }
    if (label.current) {
      label.current.position.y = reducedMotion
        ? 0.82
        : 0.65 + easeOut(progress) * 0.42;
      const animationScale = reducedMotion ? 1 : 0.86 + arrival * 0.14 + labelBounce(elapsed / 0.36) * 0.22;
      // Transient feedback uses screen pixels inside this animated group.
      if (camera instanceof THREE.OrthographicCamera) {
        const worldPerPixel = (camera.top - camera.bottom) / (camera.zoom * size.height);
        label.current.scale.setScalar(animationScale * worldPerPixel);
      }
    }
    if (ring.current)
      ring.current.scale.setScalar(
        reducedMotion ? 1 : 0.72 + easeOut(progress) * 1.28,
      );
    ringMaterial.opacity = (1 - easeInOut(progress)) * (reducedMotion ? 0.4 : 0.7);
    if (progress === 1 && !done.current) {
      done.current = true;
      onDone();
    }
  });
  const text =
    event.type === "attack"
      ? [(!event.strike?.from || reducedMotion) && projectileName(event.strike?.projectile ?? event.strike?.splashWeapon), `−${event.damage ?? ""}`].filter(Boolean).join(" ")
      : event.type === "promotion"
        ? "晋升老兵 ↑"
        : event.type === "upgrade"
          ? "城市升级 ↑"
          : event.type === "capture"
            ? "已占领"
            : event.feedback === "build"
              ? "建成"
              : event.feedback === "harvest"
                ? "已采集"
                : event.feedback === "road"
                  ? "道路连通"
                  : "地形改变";
  return (
    <group position={[at.x - offset, height + 0.04, at.y - offset]}>
      <mesh
        ref={ring}
        geometry={geometry.ring}
        material={ringMaterial}
        visible={false}
        rotation={[-Math.PI / 2, 0, 0]}
        dispose={null}
      />
      <group ref={label} position={[0, 0.8, 0]} visible={false}>
        <Label
          kind="feedback"
          text={text}
          position={[0, 0, 0]}
          color={accent}
          materialRef={ink}
        />
      </group>
    </group>
  );
}

function FogReveal({
  game,
  explored,
  offset,
  reducedMotion,
}: {
  game: GameState;
  explored: Set<number>;
  offset: number;
  reducedMotion: boolean;
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const previous = useRef(explored);
  const playback = usePlaybackClock();
  const revealTime = useRef<number | null>(null);
  const fogMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#c7d9e6",
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    [],
  );
  useEffect(() => () => fogMaterial.dispose(), [fogMaterial]);
  useLayoutEffect(() => {
    const newly = [...explored]
      .filter((id) => !previous.current.has(id))
      .slice(0, 256);
    previous.current = explored;
    if (!mesh.current) return;
    if (reducedMotion) {
      revealTime.current = null;
      mesh.current.visible = false;
      return;
    }
    if (!newly.length) return;
    const transform = new THREE.Object3D();
    newly.forEach((id, i) => {
      const tile = game.tiles[id];
      transform.position.set(tile.x - offset, terrainHeight(tile) + terrainCapOffset + 0.13, tile.y - offset);
      transform.scale.set(0.99, 0.3, 0.99);
      transform.updateMatrix();
      mesh.current!.setMatrixAt(i, transform.matrix);
    });
    mesh.current.count = newly.length;
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.computeBoundingSphere();
    revealTime.current = playback.time;
    fogMaterial.opacity = 1;
    mesh.current.visible = true;
  }, [explored, fogMaterial, game.tiles, offset, playback, reducedMotion]);
  useFrame(() => {
    if (revealTime.current === null || !mesh.current) return;
    const progress = easeInOut((playback.time - revealTime.current) / 460);
    fogMaterial.opacity = 1 - progress;
    if (progress === 1) {
      revealTime.current = null;
      mesh.current.visible = false;
    }
  });
  return (
    <instancedMesh
      ref={mesh}
      args={[geometry.box, fogMaterial, 256]}
      visible={false}
      dispose={null}
    />
  );
}

function Effects({
  game,
  offset,
  visible,
  reducedMotion,
  combat,
  presented,
  onFeedbackEnds,
}: {
  game: GameState;
  offset: number;
  visible: Set<number>;
  reducedMotion: boolean;
  combat: { strikes: Strike[]; issuedAt: number };
  presented: readonly PresentedUnit[];
  onFeedbackEnds: (time: number) => void;
}) {
  const playback = usePlaybackClock();
  const previous = useRef(game);
  const [active, setActive] = useState<SceneEffect[]>([]);
  const visualId = useRef(-1);
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = game;
    if (before === game) return;
    if (
      before.options.seed !== game.options.seed ||
      before.options.size !== game.options.size ||
      game.round < before.round
    ) {
      setActive([]);
      return;
    }
    const fresh: SceneEffect[] = getFreshEvents(before, game).filter((event) => {
      if (!event.at || !visible.has(event.at.y * game.options.size + event.at.x)) return false;
      if (event.type !== "promotion") return event.type === "upgrade" || event.type === "capture";
      const unit = game.units.find((unit) => unit.id === event.unitId);
      return !!unit && isUnitVisible(game, unit, 0);
    });
    for (const strike of combat.strikes) {
      fresh.push({
        id: strike.id, type: "attack", at: strike.at, damage: strike.damage,
        player: 0, message: "", strike, issuedAt: combat.issuedAt,
      });
    }
    const thrownResources = reducedMotion ? null : new Set(getPopulationFlights(game)
      .filter(gain => gain.source.kind === "resource").map(gain => gain.source.tileId));
    for (const tile of game.tiles) {
      if (!visible.has(tile.id)) continue;
      const feedback = tileFeedbackFor(before.tiles[tile.id], tile);
      if (feedback && (feedback !== "harvest" || !thrownResources?.has(tile.id)))
        fresh.push({
          id: visualId.current--,
          type: "info",
          message: "",
          player: tile.owner ?? 0,
          at: { x: tile.x, y: tile.y },
          feedback,
        });
    }
    if (fresh.length) {
      for (const event of fresh) {
        if (!event.strike || reducedMotion)
          onFeedbackEnds(playback.time + feedbackDuration(event, reducedMotion) * 1000);
      }
      setActive((old) => [...old, ...fresh]);
    }
  }, [game, visible, combat, reducedMotion, playback, onFeedbackEnds]);
  return (
    <>
      {active.map((event) => (
        <group key={event.id}>
          {event.strike && (
            <ShotEffect
              game={game}
              strike={event.strike}
              shooter={presented.find(({ unit }) => unit.id === event.strike?.attackerId)}
              offset={offset}
              issuedAt={event.issuedAt!}
              reducedMotion={reducedMotion}
            />
          )}
          <EventEffect
            event={event}
            offset={offset}
            height={terrainHeight(game.tiles[event.at!.y * game.options.size + event.at!.x])}
            reducedMotion={reducedMotion}
            onDone={() => setActive((old) => old.filter((e) => e.id !== event.id))}
          />
        </group>
      ))}
    </>
  );
}

function World({
  game: committedGame,
  cursorTile,
  observing,
  selectedTile,
  selectedUnit,
  reachable,
  attackTargets,
  focusedTarget,
  swapTargetTile = null,
  onTileClick,
  onResultReady,
  playbackStep,
  onPlaybackDone,
  resetKey,
  reducedMotion = false,
  replayRate = 1,
  showCityDetails = true,
  showResourceHints = true,
  showVision = false,
  tideFilter = false,
  tidePaused = false,
  sceneryContinuity = true,
  preview: previewMode = false,
  editor,
  badges,
  badgeElements,
}: GameSceneProps & MapBadgesProps) {
  const preview = previewMode || !!editor;
  const boardShells = useRef<THREE.Group>(null);
  const replay = playbackStep?.focusTile != null ? playbackStep : null;
  const [focusedReplayId, setFocusedReplayId] = useState<number | null>(null);
  const awaitingFocus = replay && !reducedMotion && focusedReplayId !== replay.id;
  // The store has settled the action. Hold its old board until the camera is ready.
  const game = awaitingFocus ? replay.previousGame : committedGame;
  const tide = useMemo(() => !preview && tideFilter && game.tides ? worldTide(game) : null,
    [game, preview, tideFilter]);
  const invalidate = useThree(state => state.invalidate);
  // A turn can change a label texture, the tide or just the playback deadline
  // without changing a Three.js prop. Wake the board after those commits too.
  useLayoutEffect(() => {
    if (reducedMotion) invalidate();
  });
  const playingStep = awaitingFocus ? null : playbackStep;
  const [hoveredTile, setHoveredTile] = useState<number | null>(null);
  const clearHover = useCallback(() => setHoveredTile(null), []);
  const offset = (game.options.size - 1) / 2;
  const explored = useMemo(
    () =>
      new Set(preview ? game.tiles.map((t) => t.id) : game.players[0].explored),
    [game.tiles, game.players, preview],
  );
  const visible = useMemo(
    () =>
      new Set(preview ? game.tiles.map((t) => t.id) : game.players[0].visible),
    [game.tiles, game.players, preview],
  );
  const sight = showVision && !preview ? visible : undefined;
  const joins = useMemo(() => sceneryContinuity ? neighbourhood(game, explored) : undefined,
    [game, explored, sceneryContinuity]);
  const previewingSwap = swapTargetTile !== null;
  const movable = useMemo(() => new Set(previewingSwap ? [] : reachable), [previewingSwap, reachable]);
  const availableUnits = useMemo(
    () => !preview && game.currentPlayer === 0 ? getUnitsWithAvailableActions(game) : null,
    [game, preview],
  );
  const targets = useMemo(() => new Set(previewingSwap ? [] : attackTargets), [previewingSwap, attackTargets]);
  const targetTiles = useMemo(() => new Set(
    game.units.filter((unit) => targets.has(unit.id) && (preview || isUnitVisible(game, unit, 0, visible)))
      .map((unit) => unit.y * game.options.size + unit.x),
  ), [game, targets, preview, visible]);
  const roadTiers = useMemo(() => buildTileTiers(game.cities, game.tiles.length), [game.cities, game.tiles.length]);
  const cuts = useMemo(() => preview ? undefined : roadCuts(game), [game, preview]);
  const cityById = useMemo(
    () => new Map(game.cities.map((city) => [city.id, city])),
    [game.cities],
  );
  const selectedCity = useMemo(() => {
    if (preview || selectedUnit !== null || selectedTile === null || !explored.has(selectedTile)) return;
    const tile = game.tiles[selectedTile];
    if (tile.cityId) return cityById.get(tile.cityId);
    if (tile.owner !== null && (getVisibleResource(game, tile, 0) || tile.building || tile.terrain === "forest")) {
      return game.cities.find(city => city.owner === tile.owner && city.territory.includes(tile.id));
    }
  }, [preview, game, explored, selectedTile, selectedUnit, cityById]);
  const cityPanel = selectedTile !== null && selectedCity?.owner === 0 && game.tiles[selectedTile].cityId === selectedCity.id;
  const viewport = useThree(state => state.size);
  const [view, setView] = useState<{ ids: number[]; simple: boolean; band: ViewBand }>(() => {
    const { ids, simple, zoom } = openingScenery(game, viewport, preview, explored);
    return { ids, simple, band: labelBand(zoom) };
  });
  const specialSites = useMemo(() => {
    const occupied = new Set<number>();
    if (!preview) for (const unit of game.units) {
      if (isUnitVisible(game, unit, 0, visible)) occupied.add(unit.y * game.options.size + unit.x);
    }
    return occupied;
  }, [game, preview, visible]);
  const overview = useMemo(() => {
    if (!view.simple) return;
    return planOverview(game, explored, specialSites, playingStep?.structures,
      showResourceHints && !preview && game.currentPlayer === 0 && game.status === "playing");
  }, [game, view.simple, preview, specialSites, explored, playingStep, showResourceHints]);
  const scan = useRef({
    position: new THREE.Vector3(), projection: new THREE.Matrix4(),
    zoom: -1, width: 0, height: 0, dirty: true,
  });
  useLayoutEffect(() => {
    scan.current.dirty = true;
  }, [game.tiles, explored, overview]);
  useFrame(({ camera, size }) => {
    const current = scan.current;
    // The overscan is much larger than this threshold. Refresh after camera
    // travel, so models arrive before they enter view without waiting on a timer.
    const simple = preferDistantModels(size.width, size.height, camera.zoom, explored.size, view.simple);
    const band = labelBand(camera.zoom);
    const zoomChanged = Math.abs(camera.zoom - current.zoom) > camera.zoom * 0.035 || simple !== view.simple || band !== view.band;
    const travel = camera.position.distanceToSquared(current.position) * camera.zoom ** 2;
    if (!current.dirty && !zoomChanged && travel < 24 ** 2 &&
      current.width === size.width && current.height === size.height) return;
    current.position.copy(camera.position);
    current.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    Object.assign(current, { zoom: camera.zoom, width: size.width, height: size.height, dirty: false });
    const candidates = simple && overview ? overview.detailed : explored;
    const ids = sceneryTileIds(game.tiles, candidates, offset, current.projection, simple);
    setView((old) =>
      old.simple === simple && old.band === band &&
      old.ids.length === ids.length &&
      old.ids.every((id, i) => id === ids[i])
        ? old
        : { ids, simple, band },
    );
  });
  const renderedIds = useMemo(
    () =>
      new Set([
        ...view.ids,
        ...(editor ? game.cities.map(city => city.y * game.options.size + city.x) : []),
        ...movable,
        ...targetTiles,
        ...(playingStep?.structures.keys() ?? []),
        ...(selectedTile === null ? [] : [selectedTile]),
        ...(swapTargetTile === null ? [] : [swapTargetTile]),
        ...(previewingSwap || hoveredTile === null ? [] : [hoveredTile]),
        ...(playbackStep?.focusTile == null ? [] : [playbackStep.focusTile]),
      ]),
    [view.ids, editor, game.cities, game.options.size, movable, targetTiles, selectedTile, swapTargetTile,
      previewingSwap, hoveredTile, playbackStep, playingStep],
  );
  const displayTiles = useMemo(
    () =>
      [...renderedIds]
        .filter(id => !overview || overview.detailed.has(id) || movable.has(id) || targetTiles.has(id) ||
          selectedTile === id || swapTargetTile === id || hoveredTile === id || editor?.invalid === id)
        .map((id) => game.tiles[id])
        .filter((t): t is Tile => !!t),
    [renderedIds, game.tiles, overview, movable, targetTiles, selectedTile, swapTargetTile, hoveredTile, editor],
  );
  // Stable unit keys are intentionally independent of the decoration viewport.
  // Three.js culls offscreen geometry; moving units no longer remount at endpoints.
  const playback = useBoardClock(game.options.seed, replay ? replayRate : 1);
  // Track the selection above viewport culling. Panning back to this square,
  // changing zoom or swapping its mesh must not restart the spring.
  const pressAt = useMemo(() => selectedUnit === null && selectedTile !== null
    ? playback.time : undefined, [selectedUnit, selectedTile, playback]);
  const previousFrame = useRef(game);
  const pendingCombat = useRef<CombatFrame>({ strikes: [], issuedAt: 0 });
  const combat = useMemo(() => {
    const issuedAt = playback.time;
    const before = previousFrame.current;
    const encounter = planEncounter(before, game, pendingCombat.current, issuedAt, preview);
    let appearanceDuration = 0;
    if (before !== game) {
      const beforeUnits = new Map(before.units.map(unit => [unit.id, unit]));
      for (const unit of game.units) {
        const old = beforeUnits.get(unit.id);
        const appears = !old || !isUnitVisible(before, old, 0);
        if (appears && isUnitVisible(game, unit, 0))
          appearanceDuration = Math.max(appearanceDuration, unitAppearDuration(!old));
      }
    }
    const launches = cannonLaunches(before, game, encounter.strikes);
    return { ...encounter, issuedAt, appearanceDuration, launches };
  }, [game, playback, preview]);
  const siegeStarts = useMemo(() => {
    const starts = new Map<string, number>();
    if (!preview) for (const [cityId, unit] of visibleCitySieges(game, visible))
      starts.set(cityId, siegeStartsAt(unit, combat));
    return starts;
  }, [game, visible, combat, preview]);
  const feedbackEnd = useRef({ game, time: 0 });
  const onFeedbackEnds = useCallback((time: number) => {
    if (feedbackEnd.current.game !== game || time > feedbackEnd.current.time)
      feedbackEnd.current = { game, time };
  }, [game]);
  const playbackDeadline = useRef<{ id: number; end: number; pause: number; nextCannon: number } | null>(null);
  useLayoutEffect(() => {
    if (!playingStep) {
      playbackDeadline.current = null;
      return;
    }
    const id = playingStep.id;
    if (playbackDeadline.current?.id === id && !reducedMotion) return;
    let seconds = 0;
    if (!reducedMotion) {
      seconds = Math.max(playingStep.structureDuration, combat.appearanceDuration);
      for (const strike of combat.strikes)
        seconds = Math.max(seconds, strike.impact + (strike.lethal ? collapseDuration : hitFeedbackDuration));
      for (const journey of combat.journeys.values()) {
        const last = journey.at(-1);
        if (last) seconds = Math.max(seconds, legEndsAt(last));
      }
      for (const arrival of siegeStarts.values())
        seconds = Math.max(seconds, (arrival - combat.issuedAt) / 1000);
      if (replay) seconds = Math.max(seconds, populationFlightSeconds(game));
    }
    // A separate pause gives each replayed action a beat, even for an instant change.
    playbackDeadline.current = {
      id, end: combat.issuedAt + seconds * 1000, pause: replay && !reducedMotion ? 64 : 0,
      nextCannon: playbackDeadline.current?.id === id ? playbackDeadline.current.nextCannon : 0,
    };
  }, [combat, game, playingStep, reducedMotion, replay, siegeStarts]);
  useFrame(() => {
    const deadline = playbackDeadline.current;
    if (!deadline) return;
    if (!preview && deadline.nextCannon < combat.launches.length) {
      const elapsed = reducedMotion ? Infinity : (playback.time - combat.issuedAt) / 1000;
      // Coalesce simultaneous shots, including instant reduced-motion exchanges.
      const first = deadline.nextCannon;
      while (deadline.nextCannon < combat.launches.length && combat.launches[deadline.nextCannon] <= elapsed)
        deadline.nextCannon++;
      if (first !== deadline.nextCannon) playSound("cannon", !!replay);
    }
    const end = deadline.pause && feedbackEnd.current.game === game
      ? Math.max(deadline.end, feedbackEnd.current.time) : deadline.end;
    if (playback.time < end + deadline.pause) return;
    playbackDeadline.current = null;
    onPlaybackDone?.(deadline.id);
  }, 0);
  useLayoutEffect(() => {
    previousFrame.current = game;
    pendingCombat.current = {
      issuedAt: combat.issuedAt,
      strikes: [...carryStrikes(pendingCombat.current.strikes, pendingCombat.current.issuedAt, combat.issuedAt), ...combat.strikes],
      journeys: combat.journeys,
    };
  }, [game, combat]);
  const resultAnnounced = useRef(false);
  useFrame(() => {
    if (preview || game.status !== "finished" || resultAnnounced.current || playbackDeadline.current) return;
    const { strikes, issuedAt } = pendingCombat.current;
    const elapsed = (playback.time - issuedAt) / 1000;
    if (!reducedMotion && (elapsed < (playingStep?.structureDuration ?? 0) ||
      strikes.some(strike => elapsed < strike.impact + collapseDuration))) return;
    resultAnnounced.current = true;
    onResultReady?.();
  });
  const { presented, finish } = usePresentedUnits(game, preview, combat, playback, reducedMotion);
  const shadows = useRef<THREE.InstancedMesh>(null);
  let shadowCount = 0;
  const visibleUnits = presented.filter((record) => {
    const at = (point: { x: number; y: number }) =>
      renderedIds.has(point.y * game.options.size + point.x);
    if (at(record.unit)) return true;
    const legs = record.cue.journey;
    const elapsed = (playback.time - record.cue.issuedAt) / 1000;
    if (legs?.length) return elapsed < legEndsAt(legs[legs.length - 1]) && legs.some(leg => leg.path.some(at));
    return elapsed < .8 && ((record.cue.from && at(record.cue.from)) || record.cue.path?.some(at));
  });
  const pair = visibleUnits.find(record => record.unit.companionId === "oriha" &&
    !record.cue.dying && !record.cue.journey?.at(-1)?.exited)?.unit;
  // Use only the pieces presented to this player, including a brief death pose.
  const occupied = useMemo(() => new Set(preview ? [] :
    presented.map(({ unit }) => unit.y * game.options.size + unit.x)), [presented, preview, game.options.size]);
  const plates = useMemo(() => !preview
    ? planQuietLabels(game, presented.map(r => r.unit), explored, view.band, selectedTile, showCityDetails)
    : undefined, [preview, game, presented, explored, view.band, selectedTile, showCityDetails]);
  return (
    <PlaybackContext.Provider value={playback}>
      <SceneQuality />
      <CameraRig
        game={game}
        resetKey={resetKey}
        onDrag={clearHover}
        preview={preview}
        editor={editor}
        boardShells={boardShells}
        selectedTile={cursorTile ?? selectedTile}
        cityPanel={cityPanel}
        replayRate={replayRate}
        playbackStep={playbackStep}
        reducedMotion={reducedMotion}
        onReplayFocus={setFocusedReplayId}
      />
      <MapBadgePositions
        badges={badges}
        badgeElements={badgeElements}
        renderedIds={renderedIds}
      />
      <ambientLight intensity={0.62} color="#fffaff" />
      <hemisphereLight args={["#edf3ff", "#afb5c6", 1.18]} />
      <BoardSun animated={!!playingStep} tiles={view.ids} game={game} selected={selectedTile}
        selectedUnit={selectedUnit} drifting={!reducedMotion && visibleUnits.some(({ unit }) => UNITS[unit.type].skills.includes("water"))} />
      <directionalLight
        position={[8, 6, -10]}
        intensity={0.65}
        color="#e1ecfa"
      />
      <group>
        <BoardFrame size={game.options.size} />
        <group ref={boardShells} name="board-shells">
          <BoardTiles
            game={game}
            ground={joins?.ground}
            explored={explored}
            sight={sight}
            offset={offset}
            onClick={onTileClick}
            onHover={setHoveredTile}
          />
        </group>
        {joins && <JoinedScenery game={game} joins={joins} explored={explored} sight={sight} />}
        {!view.simple && <BoardWeather game={game} tileIds={view.ids} explored={explored} sight={sight} />}
        {!view.simple && <TerrainInlays game={game} tileIds={view.ids} explored={explored} sight={sight} />}
        {!preview && <ShippingLanes game={game} explored={explored} />}
        {tide && <BoardTideAtmosphere phase={tide.phase} strong={tide.strong} reducedMotion={reducedMotion} paused={tidePaused} />}
        <TerritoryBorders tiles={game.tiles} players={game.players} explored={explored} size={game.options.size} />
        {editor?.outline && <CityTerritoryOutline territory={editor.outline} explored={explored} size={game.options.size} />}
        {selectedCity && <CityTerritoryOutline territory={selectedCity.territory} explored={explored} size={game.options.size} />}
        {overview && <Overview game={game} batches={overview.batches} sight={sight} />}
        <TileFrame.Provider value={game}>
          {displayTiles.map((tile) => overview && !overview.detailed.has(tile.id) ? (
            <group key={tile.id} position={[tile.x-offset,0,tile.y-offset]}>
              <SquareOutline reducedMotion={reducedMotion}
                kind={targetTiles.has(tile.id) || editor?.invalid === tile.id ? "target" :
                  selectedTile === tile.id || swapTargetTile === tile.id ? "selection" :
                  movable.has(tile.id) ? "reachable" : "hover"}
                height={knownTerrainHeight(tile,explored.has(tile.id)) + .06} />
            </group>
          ) : (
            <TileView
              key={tile.id}
              tile={tile}
              knownTiles={explored}
              openField={tile.building === "farm" && !!joins?.objects[tile.id]}
              selected={selectedTile === tile.id || swapTargetTile === tile.id}
              pressAt={!preview && !replay && selectedTile === tile.id ? pressAt : undefined}
              reachable={movable.has(tile.id)}
              targeted={targetTiles.has(tile.id) || editor?.invalid === tile.id}
              onClick={onTileClick}
              offset={offset}
              simple={view.simple}
              reducedMotion={reducedMotion}
              showCityNames={!observing && (!preview || !!editor)}
              showCityDetails={showCityDetails}
              plate={plates?.cities.get(tile.id)}
              occupied={occupied.has(tile.id)}
              cityAnchor={tile.cityId ? cityNameplateAnchor(tile, game.options.size, occupied) : undefined}
              editor={!!editor}
              checkResourceAvailability={!preview && game.status === "playing" && game.currentPlayer === 0}
              showResourceHints={showResourceHints}
              dimmed={sightBrightness(tile.id, sight) < 1}
              city={tile.cityId ? cityById.get(tile.cityId) : undefined}
              cuts={tile.cityId ? cuts : undefined}
              siegeStart={tile.cityId ? siegeStarts.get(tile.cityId) : undefined}
              roadTier={roadTiers[tile.id] as RoadVisualTier}
              change={playingStep?.structures.get(tile.id)}
              issuedAt={combat.issuedAt}
              hovered={!observing && cursorTile == null && !previewingSwap && hoveredTile === tile.id}
              onHover={setHoveredTile}
            />
          ))}
        </TileFrame.Provider>
        {cursorTile != null && (
          <group position={[cursorTile % game.options.size-offset, explored.has(cursorTile) ? terrainHeight(game.tiles[cursorTile])+.04 : .16,
            Math.floor(cursorTile/game.options.size)-offset]}>
            {[0,1,2,3].map(side=><group key={side} rotation={[0,side*Math.PI/2,0]}>
              {[0,1].map(layer=><mesh key={layer} renderOrder={1000+layer} position={[.43,0,.43]}
                rotation={[-Math.PI/2,0,Math.PI*3/4]} raycast={()=>{}}>
                <circleGeometry args={[layer ? .084 : .116,3]}/>
                <meshBasicMaterial color={layer?"#fff5a0":"#6b3915"} toneMapped={false} transparent depthTest={false} depthWrite={false}/>
              </mesh>)}
            </group>)}
          </group>
        )}
        {visibleUnits.map((record) => (
          <AnimatedUnit
            key={record.unit.id}
            record={record}
            shadows={shadows}
            shadowIndex={hasUnitShadow(record.unit.type) ? shadowCount++ : -1}
            game={game}
            offset={offset}
            selected={selectedUnit === record.unit.id}
            targeted={focusedTarget === record.unit.id}
            observing={observing}
            labelShift={record.unit.heroId ? heroLabelShift(record.unit, pair) : 0}
            plate={plates?.units.get(record.unit.id)}
            actionsSpent={!preview && record.unit.owner === 0 &&
              (!!record.unit.upkeep || !availableUnits?.has(record.unit.id))}
            onFinish={finish}
            onClick={onTileClick}
            reducedMotion={reducedMotion}
          />
        ))}
        {shadowCount > 0 && <UnitShadows batch={shadows} count={shadowCount} />}
        {!preview && (
          <FogReveal
            game={game}
            explored={explored}
            offset={offset}
            reducedMotion={reducedMotion}
          />
        )}
        {!preview && (
          <Effects
            combat={combat}
            game={game}
            offset={offset}
            presented={presented}
            visible={visible}
            reducedMotion={reducedMotion}
            onFeedbackEnds={onFeedbackEnds}
          />
        )}
        {!preview && <PopulationFlights game={game} offset={offset} reducedMotion={reducedMotion} />}
      </group>
    </PlaybackContext.Provider>
  );
}

class SceneBoundary extends Component<
  { children: ReactNode; onUnavailable?: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() { this.props.onUnavailable?.(); }
  render() {
    if (this.state.failed)
      return (
        <div className="scene-error" role="alert">
          三维场景暂时无法显示，请启用浏览器硬件加速后刷新。存档仍保留在本机。
        </div>
      );
    return this.props.children;
  }
}

function hitPriority(object: THREE.Object3D) {
  return object.renderOrder === BOARD_UNIT_RENDER_ORDER ? BOARD_UNIT_RENDER_ORDER : 0;
}

function visibleBoardHit({ object, point, face }: THREE.Intersection) {
  for (let node: THREE.Object3D | null = object; node; node = node.parent) {
    if (!node.visible) return false;
  }
  if (!(object instanceof THREE.Mesh)) return true;
  const material: THREE.Material | undefined = Array.isArray(object.material)
    ? object.material[face?.materialIndex ?? 0] : object.material;
  return !material?.clippingPlanes?.some(plane => plane.distanceToPoint(point) < 0);
}

const sceneEvents: typeof events = (store) => {
  const manager = events(store);
  const handlers = manager.handlers!;
  return {
    ...manager,
    handlers: {
      ...handlers,
      onPointerDown(event) {
        if (event instanceof PointerEvent && event.button === 0 && event.isPrimary) handlers.onPointerDown(event);
      },
      onPointerMove(event) {
        if (event instanceof PointerEvent && canHoverBoard(store.getState().gl.domElement, event)) handlers.onPointerMove(event);
      },
      onPointerUp(event) {
        // Pick on release rather than waiting for a synthesized browser click.
        if (event instanceof PointerEvent && takeBoardTap(store.getState().gl.domElement, event)) handlers.onClick(event);
      },
      onClick(event) {
        if (event instanceof MouseEvent && event.detail === 0 && !("pointerType" in event && event.pointerType))
          handlers.onClick(event);
      },
      // OrbitControls handles the wheel. These DOM events have no board actions.
      onWheel: () => {},
      onDoubleClick: () => {},
      onContextMenu: () => {},
    },
    // Foreground pieces can overlap nearby tiles. Give them priority as drawn.
    filter: (hits) => hits
      .filter(visibleBoardHit)
      .sort((a, b) => hitPriority(b.object) - hitPriority(a.object)),
  };
};

const editorEvents: typeof events = store => ({ ...events(store), enabled: false });

export default function GameScene(props: GameSceneProps) {
  const [unavailable, setUnavailable] = useState(false);
  useLayoutEffect(() => props.preview ? undefined : props.attachPlayback?.(), [props.preview, props.attachPlayback]);
  useEffect(() => {
    if (unavailable && props.playbackStep) props.onPlaybackDone?.(props.playbackStep.id);
  }, [unavailable, props.playbackStep, props.onPlaybackDone]);
  useEffect(() => {
    if (unavailable && props.game.status === "finished") props.onResultReady?.();
  }, [unavailable, props.game.status, props.onResultReady]);
  const [labelStyle, setLabelStyle] = useState(defaultLabelStyle);
  useEffect(() => {
    if (!document.fonts) return;
    let active = true;
    const css = getComputedStyle(document.documentElement);
    const size = parseFloat(css.getPropertyValue("--font-size-small")) || defaultLabelStyle.size;
    const font = css.getPropertyValue("--font-body").trim() || defaultLabelStyle.font;
    document.fonts.load(`700 ${size}px ${font}`, "城市0123").then(
      () => { if (active) setLabelStyle({ font, size }); },
      () => { if (active) setLabelStyle({ ...defaultLabelStyle, size }); },
    );
    return () => { active = false; };
  }, []);
  const replay = props.playbackStep?.focusTile != null ? props.playbackStep : null;
  const badges = useMemo(
    () => props.preview || props.observing ? [] : getMapBadges(replay?.previousGame ?? props.game, !replay && !!props.onActionBadge),
    [props.game, props.preview, props.observing, props.onActionBadge, replay],
  );
  const badgeElements = useRef(new Map<string, HTMLElement>());
  return (
    <div
      className={`game-scene${props.preview ? " game-scene-preview" : ""}`}
      style={{ width: "100%", height: "100%", touchAction: "none", background: `#f5efda url("${scrollBackground}") center / cover no-repeat` }}
      aria-label={
        props.preview ? "文明地图" : "三维战略地图，拖动平移，滚轮缩放"
      }
    >
      <SceneBoundary onUnavailable={() => setUnavailable(true)}>
        <Suspense fallback={<div className="scene-loading">加载地图…</div>}>
          <Canvas
            orthographic
            frameloop={props.reducedMotion ? "demand" : "always"}
            flat
            shadows
            events={props.editor ? editorEvents : sceneEvents}
            dpr={[1, 1.6]}
            camera={{ position: [-13, 17, 13], zoom: 60, near: 0.1, far: 240 }}
            gl={{
              antialias: true,
              alpha: true,
              stencil: true,
              powerPreference: "high-performance",
            }}
            onCreated={({ gl }) => {
              gl.localClippingEnabled = true;
              gl.shadowMap.type = THREE.PCFSoftShadowMap;
              gl.setClearColor("#091d18", 0);
            }}
            fallback={
              <div className="scene-error">此浏览器未启用 WebGL，请开启硬件加速后刷新。</div>
            }
          >
            <MapLabelStyle.Provider value={labelStyle}>
              <WorldModelLibrary game={props.game}>
                <World {...props} badges={badges} badgeElements={badgeElements} />
              </WorldModelLibrary>
            </MapLabelStyle.Provider>
          </Canvas>
          {badges.length > 0 && (
            <MapBadgeLayer
              badges={badges}
              badgeElements={badgeElements}
              onOpen={props.onActionBadge}
            />
          )}
        </Suspense>
      </SceneBoundary>
    </div>
  );
}
