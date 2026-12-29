import { memo, useLayoutEffect, useRef } from "react";
import { Color, InstancedMesh, Object3D } from "three";
import type { GameState } from "../game/types";
import { getVisibleResource, isTerritoryResourceAvailable } from "../game/rules/engine";
import { terrainHeight, terrainCapOffset } from "./terrainElevation";
import { terrainLayout } from "./landscape";
import { anchor, bearing, pitch, type Plate } from "./atlas/plates";
import { sightBrightness } from "./territoryMaterials";
import { usePlates } from "./worldModels";

type Batch = { art: Plate; tiles: number[] };

/** At map scale, draw static illustrations in groups instead of dropping
 * everything outside a circle of N tiles. Units, roads, towns and construction
 * still use the detailed path. Hidden terrain never enters the groups. */
export function planOverview(game: GameState, known: ReadonlySet<number>, occupied: ReadonlySet<number>,
  changing: ReadonlyMap<number, unknown> | undefined, hints: boolean) {
  const batches = new Map<string, Batch>();
  const detailed = new Set<number>();
  const add = (id: number, art: Plate) => {
    const key = JSON.stringify(art);
    let batch = batches.get(key);
    if (!batch) {
      batch = { art, tiles: [] };
      batches.set(key, batch);
    }
    batch.tiles.push(id);
  };
  for (const id of known) {
    const tile = game.tiles[id];
    if (tile.cityId || tile.building || tile.road || tile.ruin || tile.lighthouse ||
        occupied.has(id) || changing?.has(id)) {
      detailed.add(id);
      continue;
    }
    if (tile.terrain === "forest" || tile.terrain === "mountain")
      add(id, {kind:tile.terrain, nation:tile.terrainVariant, layout:terrainLayout(tile), layer:"native"});
    const type = getVisibleResource(game,tile,0);
    if (type) add(id,{kind:"resource",type,hint:hints && isTerritoryResourceAvailable(game,tile,0)});
  }
  return { batches, detailed };
}

const groundPosition = anchor(60,.198), goodsPosition = anchor(60,.273);
const noPick = () => {};

const IllustrationBatch = memo(function IllustrationBatch({ batch, game, sight }: {
  batch: Batch; game: GameState; sight?: ReadonlySet<number>;
}) {
  const mesh = useRef<InstancedMesh>(null);
  const atlas = usePlates();
  const resource = batch.art.kind === "resource";
  useLayoutEffect(() => {
    const target = mesh.current!;
    const center = (game.options.size - 1) / 2;
    const transform = new Object3D();
    transform.rotation.set(pitch,bearing,0,"YXZ");
    const color = new Color();
    for (let i=0; i<batch.tiles.length; i++) {
      const id = batch.tiles[i], tile = game.tiles[id];
      transform.position.set(tile.x-center,terrainHeight(tile)+terrainCapOffset,tile.y-center)
        .add(resource ? goodsPosition : groundPosition);
      transform.updateMatrix();
      target.setMatrixAt(i,transform.matrix);
      target.setColorAt(i,color.setScalar(sightBrightness(id,sight)));
    }
    target.instanceMatrix.needsUpdate = true;
    if (target.instanceColor) target.instanceColor.needsUpdate = true;
    target.computeBoundingSphere();
  },[atlas,batch,game,resource,sight]);
  return <instancedMesh ref={mesh} args={[atlas.sheet,atlas.get(batch.art),batch.tiles.length]}
    renderOrder={resource ? 0 : -.12} raycast={noPick} />;
});

export const Overview = memo(function Overview({ batches, game, sight }: {
  batches: Map<string, Batch>; game: GameState; sight?: ReadonlySet<number>;
}) {
  return <>{[...batches].map(([key,batch]) =>
    <IllustrationBatch key={key} batch={batch} game={game} sight={sight} />)}</>;
});
