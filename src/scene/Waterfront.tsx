import type { ReactNode } from "react";
import type { BufferGeometry } from "three";
import { BUILDINGS } from "../game/data/config";
import type { MonumentId, Tile } from "../game/types";
import { facilitySize, mooringDeck, type BuildingVisualTier } from "./buildingVisualTier";
import { Miniature } from "./miniature";
import { terrainHeight } from "./terrainElevation";
import { useIllustrationMaterial } from "./territoryMaterials";

interface ShoreProps {
  tile: Tile;
  tiles: readonly Tile[];
  size: number;
  explored: ReadonlySet<number>;
}

const timber = "#925139", iron = "#626d77", stone = "#efdbb8", footing = "#686984";
const tide = -0.009;
const cardinal = [[0,-1],[-1,0],[0,1],[1,0]] as const;

// Face the back of the existing pier (-Z) toward a known bank. Prefer the
// shallowest gangway; equally good banks keep the same grid-based tie break.
export function portShore({ tile, tiles, size, explored }: ShoreProps) {
  let bank: { rotation: number; rise: number } | undefined;
  for (const [dx,dz] of cardinal) {
    const x = tile.x+dx, y = tile.y+dz;
    if (x<0 || y<0 || x>=size || y>=size) continue;
    const id = y*size+x;
    if (!explored.has(id)) continue;
    const next = tiles[id];
    if (next.terrain === "deep" || next.terrain === "shallow") continue;
    const rise = terrainHeight(next)-terrainHeight(tile);
    if (!bank || rise < bank.rise)
      bank = { rotation: Math.atan2(-dx,-dz), rise };
  }
  return bank;
}

export function portGangway(rise: number, tier: BuildingVisualTier) {
  const m = new Miniature();
  // The wharf end tucks under the crane platform.
  const x = -.018, radius = .054 + .009*tier;
  const y = (t: number) => mooringDeck + (rise+.003-mooringDeck)*t;
  const z = (t: number) => -.148 - .352*t;
  const plank = tier === 3 ? "#ecd1a3" : "#edb776";
  for (let i = 0; i < 6; i++) {
    const a = i/6, b = (i+1)/6;
    m.face(i%2 ? plank : tier === 3 ? "#ddba96" : "#d69c5c", [
      [x-radius,y(a),z(a)], [x+radius,y(a),z(a)], [x+radius,y(b),z(b)], [x-radius,y(b),z(b)],
    ]);
  }
  for (const dir of [-1,1]) {
    const edge = x + dir*radius;
    const rail = tier === 1 ? timber : iron;
    m.beam(rail,[edge,y(0)-.014,z(0)],[edge,y(1)-.014,z(1)+.005],.029);
    for (const t of [.23,.80]) {
      const h = y(t) + (tier === 1 ? .024 : .069);
      m.part("octagon",rail,edge,(tide+h)/2,z(t),.033,h-tide,.033);
      m.part("octagon",stone,edge,h,z(t),.037,.014,.037);
    }
    // The fixings stay inside the gangway. Beam ends stop short of the
    // bank so the final board always meets the exact height of the road.
    for (const t of [.23,.8]) {
      m.box(iron,edge,y(t)-.037,z(t),.045,.02,.044);
      m.box(stone,edge+dir*.021,y(t)-.018,z(t),.009,.012,.012);
      m.beam(timber,[edge,.018,z(t)],[edge,y(.51)-.021,z(.51)],.017);
    }
    if (tier > 1) {
      m.beam(rail,[edge,y(.23)+.048,z(.23)],[edge,y(.80)+.048,z(.80)],.016);
      for (const t of [.374,.516,.658])
        m.box(rail,edge,y(t)+.022,z(t),.011,.054,.011);
    }
    if (tier === 3)
      m.beam(iron,[x+dir*.031,y(0)+.003,z(0)],[x+dir*.031,y(1)+.003,z(1)+.006],.009);
  }
  return m.finish();
}

const monumentDeck: Record<MonumentId,number> = {
  altarOfPeace: .034, emperorTomb: .048, eyeOfGod: .063, gateOfPower: .044,
  grandBazaar: .076, parkOfFortune: .031, towerOfWisdom: .046,
};

export function waterMonument(type: MonumentId, tier: BuildingVisualTier) {
  const m = new Miniature(), y = monumentDeck[type];
  // One narrow curb around the monument's octagonal plinth, even at high tiers.
  const width = .756*facilitySize(tier);
  m.part("octagon",footing,0,(y+tide-.014)/2,0,width+.027,y-tide-.014,width+.027);
  m.part("octagon",stone,0,y-.008,0,width,.016,width);
  return m.finish();
}

const shared = new Map<string,BufferGeometry>();
function sharedGeometry(key: string, build: () => BufferGeometry) {
  let shape = shared.get(key);
  if (!shape) { shape=build(); shared.set(key,shape); }
  return shape;
}

export function Waterfront({ children, tier, ...props }: ShoreProps & { tier: BuildingVisualTier; children: ReactNode }) {
  const material = useIllustrationMaterial();
  const { building,terrain } = props.tile;
  if (terrain !== "shallow" && terrain !== "deep") return <>{children}</>;
  if (building === "port") {
    const shore = portShore(props);
    if (!shore) return <>{children}</>;
    const gangway = sharedGeometry(`gangway:${tier}:${shore.rise}`, ()=>portGangway(shore.rise,tier));
    return <>
      {children}
      <group rotation={[0,shore.rotation,0]}>
      <mesh name="port-gangway" geometry={gangway} material={material} dispose={null} />
      </group>
    </>;
  }
  if (!building || !BUILDINGS[building].monument) return <>{children}</>;
  const monument = building as MonumentId;
  const bed = sharedGeometry(`shore:${monument}:${tier}`, ()=>waterMonument(monument,tier));
  return <>
    <mesh name="monument-waterline" geometry={bed} material={material} dispose={null} />
    <group position-y={monumentDeck[monument]}>{children}</group>
  </>;
}
