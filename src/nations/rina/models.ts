import { nationalUnits } from "../_shared/pawns";
import { nationalCity, cityVariantCount } from "../_shared/danubian/cities";
import { nationalBuilding } from "../_shared/danubian/buildings";

export const models = {
  ...nationalUnits("rina"),
  city: nationalCity("rina"),
  structureVariantCount: cityVariantCount,
  building: nationalBuilding("rina"),
};

export { rinaTerrain as terrain } from "../imperia/terrain";
