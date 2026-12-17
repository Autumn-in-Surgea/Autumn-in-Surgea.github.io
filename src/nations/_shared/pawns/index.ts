import type { HeroId, UnitType } from "../../../game/types";
import type { NationId } from "../../types";
import { fleetUnit, hasCrew, isVessel } from "./fleet";
import { groundUnit } from "./land";
import { landMuzzles } from "./equipment";
import { Figure } from "./sculpt";

type BoardUnitGeometry = ReturnType<Figure["finish"]>;
const caches = new Map<NationId, Map<string, BoardUnitGeometry>>();

export function nationalUnits(nation: NationId) {
  const cache = caches.get(nation) ?? new Map<string, BoardUnitGeometry>();
  caches.set(nation, cache);
  function unit(type: UnitType, facing: "left" | "right" = "right", heroId?: HeroId, companionId?: HeroId) {
    const crew = hasCrew(type);
    const paired = crew && heroId === "myoukin" && companionId === "oriha";
    const key = crew ? type + facing + (heroId ?? "") + (paired ? "+oriha" : "") : type;
    let geometry = cache.get(key);
    if (!geometry) {
      const figure = new Figure(nation,facing,crew ? heroId : undefined,paired);
      if (isVessel(type)) fleetUnit(figure, type);
      else groundUnit(figure, type);
      geometry = figure.finish();
      cache.set(key, geometry);
    }
    return geometry;
  }
  function labelHeight(type: UnitType, heroId?: HeroId, companionId?: HeroId) {
    const { body, enamel } = unit(type, "right", heroId, companionId);
    // The white plume leans higher when the rider turns to the left.
    const plume = heroId === "tangxu" ? unit(type, "left", heroId).body.boundingBox!.max.y : 0;
    return Math.max(body.boundingBox!.max.y, enamel.boundingBox!.max.y, plume) + .13;
  }
  return { unit, labelHeight, weaponMuzzles: landMuzzles };
}
