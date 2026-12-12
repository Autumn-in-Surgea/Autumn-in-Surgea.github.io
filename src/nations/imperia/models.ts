import { nationalUnits } from "../_shared/pawns";
import { imperialBuilding, imperialCity, imperialVariantCount } from "./structures";

export const models = {
  ...nationalUnits("imperia"),
  city: imperialCity,
  building: imperialBuilding,
  structureVariantCount: imperialVariantCount,
};

export { imperialTerrain as terrain } from "./terrain";
