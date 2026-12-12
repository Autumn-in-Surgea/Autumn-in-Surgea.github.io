import type { ReactNode } from "react";
import type { BufferGeometry } from "three";
import { BUILDINGS } from "../game/data/config";
import type { MonumentId, Tile } from "../game/types";
import { mooringDeck, type BuildingVisualTier } from "./buildingVisualTier";
import { Miniature } from "./miniature";
import { terrainHeight } from "./terrainElevation";
import { useTerritoryMaterial } from "./territoryMaterials";

interface ShoreProps {
  tile: Tile;
  tiles: readonly Tile[];
  size: number;
  explored: ReadonlySet<number>;
}

const timber = "#925139", iron = "#3a4663", stone = "#efdbb8", footing = "#686984";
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
  // The wharf end tucks under the solid pier between the warehouse and the crane.
  const x = -.018, radius = .054 + .009*tier;
  const y = (t: number) => mooringDeck + (rise+.003-mooringDeck)*t;
  const z = (t: number) => -.148 - .352*t;
  const plank = tier === 3 ? "#f3dcba" : "#ffcb82";
  for (let i = 0; i < 6; i++) {
    const a = i/6, b = (i+1)/6;
    m.face(i%2 ? plank : tier === 3 ? "#ddba96" : "#e89a53", [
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
  // Keep the bearing surfaces at the same height as outer works arrive.
  function island(x: number, z: number, width: number, depth: number, paving = stone, rim = footing) {
    m.part("bevel",rim,x,(y+tide-.013)/2,z,width+.027,y-tide-.013,depth+.027);
    m.part("bevel",paving,x,y-.008,z,width,.016,depth);
    // Sloping breakwaters have a separate line of coping stones.
    for (const side of [-1,1]) {
      m.box(footing,x+side*width*.497,y-.015,z,.017,.012,depth*.753);
      m.box(footing,x,y-.015,z+side*depth*.497,width*.753,.012,.017);
      for (const fraction of [-.274,0,.274]) {
        m.box(paving,x+side*width*.493,y-.014,z+depth*fraction,.027,.026,.041);
        m.box(paving,x+width*fraction,y-.014,z+side*depth*.493,.041,.026,.027);
      }
    }
  }
  function wharf(x: number, z: number, width: number, depth: number) {
    m.box("#ebac69",x,y-.016,z,width,.032,depth);
    const count = Math.round(width/.063);
    for (let i=1; i<count; i++)
      m.box(timber,x+width*(i/count-.5),y,z,.004,.002,depth);
    for (const side of [-1,1])
      m.box(timber,x,y-.026,z+depth*side*.5,width,.024,.017);
    for (const end of [-1,1]) for (const dir of [-1,1]) {
      const dx = x + dir*(width/2-.028), dz = z + end*(depth/2-.028);
      m.part("octagon",timber,dx,(y+tide)/2,dz,.046,y-tide,.048);
      m.part("octagon",iron,dx,y-.038,dz,.053,.012,.054);
    }
  }
  switch (type) {
    case "altarOfPeace":
      island(0,0,.402+.087*tier,.404+.061*tier);
      break;
    case "emperorTomb":
      island(0,-.014,.546+.071*tier,.603+.038*tier,"#d3cad9");
      break;
    case "eyeOfGod": {
      const d = .412+.05*tier;
      m.part("octagon",footing,0,(y+tide)/2,0,d+.032,y-tide,d+.032);
      m.part("octagon",stone,0,y-.008,0,d,.016,d);
      if (tier === 3) {
        island(-.246,-.191,.241,.228);
        m.part("octagon",iron,-.303,y+.047,-.237,.053,.094,.053);
        m.part("gem","#ffbf41",-.303,y+.123,-.237,.062,.088,.062);
      }
      break;
    }
    case "gateOfPower":
      for (const side of [-1,1]) {
        const width = tier === 3 ? .381 : .23 + tier*.017;
        island(side*(.06+width/2),-.03,width,.335+tier*.04);
      }
      break;
    case "grandBazaar":
      wharf(0,-.165,.667+tier*.069,.402);
      wharf(0,.22,.709,.368);
      break;
    case "parkOfFortune":
      island(0,-.025,.515+tier*.082,.505+tier*.077,"#a8da5f","#ac7b52");
      for (const x of [-.139,.085,.206]) m.part("crown",footing,x,.008,.22+tier*.037,.097,.055,.082);
      break;
    case "towerOfWisdom":
      if (tier === 3) {
        island(0,.066,.442,.272);
        wharf(0,-.205,.734,.27);
      } else island(0,.016,.34+tier*.034,.353+tier*.026);
      break;
  }
  return m.finish();
}

const shared = new Map<string,BufferGeometry>();
function sharedGeometry(key: string, build: () => BufferGeometry) {
  let shape = shared.get(key);
  if (!shape) { shape=build(); shared.set(key,shape); }
  return shape;
}

export function Waterfront({ children, tier, ...props }: ShoreProps & { tier: BuildingVisualTier; children: ReactNode }) {
  const material = useTerritoryMaterial();
  const { building,terrain } = props.tile;
  if (terrain !== "shallow" && terrain !== "deep") return <>{children}</>;
  if (building === "port") {
    const shore = portShore(props);
    if (!shore) return <>{children}</>;
    const gangway = sharedGeometry(`gangway:${tier}:${shore.rise}`, ()=>portGangway(shore.rise,tier));
    return <group rotation={[0,shore.rotation,0]}>
      {children}
      <mesh name="port-gangway" geometry={gangway} material={material} castShadow receiveShadow dispose={null} />
    </group>;
  }
  if (!building || !BUILDINGS[building].monument) return <>{children}</>;
  const monument = building as MonumentId;
  const bed = sharedGeometry(`shore:${monument}:${tier}`, ()=>waterMonument(monument,tier));
  return <>
    <mesh name="monument-waterline" geometry={bed} material={material} castShadow receiveShadow dispose={null} />
    <group position-y={monumentDeck[monument]}>{children}</group>
  </>;
}
