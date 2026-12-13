import { createContext, memo, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3, type BufferGeometry, type Group, type MeshStandardMaterial } from "three";
import { windmillHub, windmillRotor } from "../nations/_shared/danubian/workyards";
import { usePlaybackClock } from "./playbackClock";
import type { BuildingId, City, Player, Resource, Tile } from "../game/types";
import { resourceTurn, siteLandscape, terrainLayout, type developedLandscape } from "./landscape";
import type { BuildingVisualTier } from "./buildingVisualTier";
import { getNation, factionForOwner } from "../nations/registry";
import { getTerrainAssets, representativeTerrain, structureVariant, type NationModels } from "../nations/models";
import { cityAppearance, boardColorForOwner, MODEL_SETS } from "./factionModels";
import { useTerritoryMaterial } from "./territoryMaterials";
import { makeGlowGeometry, resourceSilhouetteMask, silhouetteGlowProps, writeSilhouette } from "./silhouetteGlow";

const Library = createContext<Map<string, BufferGeometry> | null>(null);

// Share prototypes between equal tiles, including during panning. Their lifetime
// is one scene so customized faction colours do not accumulate between matches.
export function WorldModelLibrary({ children }: { children: ReactNode }) {
  const [models] = useState(() => new Map<string, BufferGeometry>());
  useEffect(() => () => { for (const geometry of models.values()) geometry.dispose(); }, [models]);
  return <Library.Provider value={models}>{children}</Library.Provider>;
}

// Resources write during the opaque pass. Their glow draws before the unit
// layer clears board depth and stencil to bring the pieces to the foreground.
const harvestOutline = silhouetteGlowProps(resourceSilhouetteMask, 0.5);
const harvestMaterials = new WeakMap<MeshStandardMaterial, MeshStandardMaterial>();

function harvestMaterial(base: MeshStandardMaterial) {
  let material = harvestMaterials.get(base);
  if (!material) {
    material = writeSilhouette(base.clone(), resourceSilhouetteMask);
    harvestMaterials.set(base, material);
  }
  return material;
}

function Sculpture({ modelKey, build, highlight = false }: {
  modelKey: string;
  build: () => BufferGeometry;
  highlight?: boolean;
}) {
  const models = useContext(Library)!;
  const material = useTerritoryMaterial();
  let geometry = models.get(modelKey);
  if (!geometry) {
    geometry = build();
    models.set(modelKey, geometry);
  }
  if (geometry.getAttribute("position").count === 0) return null;
  let glow: BufferGeometry | undefined;
  if (highlight) {
    const key = `glow:${modelKey}`;
    glow = models.get(key);
    if (!glow) {
      glow = makeGlowGeometry(geometry);
      models.set(key, glow);
    }
  }
  return (
    <>
      <mesh geometry={geometry} material={highlight ? harvestMaterial(material) : material}
        castShadow receiveShadow dispose={null} />
      {glow && <mesh {...harvestOutline} name="harvest-highlight" geometry={glow} dispose={null} />}
    </>
  );
}

export function WorksiteTerrain({ tile, site, part = "developed", simple }: {
  tile: Tile; site: NonNullable<ReturnType<typeof siteLandscape>>;
  part?: Parameters<typeof developedLandscape>[2]; simple: boolean;
}) {
  const terrain = getTerrainAssets(tile.terrainVariant);
  const layout = terrainLayout(tile);
  return <Sculpture modelKey={`site:${tile.terrainVariant}:${site}:${part}:${simple}:${layout}`}
    build={() => terrain.developed(site, simple, part, layout)} />;
}

export const TerrainDetails = memo(function TerrainDetails({ tile, simple = false }: { tile: Tile; simple?: boolean }) {
  if (tile.cityId || tile.lighthouse) return null;
  if (tile.building) {
    const site = siteLandscape(tile);
    return site && <WorksiteTerrain tile={tile} site={site} simple={simple} />;
  }
  const build = getTerrainAssets(tile.terrainVariant).details[tile.terrain];
  const layout = terrainLayout(tile);
  return build ? <Sculpture modelKey={`terrain:${tile.terrainVariant}:${tile.terrain}:${simple}:${layout}`}
    build={() => build(simple, layout)} /> : null;
});

function DriftingShoal({ tileId, children }: { tileId: number; children: ReactNode }) {
  const school = useRef<Group>(null);
  const clock = usePlaybackClock();
  useFrame(() => {
    if (!school.current) return;
    const phase = clock.time * .0017 + tileId * 1.72;
    school.current.position.set(.042 * Math.sin(phase), 0, .022 * Math.cos(phase));
    school.current.rotation.y = .17 * Math.sin(phase + .4);
  });
  return <group ref={school}>{children}</group>;
}

// Faction-specific groves contain the same resources. Share both the mesh
// and its glow while allowing a nation to supply its own sculptor later.
function resourceSculpture(tile: Tile, kind: Resource, simple: boolean, highlight = false) {
  const terrain = getTerrainAssets(tile.terrainVariant);
  const variant = terrain.resource === representativeTerrain.resource ? "shared" : tile.terrainVariant;
  return <Sculpture modelKey={`resource:${variant}:${kind}:${simple}`}
    build={() => terrain.resource(kind, simple)} highlight={highlight} />;
}

export const Resources = memo(function Resources({ tile, highlight, animate, simple }: {
  simple: boolean;
  tile: Tile;
  highlight: boolean;
  animate: boolean;
}) {
  const kind = tile.resource;
  if (!kind || tile.cityId || tile.building) return null;
  const model = resourceSculpture(tile,kind,simple,highlight);
  if (kind === "fish" && animate) return <DriftingShoal tileId={tile.id}>{model}</DriftingShoal>;
  const turn = resourceTurn(kind, tile);
  return turn ? <group rotation-y={turn}>{model}</group> : model;
});

export function NativeStock({ tile, kind, section, simple }: {
  simple: boolean;
  tile: Tile; kind: "crop" | "ore"; section: "remaining" | "extracted";
}) {
  if (kind === "crop") return section === "extracted" ? null : resourceSculpture(tile,kind,simple);
  const terrain = getTerrainAssets(tile.terrainVariant);
  const variant = terrain.mineSeams === representativeTerrain.mineSeams ? "shared" : tile.terrainVariant;
  return <Sculpture modelKey={`stock:${variant}:${kind}:${section}:${simple}`}
    build={() => terrain.mineSeams(section, simple)} />;
}

export const CityModel = memo(function CityModel({ city, players, seed, terrainVariant, simple }: {
  simple: boolean;
  city: City; players: readonly Player[]; seed: string; terrainVariant: Tile["terrainVariant"];
}) {
  const { modelSet, color: savedColor, level, capital, walls } = cityAppearance(players, city, terrainVariant);
  // Previously saved campaigns carry the old palette. Repaint without touching their serialized fields.
  const color = city.owner === null ? savedColor : getNation(players[city.owner]?.civilization)?.color ?? savedColor;
  const models: NationModels = MODEL_SETS[modelSet];
  const variant = structureVariant(models, seed, city);
  return <Sculpture modelKey={`city:${modelSet}:${color}:${level}:${capital}:${walls}:${variant ?? ""}:${simple}`}
    build={() => models.city(color, level, capital, walls, variant, simple)} />;
});

const rotorAxis = new Vector3(-Math.SQRT1_2, 0, Math.SQRT1_2);

function WindmillRotor({ color, tier, tileId }: { color: string; tier: BuildingVisualTier; tileId: number }) {
  const rotor = useRef<Group>(null);
  const clock = usePlaybackClock();
  // A stable phase keeps neighbouring mills independent through panning and upgrades.
  const phase = tileId * .617;
  useFrame(() => rotor.current?.setRotationFromAxisAngle(rotorAxis, phase - clock.time * .00068));
  return <group name="windmill-rotor" ref={rotor} position={windmillHub(tier)}>
    <Sculpture modelKey={`windmill-rotor:${color}:${tier}`} build={() => windmillRotor(color, tier)} />
  </group>;
}

export const BuildingModel = memo(function BuildingModel({ type, tier, players, owner, includeNativeStock = true, rotorTile, simple }: {
  simple: boolean;
  players: readonly Player[]; owner: Tile["owner"];
  type: BuildingId; tier: BuildingVisualTier; includeNativeStock?: boolean; rotorTile?: number;
}) {
  const { modelSet } = factionForOwner(players, owner);
  const color = owner === null ? "#a8a48a" : boardColorForOwner(players, owner);
  const split = type === "windmill" && rotorTile !== undefined;
  return <>
    <Sculpture modelKey={`building:${modelSet}:${color}:${type}:${tier}:${includeNativeStock}:${split}:${simple}`}
      build={() => MODEL_SETS[modelSet].building(type, color, tier, includeNativeStock, split, simple)} />
    {split && <WindmillRotor color={color} tier={tier} tileId={rotorTile} />}
  </>;
});

export const RuinModel = () => <Sculpture modelKey="ruin" build={representativeTerrain.ruin} />;
export const LighthouseModel = () => <Sculpture modelKey="lighthouse" build={representativeTerrain.lighthouse} />;
