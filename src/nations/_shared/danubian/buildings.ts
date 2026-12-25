import { satellite } from "./satellite";
import type { BuildingId } from "../../../game/types";
import { facilitySize, type BuildingVisualTier } from "../../../scene/buildingVisualTier";
import { addWheat } from "../../../scene/wildWheat";
import { oreVein } from "../../../scene/landscape";
import type { NationId } from "../../types";
import { civicGround } from "./civicGrounds";
import { Miniature } from "../../../scene/miniature";
import { front } from "../facilityKit";
import { mill, workshop } from "../workshops";
import { granary, lumberHut, mine } from "./workyards";
import { bridge, port } from "./waterworks";

export { mineOreSculpture } from "./workyards";

export function nationalBuilding(nation: NationId) {
  return (type: BuildingId, color: string, stage: BuildingVisualTier, includeNativeStock = true, splitRotor = false, simple = false) => {
    if (type === "town") return satellite(nation, color, stage, simple);
    const site = { m: new Miniature(), nation, coat: color, tier: stage, simple };
    // The live scene animates stock separately. Static previews include it in tile space.
    if (includeNativeStock && type === "farm") addWheat(site.m, simple, 0, true);
    if (includeNativeStock && type === "mine") oreVein(site.m, simple, "remaining");
    const firstBuildingVertex = site.m.vertexCount;
    let yaw = front, x = 0, z = 0;
    switch (type) {
      case "farm": mill(site,splitRotor); break;
      case "granary": granary(site); yaw += .39; z = -.064; x = .054; break;
      case "lumberHut": lumberHut(site); x = -.115; z = .165; break;
      case "mine": mine(site); yaw += .27; x = -.08; z = .169; break;
      case "sawmill": case "factory":
        return workshop(site, type);
      case "port": port(site); return site.m.finish();
      case "bridge": bridge(site); return site.m.finish();
      default:
        civicGround(site, type);
        if (type === "forestTemple" || type === "mountainTemple") {
          x = -.11;
          z = .16;
        }
    }
    site.m.placeFrom(firstBuildingVertex, yaw, facilitySize(stage), x, z);
    return site.m.finish();
  };
}

export const danubianBuilding = nationalBuilding("imperia");
