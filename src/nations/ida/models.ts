import { nationalUnits } from "../_shared/pawns";
import { nationalCity, cityVariantCount } from "../_shared/danubian/cities";
import { nationalBuilding } from "../_shared/danubian/buildings";

export const models = {
  ...nationalUnits("ida"),
  city: nationalCity("ida"),
  structureVariantCount: cityVariantCount,
  building: nationalBuilding("ida"),
};

export { idaTerrain as terrain } from "../imperia/terrain";
