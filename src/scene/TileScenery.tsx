import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { Box3, Group, Vector3 } from "three";
import type { City, GameState, Tile } from "../game/types";
import { getVisibleResource, isTerritoryResourceAvailable, isUnitVisible } from "../game/rules/engine";
import { cityLayoutSeed } from "../nations/models";
import type { BuildingVisualTier, RoadVisualTier } from "./buildingVisualTier";
import { BuildingModel, CityModel, LighthouseModel, Resources, RuinModel, TerrainDetails, WorksiteTerrain, NativeStock } from "./worldModels";
import { portShore } from "./portLayout";
import { occupiedLayout } from "./boardStyle";
import { siteLandscape } from "./landscape";
import { RoadInlay } from "./RoadInlay";
import { Waterfront } from "./Waterfront";
import { BridgeSpan } from "./BridgeSpan";
import { StructureClipHeight } from "./territoryMaterials";
import { usePlaybackClock } from "./playbackClock";
import { exposedHeight, structureStretch } from "./structureMotion";
import { pickUpPulse } from "./motion";
import { hasRoadModel, roadPlaybackRate, type ModelExchange, type StructureChange } from "../store/structurePlayback";

interface ModelProps {
  occupied?: boolean;
  openField?: boolean;
  game: GameState;
  tile: Tile;
  city?: City;
  tier: number;
  simple: boolean;
  checkResourceAvailability: boolean;
  showResourceHints: boolean;
  knownTiles: ReadonlySet<number>;
}

// Only the focused object registers a frame callback. Keep the ground,
// roads, neighbouring resources and pointer hit plane fixed.
function PressedModel({ at, amount, children }: { at: number; amount: number; children: ReactNode }) {
  const clock = usePlaybackClock();
  const model = useRef<Group>(null);
  useFrame(() => {
    if (!model.current) return;
    const press = amount * pickUpPulse((clock.time-at)/1000);
    model.current.scale.set(1+.32*press,1-press,1+.32*press);
  });
  return <group ref={model} name="pressed-model">{children}</group>;
}

// Shift scenery into the rear half of a busy tile. Leave the road geometry
// and the unit's logical position fixed, including during a march.
function MakeRoom({ layout, occupied, wide, animate, children }: {
  layout: ReturnType<typeof occupiedLayout>; occupied: boolean; wide: boolean; animate: boolean; children: ReactNode;
}) {
  const group = useRef<Group>(null);
  const amount = useRef(Number(occupied));
  const pair = useRef(Number(wide));
  const settled = useRef<typeof layout | null>(null);
  useFrame((_, dt) => {
    if (!group.current) return;
    const target = Number(occupied), extra = Number(wide);
    if (settled.current === layout && amount.current === target && pair.current === extra) return;
    const weight = animate ? 1 - Math.exp(-25 * dt) : 1;
    const approach = (v: number, to: number) => Math.abs(to - v) < .002 ? to : v + (to - v) * weight;
    const t = amount.current = approach(amount.current, target);
    // The extra clearance for a pair eases out even if a single unit immediately takes its place.
    const w = pair.current = approach(pair.current, extra);
    group.current.scale.setScalar(1 - layout.shrink * t - .12 * w);
    group.current.position.set(layout.x * t - .233 * w, 0, layout.z * t - .117 * w);
    settled.current = layout;
  });
  return <group ref={group}>{children}</group>;
}

function renderScenery({
  game, tile, city, tier, simple, checkResourceAvailability, showResourceHints, knownTiles, landscape, standingStock, animate, pressAt,
  occupied = false, openField,
}: ModelProps & { animate: boolean; pressAt?: number; landscape?: ReactNode; standingStock?: boolean }) {
  const wide = occupied && !tile.building && !city && !!getVisibleResource(game, tile, 0) &&
    game.units.some(u => u.companionId && u.x === tile.x && u.y === tile.y && isUnitVisible(game, u, 0));
  const arrange = (children: ReactNode) =>
    <MakeRoom occupied={occupied} wide={wide} animate={animate} layout={occupiedLayout(tile)}>{children}</MakeRoom>;
  const pressed = (node: ReactNode, amount: number) => pressAt === undefined || !animate ? node :
    <PressedModel at={pressAt} amount={amount}>{node}</PressedModel>;
  if (city) return arrange(pressed(<CityModel simple={simple} city={city} players={game.players} seed={game.options.seed} terrainVariant={tile.terrainVariant} />,city.level >= 5 ? .068 : .1));
  const ground = landscape === undefined ? <TerrainDetails tile={tile} simple={simple} /> : landscape;
  if (tile.building) {
    const stage = tier as BuildingVisualTier;
    const stock = !standingStock && tile.building === "mine";
    const shore = tile.building === "port"
      ? portShore({ tile, tiles: game.tiles, size: game.options.size, explored: knownTiles }) : undefined;
    const building = <BuildingModel simple={simple} players={game.players} owner={tile.owner} type={tile.building} tier={stage}
      layoutSeed={tile.building === "town" ? cityLayoutSeed(game.options.seed, tile) : undefined}
      portSide={shore?.side}
      openField={openField}
      includeNativeStock={false} rotorTile={animate && tile.building === "farm" ? tile.id : undefined} />;
    if (tile.building === "bridge") return <BridgeSpan tile={tile} tiles={game.tiles}
      size={game.options.size} explored={knownTiles} tier={stage}>{building}</BridgeSpan>;
    if (tile.terrain === "shallow" || tile.terrain === "deep") {
      const waterfront = <Waterfront tile={tile} shore={shore} tier={stage}>
        {pressed(building,.075)}
      </Waterfront>;
      return tile.building === "port" ? waterfront : arrange(waterfront);
    }
    return arrange(<>{ground}{stock && <NativeStock tile={tile} section="remaining" simple={simple} />}{pressed(building,.107)}</>);
  }
  const resource = getVisibleResource(game, tile, 0);
  const available = checkResourceAvailability && showResourceHints && !!resource && isTerritoryResourceAvailable(game, tile, 0);
  const detail = <>
    {resource || tile.ruin ? ground : pressed(ground,.068)}
    {standingStock ? <NativeStock simple={simple} tile={tile} section="extracted" /> :
      resource && pressed(<Resources simple={simple} tile={tile} highlight={available} />,.16)}
    {tile.ruin && pressed(<RuinModel />,.095)}
  </>;
  return resource || tile.ruin || tile.terrain === "mountain" || tile.terrain === "forest" ? arrange(detail) : detail;
}

interface ExchangeProps {
  phase: ModelExchange;
  issuedAt: number;
  surfaceY: number;
  playbackRate?: number;
  spring?: boolean;
  previous: ReactNode;
  next: ReactNode;
}

function Exchange({ phase, issuedAt, surfaceY, playbackRate = 1, spring, previous, next }: ExchangeProps) {
  const oldModel = useRef<Group>(null), newModel = useRef<Group>(null);
  const heights = useRef({ previous: 0, next: 0 });
  const clock = usePlaybackClock();

  function place() {
    const elapsed = (clock.time - issuedAt) * playbackRate / 1000;
    function setLayer(model: Group | null, incoming: boolean, height: number) {
      if (!model) return;
      const fraction = exposedHeight(phase, incoming, elapsed, spring);
      model.visible = fraction > 0;
      // The feet stop at the clipping plane. The top continues past its
      // resting height, then settles before the existing playback deadline.
      const stretch = spring && incoming ? structureStretch(phase,elapsed) : 0;
      model.scale.set(1-.2*stretch,1+stretch,1-.2*stretch);
      model.position.y = -(1 - fraction) * height * model.scale.y;
    }
    setLayer(oldModel.current, false, heights.current.previous);
    setLayer(newModel.current, true, heights.current.next);
  }

  useLayoutEffect(() => {
    function measure(model: Group | null) {
      if (!model) return 0;
      model.position.y = 0;
      model.scale.setScalar(1);
      model.updateWorldMatrix(true, true);
      const bounds = new Box3().setFromObject(model);
      const floor = model.getWorldPosition(new Vector3()).y;
      return Math.max(0, bounds.max.y - floor) + 0.004;
    }
    heights.current = { previous: measure(oldModel.current), next: measure(newModel.current) };
    place();
  }, [phase, issuedAt, playbackRate, spring, previous, next]);
  useFrame(place, -1);

  return <StructureClipHeight.Provider value={surfaceY}>
    {phase !== "rise" && <group name="outgoing-structure" ref={oldModel}>{previous}</group>}
    {phase !== "sink" && <group name="incoming-structure" ref={newModel}>{next}</group>}
  </StructureClipHeight.Provider>;
}

export function renderTileScenery(props: ModelProps & {
  roadTier: RoadVisualTier;
  reducedMotion: boolean;
  change?: StructureChange;
  pressAt?: number;
  issuedAt: number;
  surfaceY: number;
}) {
  const { game, tile, roadTier, knownTiles, reducedMotion, change, issuedAt, surfaceY } = props;
  const road = hasRoadModel(tile) && tile.building !== "port" && <RoadInlay simple={props.simple} tile={tile} tiles={game.tiles}
    size={game.options.size} explored={knownTiles} tier={roadTier} />;
  const animate = !props.simple && !reducedMotion;
  const scene = renderScenery({ ...props, animate });
  const lighthouse = tile.lighthouse && (animate && props.pressAt !== undefined
    ? <PressedModel at={props.pressAt} amount={.08}><LighthouseModel /></PressedModel> : <LighthouseModel />);
  if (!change || reducedMotion) return <>{road}{scene}{lighthouse}</>;

  const { previousGame, previousTier, previousCity, previousExplored } = change;
  const oldTile = previousGame.tiles[tile.id];
  const site = siteLandscape(tile);
  const previousSite = siteLandscape(oldTile);
  const sameGround = !!change.scenery && previousExplored.has(tile.id) && oldTile.terrain === tile.terrain &&
    oldTile.terrainVariant === tile.terrainVariant && !oldTile.cityId && !tile.cityId && !oldTile.lighthouse && !tile.lighthouse;
  const fixedLandscape = sameGround && !!site && site === previousSite;
  // The trees and strata present on both sides of a conversion stand still.
  // Only felled trunks, the cut into the rock and the working structures move.
  const conversion = sameGround && (!!site !== !!previousSite) ? (site ?? previousSite) : null;
  function changingGround(developed: boolean) {
    if (fixedLandscape) return null;
    if (!conversion) return undefined;
    return <WorksiteTerrain tile={tile} site={conversion} part={developed ? "worked" : "removed"} simple={props.simple} />;
  }
  const continuingStock = sameGround && tile.building === "mine" &&
    (oldTile.building === "mine" || (!oldTile.building && getVisibleResource(previousGame, oldTile, 0) === "ore"));
  const start = issuedAt + change.delay * 1000;
  return <>
    {lighthouse}
    {fixedLandscape && <TerrainDetails tile={tile} simple={props.simple} />}
    {continuingStock && <NativeStock simple={props.simple} tile={tile} section="remaining" />}
    {conversion && <WorksiteTerrain tile={tile} site={conversion} part="standing" simple={props.simple} />}
    {change.road ? <Exchange phase={change.road} issuedAt={start} surfaceY={surfaceY} playbackRate={roadPlaybackRate}
      previous={oldTile.building !== "port" && <RoadInlay simple={props.simple} tile={oldTile} tiles={previousGame.tiles} size={game.options.size}
        explored={previousExplored} tier={change.previousRoadTier} />} next={road} /> : road}
    {change.scenery ? <Exchange phase={change.scenery} issuedAt={start} surfaceY={surfaceY}
      spring={animate && !!(tile.cityId || tile.building || tile.resource) && tile.building !== "bridge" && tile.building !== "port"}
      previous={renderScenery({ game: previousGame, tile: oldTile, city: previousCity, tier: previousTier,
        simple: props.simple, animate, checkResourceAvailability: false, showResourceHints: false,
        occupied: previousGame.units.some(u => u.x === oldTile.x && u.y === oldTile.y && isUnitVisible(previousGame, u, 0)),
        landscape: changingGround(!!previousSite), standingStock: continuingStock, knownTiles: previousExplored })}
      next={renderScenery({ ...props, pressAt: undefined, animate, checkResourceAvailability: false,
        landscape: changingGround(!!site), standingStock: continuingStock })} /> : scene}
  </>;
}
