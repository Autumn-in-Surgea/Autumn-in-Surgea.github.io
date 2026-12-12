import type { BuildingId } from "../../../game/types";
import type { BuildingVisualTier } from "../../../scene/buildingVisualTier";
import type { NationId } from "../../types";
import { civicGround } from "./civicGrounds";
import { worksite } from "./ruralKit";
import { farm, forge, mine, timberWorks, windmill } from "./workyards";
import { bridge, port } from "./waterworks";

export { mineOreSculpture } from "./workyards";

export function nationalBuilding(nation: NationId) {
  return (type: BuildingId, color: string, stage: BuildingVisualTier, includeNativeStock = true, splitRotor = false, simple = false) => {
    const site = worksite(nation, color, stage, simple);
    switch (type) {
      case "farm": farm(site, includeNativeStock); break;
      case "lumberHut":
      case "sawmill": timberWorks(site, type === "sawmill"); break;
      case "mine": mine(site, includeNativeStock); break;
      case "windmill": windmill(site, splitRotor); break;
      case "forge": forge(site); break;
      case "port": port(site); break;
      case "bridge": bridge(site); break;
      default: civicGround(site, type);
    }
    return site.m.finish();
  };
}

export const danubianBuilding = nationalBuilding("imperia");
