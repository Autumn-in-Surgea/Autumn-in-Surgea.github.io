import { createContext, memo, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { anchor, bearing, pitch, Plates, scaleOf, type Plate } from "./atlas/plates";
import { BOARD_FACILITY_SCALE } from "./buildingVisualTier";
import { hub, millScale } from "./atlas/works";
import { project } from "./atlas/iso";
import { siteLandscape, terrainLayout, type developedLandscape } from "./landscape";
import { usePlaybackClock } from "./playbackClock";
import type { BuildingId, City, GameState, Player, Tile } from "../game/types";
import { bridgeDeckHeight, type BuildingVisualTier } from "./buildingVisualTier";
import { getNation, type NationId } from "../nations/registry";
import { cityLayoutSeed } from "../nations/models";
import { cityAppearance, boardColorForOwner, MODEL_SETS } from "./factionModels";
import { CityGeometryCache } from "./cityGeometryCache";
import { OutsideSight, outsideSightBrightness, useClippedMaterial, useTerritoryMaterial } from "./territoryMaterials";

const Library = createContext<{ plates: Plates; cities: CityGeometryCache } | null>(null);

// Share prototypes between equal tiles, including during panning. Their lifetime
// is one scene so customized faction colours do not accumulate between matches.
export function WorldModelLibrary({ game, children }: { game: GameState; children: ReactNode }) {
  const [models] = useState(() => ({ plates: new Plates(), cities: new CityGeometryCache() }));
  useLayoutEffect(() => {
    const keys = game.cities.map(city => {
      const tile = game.tiles[city.y * game.options.size + city.x];
      return cityModel(city, game.players, game.options.seed, tile.terrainVariant).key;
    });
    models.cities.keep(new Set(keys));
    return () => models.cities.keep(new Set());
  }, [models, game]);
  useEffect(() => {
    // A first pinch into the 64×64 survey should not need to sculpt every
    // town in the same frame. Spread known, distant models across idle slices.
    if (!window.requestIdleCallback || game.cities.length < 8) return;
    const known = new Set(game.players[0].explored);
    let index = 0;
    const prepare = (idle: IdleDeadline) => {
      const stop = performance.now() + 3;
      while (index < game.cities.length && idle.timeRemaining() > 1 && performance.now() < stop) {
        const city = game.cities[index++];
        const id = city.y * game.options.size + city.x;
        if (!known.has(id)) continue;
        const { key, modelSet, color, level, capital, walls, layout } =
          cityModel(city, game.players, game.options.seed, game.tiles[id].terrainVariant);
        models.cities.get(key, true, () => MODEL_SETS[modelSet].city(color, level, capital, walls, layout, true));
      }
      if (index < game.cities.length) handle = window.requestIdleCallback(prepare);
    };
    let handle = window.requestIdleCallback(prepare);
    return () => window.cancelIdleCallback(handle);
  }, [models, game]);
  useEffect(() => () => models.plates.dispose(),[models]);
  return <Library.Provider value={models}>{children}</Library.Provider>;
}

export function usePlates() {
  return useContext(Library)!.plates;
}

const ignoreRaycast = () => {};
const rotation: [number,number,number,"YXZ"] = [pitch,bearing,0,"YXZ"];
const base = anchor(60,.198), middle = anchor(60,.273), front = anchor(60,.342);

function Drawing({art}: {art:Plate}) {
  const atlas = usePlates();
  const dimmed = useContext(OutsideSight);
  const material = useClippedMaterial(atlas.get(art,dimmed ? outsideSightBrightness : 1));
  if (art.kind==="facility" && art.type==="bridge")
    return <mesh geometry={atlas.span} material={material} position-y={bridgeDeckHeight} raycast={ignoreRaycast} dispose={null} />;
  const ground = art.kind==="forest" || art.kind==="mountain";
  return <mesh name={art.kind} geometry={atlas.sheet} material={material} rotation={rotation}
    position={ground || art.kind==="facility" && art.type==="port" ? base : art.kind==="resource" ? middle : front} renderOrder={ground ? -.12 : art.kind==="resource" ? 0 : .12}
    raycast={ignoreRaycast} dispose={null} />;
}

export function WorksiteTerrain({tile,part="developed"}: {
  tile: Tile; site: NonNullable<ReturnType<typeof siteLandscape>>;
  part?: Parameters<typeof developedLandscape>[2]; simple:boolean;
}) {
  if (tile.terrain!=="forest" && tile.terrain!=="mountain") return null;
  return <Drawing art={{kind:tile.terrain,nation:tile.terrainVariant,layout:terrainLayout(tile),loggingTurns:tile.loggingTurns,layer:part}} />;
}

export const TerrainDetails = memo(function TerrainDetails({ tile }: { tile: Tile; simple?: boolean }) {
  if (tile.cityId || tile.lighthouse || (tile.terrain!=="forest" && tile.terrain!=="mountain")) return null;
  return <Drawing art={{kind:tile.terrain,nation:tile.terrainVariant,layout:terrainLayout(tile),loggingTurns:tile.loggingTurns,layer:tile.building?"developed":"native"}} />;
});

export const Resources = memo(function Resources({tile,highlight}: {simple:boolean;tile:Tile;highlight:boolean}) {
  if (!tile.resource || tile.cityId || tile.building) return null;
  return <Drawing art={{kind:"resource",type:tile.resource,hint:highlight}} />;
});

export function NativeStock({section}: {tile:Tile;section:"remaining" | "extracted";simple:boolean}) {
  return <Drawing art={{kind:"resource",type:"ore",section}} />;
}

function cityModel(city: City, players: readonly Player[], seed: string, terrainVariant: Tile["terrainVariant"]) {
  const { modelSet, color: savedColor, level, capital, walls } = cityAppearance(players, city, terrainVariant);
  // Previously saved campaigns carry the old palette. Repaint without touching their serialized fields.
  const color = city.owner === null ? savedColor : getNation(players[city.owner]?.civilization)?.color ?? savedColor;
  const layout = cityLayoutSeed(seed, city);
  const key = `${modelSet}:${color}:${level}:${capital}:${walls}:${layout}`;
  return { key, modelSet, color, level, capital, walls, layout };
}

export const CityModel = memo(function CityModel({ city, players, seed, terrainVariant, simple }: {
  simple: boolean;
  city: City; players: readonly Player[]; seed: string; terrainVariant: Tile["terrainVariant"];
}) {
  const cache = useContext(Library)!.cities;
  const material = useTerritoryMaterial();
  const { key, modelSet, color, level, capital, walls, layout } = cityModel(city, players, seed, terrainVariant);
  const geometry = cache.get(key, simple, () => MODEL_SETS[modelSet].city(color, level, capital, walls, layout, simple));
  useLayoutEffect(() => cache.retain(key), [cache, key]);
  return <mesh scale={BOARD_FACILITY_SCALE} geometry={geometry} material={material} castShadow receiveShadow dispose={null} />;
});

function WindmillRotor({ tier, tileId }: { tier: BuildingVisualTier; tileId: number }) {
  const rotor = useRef<Group>(null);
  const atlas = usePlates();
  const material = useClippedMaterial(atlas.get({kind:"rotor"},useContext(OutsideSight) ? outsideSightBrightness : 1));
  const clock = usePlaybackClock();
  const scale = scaleOf(tier);
  useFrame(() => { if(rotor.current) rotor.current.rotation.z = tileId*.617 - clock.time*.00068; });
  const [u,v] = project(...hub);
  // The vane turns in the vertical XY wall plane, around the same axle
  // as the static drawing. Rotating in screen space flattens the circle.
  return <group position={anchor(60+v*scale,.35,60+u*scale)} scale={scale*millScale}>
    <group ref={rotor}>
      <mesh name="windmill-rotor" renderOrder={.15} material={material} geometry={atlas.sheet} raycast={ignoreRaycast} dispose={null} />
    </group>
  </group>;
}

function TownModel({ nation, color, tier, simple, layoutSeed }: {
  nation: NationId; color: string; tier: BuildingVisualTier; simple: boolean; layoutSeed: number;
}) {
  const cache = useContext(Library)!.cities;
  const material = useTerritoryMaterial();
  const key = `town:${nation}:${color}:${tier}:${layoutSeed}`;
  const geometry = cache.get(key, simple, () =>
    MODEL_SETS[nation].building("town", color, tier, false, false, simple, layoutSeed));
  useLayoutEffect(() => cache.retain(key), [cache, key]);
  return <mesh name="town" scale={BOARD_FACILITY_SCALE} geometry={geometry} material={material} castShadow receiveShadow dispose={null} />;
}

export const BuildingModel = memo(function BuildingModel({ type,tier,players,owner,rotorTile,simple,portSide,openField,layoutSeed = 0 }: {
  simple:boolean; players:readonly Player[];owner:Tile["owner"];type:BuildingId;
  tier:BuildingVisualTier;includeNativeStock?:boolean;rotorTile?:number;portSide?:number;layoutSeed?:number;openField?:boolean;
}) {
  const color = owner===null ? "#a8a48a" : boardColorForOwner(players,owner);
  const pack = owner === null ? undefined : getNation(players[owner]?.civilization);
  const nation = pack?.id ?? "imperia";
  if (type === "town") {
    const roof = pack?.color ?? (owner === null ? color : players[owner]?.color ?? color);
    return <TownModel nation={nation} color={roof} tier={tier} simple={simple} layoutSeed={layoutSeed} />;
  }
  const moving = type==="farm" && rotorTile!==undefined;
  return <>
    <Drawing art={{kind:"facility",type,tier,color,moving,nation,portSide,openField:openField || undefined}} />
    {moving && <WindmillRotor tier={tier} tileId={rotorTile} />}
  </>;
});

export const RuinModel = () => <Drawing art={{kind:"ruin"}} />;
export const LighthouseModel = () => <Drawing art={{kind:"lighthouse"}} />;
