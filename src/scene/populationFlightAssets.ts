import type { BufferGeometry } from "three";
import type { PopulationSource, Resource, Tile } from "../game/types";
import { representativeTerrain } from "../nations/models";
import { mineOreSculpture } from "../nations/_shared/danubian/buildings";
import { resourceTurn } from "./landscape";
import { Miniature } from "./miniature";

const crops = new Set(["farm", "windmill"]);
const timberWorks = new Set(["lumberHut", "sawmill", "bridge"]);
const geometry = new Map<string, BufferGeometry>();

// Use broad silhouettes for the brief flight to a city. Collectible resources
// use their on-board meshes instead, including the orientation of the orchard.
function token(kind: string) {
  const m = new Miniature();
  const gilt = "#ffb729", shade = "#163e58", paper = "#fff4d5", red = "#db3825";
  if (kind === "timber") {
    for (const [x,y] of [[-.055,.055],[.055,.055],[0,.143]]) {
      m.part("octagon", "#995331", x,y,0, .105,.264,.105, Math.PI/2);
      for (const end of [-1,1]) {
        m.part("octagon", "#ffcb77", x,y,end*.134, .085,.008,.085, Math.PI/2);
        m.part("octagon", "#d88939", x,y,end*.14, .04,.005,.04, Math.PI/2);
        m.part("octagon", shade, x,y,end*.083, .114,.024,.114, Math.PI/2);
      }
    }
  } else if (kind === "cargo") {
    // Tea chest bound with red ribbon and a gold seal.
    m.part("bevel", "#208c8a", 0,.094,0, .235,.188,.182);
    m.part("bevel", paper, 0,.174,0, .245,.042,.19);
    m.box(red, 0,.099,0, .049,.205,.2);
    m.box(gilt, 0,.093,0, .25,.022,.201);
    m.part("gem", gilt, 0,.203,0, .091,.039,.092);
  } else if (kind === "ruin") {
    // A jade seal on a vermilion cushion.
    m.part("bevel", red, 0,.027,0, .234,.054,.202);
    m.part("bevel", gilt, 0,.066,0, .195,.027,.165);
    m.part("bevel", "#12ab82", 0,.116,0, .165,.081,.144);
    m.part("crown", "#91eed1", 0,.182,0, .094,.069,.096);
  } else if (kind === "lighthouse") {
    // Glazed lantern with a dark frame.
    m.part("crystal", "#ffdf50", 0,.112,0, .153,.172,.153);
    for (const y of [.038,.185]) m.part("octagon", shade, 0,y,0, .17,.043,.17);
    m.part("spire", red, 0,.239,0, .212,.086,.212);
    m.part("gem", paper, 0,.114,.076, .076,.113,.04);
  } else {
    // A gilt civic medal with twin tails.
    for (const d of [-1,1]) m.box(red, .055*d,.065,0, .081,.118,.03, 0,0,d*.41);
    m.part("drum", "#cb6d20", 0,.161,0, .213,.067,.213, Math.PI/2);
    m.part("drum", gilt, 0,.161,0, .19,.079,.19, Math.PI/2);
    m.part("gem", paper, 0,.161,0, .095,.13,.136);
  }
  return m.finish();
}

export function populationFlightAsset(source: PopulationSource, tile: Tile): BufferGeometry {
  let resource: Resource | undefined;
  let kind: string = source.kind;
  if (source.kind === "resource") resource = source.resource;
  if (source.kind === "road") kind = "timber";
  if (source.kind === "building") {
    if (crops.has(source.building)) resource = "crop";
    else if (source.building === "mine") kind = "mineOre";
    else if (source.building === "forge") resource = "ore";
    else if (timberWorks.has(source.building)) kind = "timber";
    else if (source.building === "port" || source.building === "market") kind = "cargo";
  }
  const turn = resource ? resourceTurn(resource, tile) : 0;
  const key = resource ? `${resource}:${turn}` : kind;
  let sculpt = geometry.get(key);
  if (!sculpt) {
    sculpt = resource ? representativeTerrain.resource(resource)
      : kind === "mineOre" ? mineOreSculpture() : token(kind);
    if (turn) sculpt.rotateY(turn);
    sculpt.computeBoundingBox();
    geometry.set(key, sculpt);
  }
  return sculpt;
}
