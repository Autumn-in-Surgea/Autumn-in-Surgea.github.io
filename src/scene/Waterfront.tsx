import type { ReactNode } from "react";
import type { BufferGeometry } from "three";
import { BUILDINGS } from "../game/data/config";
import type { MonumentId, Tile } from "../game/types";
import { BOARD_FACILITY_SCALE, facilitySize, mooringDeck, scaleOf, type BuildingVisualTier } from "./buildingVisualTier";
import { Miniature } from "./miniature";
import type { portShore } from "./portLayout";
import { useIllustrationMaterial } from "./territoryMaterials";

export { portShore } from "./portLayout";

const timber = "#925139", iron = "#626d77", stone = "#efdbb8", footing = "#686984";
const tide = -0.009;

export function portGangway(rise: number, tier: BuildingVisualTier) {
  const m = new Miniature();
  // The outer edge of the pier meets the shore without crossing the berth.
  const x = 0, radius = .047 + .004*tier;
  const join = .38 * scaleOf(tier);
  const y = (t: number) => mooringDeck + (rise+.003-mooringDeck)*t;
  const z = (t: number) => -join - (.5 - join)*t;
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
      const h = y(t) + (tier === 1 ? .015 : .028);
      m.part("octagon",rail,edge,(tide+h)/2,z(t),.033,h-tide,.033);
      m.part("octagon",stone,edge,h,z(t),.037,.014,.037);
    }
    if (tier > 1) m.beam(rail,[edge,y(.23)+.022,z(.23)],[edge,y(.80)+.022,z(.80)],.009);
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

export function Waterfront({ children, tier, tile, shore }: {
  tile: Tile; shore: ReturnType<typeof portShore>; tier: BuildingVisualTier; children: ReactNode;
}) {
  const material = useIllustrationMaterial();
  const { building,terrain } = tile;
  if (terrain !== "shallow" && terrain !== "deep") return <>{children}</>;
  if (building === "port") {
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
    <mesh name="monument-waterline" scale={[BOARD_FACILITY_SCALE,1,BOARD_FACILITY_SCALE]} geometry={bed} material={material} dispose={null} />
    <group position-y={monumentDeck[monument]}>{children}</group>
  </>;
}
