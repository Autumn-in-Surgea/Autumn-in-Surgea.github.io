import { nationalUnits } from "../_shared/pawns";
import { nationalCity } from "../_shared/danubian/cities";
import { nationalBuilding } from "../_shared/danubian/buildings";

export const models = {
  ...nationalUnits("determia"),
  city: nationalCity("determia"),
  building: nationalBuilding("determia"),
};

export { determiaTerrain as terrain } from "../imperia/terrain";
