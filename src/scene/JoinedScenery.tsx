import { memo, useEffect, useMemo } from "react";
import { BufferGeometry, DoubleSide, Float32BufferAttribute, MeshBasicMaterial } from "three";
import type { GameState, Tile } from "../game/types";
import { terrainCapOffset, terrainHeight } from "./terrainElevation";
import { sightBrightness } from "./territoryMaterials";
import { anchor } from "./atlas/plates";
import { cell, columns, continuitySheet, ink, padding, rockInk, rows, treeInk } from "./atlas/continuity";
import { east, south, edgeNoise, hasFilledCorner, type Motif, type Neighbourhood } from "./sceneryContinuity";
import { berthSide } from "./portLayout";

interface Props {
  game: GameState;
  joins: Neighbourhood;
  explored: ReadonlySet<number>;
  sight?: ReadonlySet<number>;
}
const noPick = () => {};
const right = anchor(60,0,160), down = anchor(160,0), lift = anchor(60,.23);
const groundY = (tile: Tile) => terrainHeight(tile) + terrainCapOffset + .0018;
const along = [east,south] as const;
const corners = [[0,0],[1,0],[1,1],[0,1]] as const;
const inset = padding/cell;

class Stamps {
  positions: number[] = [];
  uvs: number[] = [];
  light: number[] = [];
  indices: number[] = [];
  stamp(index: number, brightness: number, x: number, y: number, z: number,
    width: number, depth: number, turn = false, upright = false, from = 0, to = 1, top = 0, bottom = 1) {
    const start = this.positions.length/3;
    const u = index%columns, v = Math.floor(index/columns);
    for (const [a,b] of corners) {
      const s = a ? to : from, t = b ? bottom : top;
      const dx = (s-.5)*width, dz = (t-.5)*depth;
      if (upright) this.positions.push(
        x + lift.x + dx*right.x + dz*down.x, y + lift.y + dz*down.y, z + lift.z + dx*right.z + dz*down.z);
      else this.positions.push(x+(turn ? dz : dx),y,z+(turn ? dx : dz));
      this.light.push(brightness,brightness,brightness);
      this.uvs.push((u+inset+s*(1-2*inset))/columns,1-(v+inset+t*(1-2*inset))/rows);
    }
    this.indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  geometry() {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.positions,3));
    g.setAttribute("uv", new Float32BufferAttribute(this.uvs,2));
    g.setAttribute("color", new Float32BufferAttribute(this.light,3));
    g.setIndex(this.indices);
    return g;
  }
}

// Paint one continuous interior for each closed square. Split the ground
// into quarters only where the four tiles differ in light or elevation.
function fillCorner(props: Props, ground: Stamps, id: number, land: boolean, item: Motif | null) {
  const { game, sight } = props;
  const size = game.options.size, tile = game.tiles[id];
  const x = tile.x - size/2 + 1, z = tile.y - size/2 + 1;
  const tiles = [tile,game.tiles[id+1],game.tiles[id+size],game.tiles[id+size+1]];
  const y = groundY(tile), light = sightBrightness(id,sight);
  const even = tiles.every(t=>groundY(t) === y && sightBrightness(t.id,sight) === light);
  function floor(index: number, width: number) {
    if (even) return ground.stamp(index,light,x,y,z,width,width);
    tiles.forEach((t,i)=>{
      const u = (i%2)*.5, v = i>=2 ? .5 : 0;
      ground.stamp(index,sightBrightness(t.id,sight),x,groundY(t),z,width,width,false,false,u,u+.5,v,v+.5);
    });
  }
  if (land && !tiles.some(t=>t.lighthouse || t.cityId))
    floor(tile.terrain === "forest" ? ink.grass : ink.scree,1.63);
  // Joined furrows already cover the entire farm interior.
  if (!item || item === "farm") return;
  if (item === "crop" || item === "fruit") {
    floor(item === "crop" ? ink.grain : ink.orchard,1.74);
  } else if (tile.terrain === "shallow" || tile.terrain === "deep") {
    floor(ink.pool,1.48);
  } else if (item === "mine" || item === "lumberHut" || item === "ore") {
    floor(ink.clearing,1.52);
  } else if (!land) {
    floor(item === "animal" ? ink.grass : ink.courtyard,1.1);
  }
}

function commonGround(motif: Motif, tile: Tile) {
  switch (motif) {
    case "farm": case "crop": case "fruit": return;
    case "animal": return ink.meadow;
    case "mine": return ink.cut;
    case "lumberHut": return ink.timber;
    case "ore": return ink.ore;
    case "fish": return ink.fish;
    case "port": case "starfish": case "bridge": case "waterTemple": return ink.shoal;
    case "factory": return ink.yard;
    case "granary": case "ruin": return ink.paving;
    default: return tile.terrain === "shallow" || tile.terrain === "deep" ? ink.shoal : ink.garden;
  }
}

// Emit each shared edge once. A pass through a mountain ridge and a vein of
// ore can coincide. No extra piece, selector, road or clickable building.
export function joinGeometry(props: Props) {
  const {game,joins,explored,sight} = props;
  const ground = new Stamps(), growth = new Stamps();
  const {size} = game.options, center = (size-1)/2;
  for (const id of explored) {
    const tile = game.tiles[id], object = joins.motifs[id], mask = joins.objects[id];
    const x = tile.x-center, z = tile.y-center, y = groundY(tile);
    const light = sightBrightness(id,sight);
    if (mask && object === "farm") ground.stamp(ink.farm+mask,light,x,y,z,1,1);
    if (mask && (object === "crop" || object === "fruit"))
      ground.stamp(ink[object]+(id&15),light,x,y,z,1,1);
    const wood = tile.terrain === "forest", ridge = tile.terrain === "mountain";
    const square = (wood || ridge) && hasFilledCorner(joins.ground,id,size);
    const shared = object && hasFilledCorner(joins.objects,id,size) ? object : null;
    if (square || shared) fillCorner(props,ground,id,square,shared);
    for (const dir of along) {
      const land = (wood || ridge) && (joins.ground[id] & dir);
      const joined = !!(mask & dir);
      if (!land && !joined) continue;
      const turn = dir === south;
      const other = game.tiles[id+(turn ? size : 1)];
      const endLight = sightBrightness(other.id, sight), endY = groundY(other);
      const midX = turn ? x : x+.5, midZ = turn ? z+.5 : z;
      const r = edgeNoise(joins.seed,id,dir), q = edgeNoise(joins.seed,id,dir+2);
      const sway = (r-.5)*.265;
      function floor(index:number, width:number, depth:number, shift=0, rise=0) {
        const a = midX+(turn ? shift : 0), b = midZ+(turn ? 0 : shift);
        if (light === endLight && y === endY)
          ground.stamp(index,light,a,y+rise,b,width,depth,turn);
        else {
          ground.stamp(index,light,a,y+rise,b,width,depth,turn,false,0,.5);
          ground.stamp(index,endLight,a,endY+rise,b,width,depth,turn,false,.5,1);
        }
      }
      function plant(index:number, dx:number, dz:number, width:number) {
        growth.stamp(index, dx>0 ? endLight : light, midX+(turn ? dz : dx),
          dx>0 ? endY : y, midZ+(turn ? dx : dz),width,width,false,true);
      }
      const road = tile.road && other.road;
      if (land && !tile.cityId && !other.cityId && !tile.lighthouse && !other.lighthouse) {
        floor(wood ? ink.wood : ink.ridge,1.12,1.16+.07*r,sway*.38);
        const palette = r < .5 ? tile.terrainVariant : other.terrainVariant;
        const site = !!(tile.building || other.building);
        // The small crown or saddle fills a gap between two larger masses.
        // Keep roads clear, and leave the cut face exposed at working sites.
        const offset = road ? (r<.5 ? -.235 : .235) : sway;
        if (wood) {
          plant(treeInk(palette),(q-.5)*.12,offset,(site ? .45 : .64)+q*.17);
          if (!site && !road && q>.58) plant(treeInk(palette),.053,r>.5 ? -.19 : .19,.45+r*.12);
        } else {
          plant(rockInk(palette),(q-.5)*.113,offset,(site || road ? .55 : .74)+.18*r);
        }
      }
      if (joined && object) {
        const groundInk = commonGround(object,tile);
        if (groundInk !== undefined) floor(groundInk,.98,1.09+.14*r,sway*.5);
        if (object === "crop" || object === "fruit") {
          const fruit = object === "fruit", sprig = fruit ? ink.leaf : ink.ears;
          floor(ink[object]+Math.floor(r*16),1.18,1.21+.15*q,sway*.45);
          const off = (q-.5)*.39;
          plant(sprig,off,sway*1.34,(fruit ? .32 : .42)+.14*r);
          if (r>.61) plant(sprig,off-.127,-sway-.105,(fruit ? .21 : .3)+r*.07);
        }
        if (object === "farm" && !road && q>.28)
          plant(ink.ears,sway,(q-.5)*.46,.39+.21*q);
        if (object === "town" || groundInk === ink.garden)
          plant(treeInk(tile.terrainVariant),.066,r>.5 ? .2 : -.2,.395+q*.115);
        if (object === "port") {
          const side = berthSide(game,tile,explored);
          // Extend only collinear piers. Opposing harbours keep a fairway.
          if (side === berthSide(game,other,explored)) floor(ink.quay,.722,.76,side*.303,.057);
        }
      }
    }
  }
  return [ground.geometry(),growth.geometry()];
}

// A unit step or a diplomacy change can replace the game snapshot without
// changing a single brush stroke. Retain both GPU buffers in that case.
function sameScenery(a: Props, b: Props) {
  if (a.game.options.size !== b.game.options.size || a.joins.seed !== b.joins.seed ||
      a.explored.size !== b.explored.size) return false;
  for (const id of a.explored) {
    if (!b.explored.has(id) || a.joins.motifs[id] !== b.joins.motifs[id] ||
        sightBrightness(id,a.sight) !== sightBrightness(id,b.sight)) return false;
    const t = a.game.tiles[id], u = b.game.tiles[id];
    if (t.terrain !== u.terrain || t.terrainVariant !== u.terrainVariant ||
        t.road !== u.road || !!t.cityId !== !!u.cityId || t.lighthouse !== u.lighthouse) return false;
  }
  return true;
}

export const JoinedScenery = memo(function JoinedScenery(props: Props) {
  const { game, joins, explored, sight } = props;
  const material = useMemo(()=>new MeshBasicMaterial({
    map:continuitySheet(), vertexColors:true, transparent:true, depthWrite:false,
    toneMapped:false, side:DoubleSide, forceSinglePass:true,
  }),[]);
  const [base,crowns] = useMemo(()=>joinGeometry({game,joins,explored,sight}),[game,joins,explored,sight]);
  useEffect(()=>()=>{ base.dispose(); crowns.dispose(); },[base,crowns]);
  useEffect(()=>()=>{ material.map?.dispose(); material.dispose(); },[material]);
  return <>
    <mesh name="shared-ground" geometry={base} material={material} dispose={null} renderOrder={-.32} raycast={noPick} />
    <mesh name="shared-canopy" geometry={crowns} material={material} dispose={null} renderOrder={-.26} raycast={noPick} />
  </>;
},sameScenery);
