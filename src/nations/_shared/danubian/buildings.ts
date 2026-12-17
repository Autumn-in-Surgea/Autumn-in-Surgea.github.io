import type { BuildingId } from "../../../game/types";
import { facilityScale, type BuildingVisualTier } from "../../../scene/buildingVisualTier";
import { addWheat } from "../../../scene/wildWheat";
import { oreVein } from "../../../scene/landscape";
import type { NationId } from "../../types";
import { civicGround } from "./civicGrounds";
import { worksite } from "./ruralKit";
import { farm, forge, mine, timberWorks, windmill } from "./workyards";
import { bridge, port } from "./waterworks";

export { mineOreSculpture } from "./workyards";

export function nationalBuilding(nation: NationId) {
  return (type: BuildingId, color: string, stage: BuildingVisualTier, includeNativeStock = true, splitRotor = false, simple = false) => {
    const site = worksite(nation, color, stage, simple);
    // Keep the retained stalks and seams stationary during construction.
    if (includeNativeStock && type === "farm") addWheat(site.m, simple, 0, true);
    if (includeNativeStock && type === "mine") oreVein(site.m, simple, "remaining");
    const firstBuildingVertex = site.m.vertexCount;
    switch (type) {
      case "farm": farm(site); break;
      case "lumberHut":
      case "sawmill": timberWorks(site, type === "sawmill"); break;
      case "mine": mine(site); break;
      case "windmill": windmill(site, splitRotor); break;
      case "forge": forge(site); break;
      case "port": {
        // Scale around the gangway seam. Its deck stays at the road approach height.
        const widthScale = .9, seamZ = -.148;
        port(site);
        return site.m.finish().scale(widthScale, 1, widthScale).translate(0, 0, seamZ * (1 - widthScale));
      }
      case "bridge":
        bridge(site);
        return site.m.finish();
      default: civicGround(site, type);
    }
    site.m.scaleFrom(firstBuildingVertex, facilityScale);
    return site.m.finish();
  };
}

export const danubianBuilding = nationalBuilding("imperia");
