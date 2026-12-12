import type { UnitType } from "../../../game/types";
import type { NationId } from "../../types";
import { fleetUnit, isVessel } from "./fleet";
import { groundUnit, landMuzzles } from "./land";
import { Figure } from "./sculpt";

type BoardUnitGeometry = ReturnType<Figure["finish"]>;
const caches = new Map<NationId, Map<string, BoardUnitGeometry>>();

export function nationalUnits(nation: NationId) {
  const cache = caches.get(nation) ?? new Map<string, BoardUnitGeometry>();
  caches.set(nation, cache);
  function unit(type: UnitType, facing: "left" | "right" = "right") {
    const hasCrew = !isVessel(type) || type === "raft" || type === "dinghy";
    const key = hasCrew ? type + facing : type;
    let geometry = cache.get(key);
    if (!geometry) {
      const figure = new Figure(nation,facing);
      if (isVessel(type)) fleetUnit(figure, type);
      else groundUnit(figure, type);
      geometry = figure.finish();
      cache.set(key, geometry);
    }
    return geometry;
  }
  function labelHeight(type: UnitType) {
    const { body, enamel } = unit(type);
    return Math.max(body.boundingBox!.max.y, enamel.boundingBox!.max.y) + .13;
  }
  return { unit, labelHeight, weaponMuzzles: landMuzzles };
}
