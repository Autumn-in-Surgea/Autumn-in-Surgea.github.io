import { nationalUnits } from "../_shared/pawns";
import { nationalCity } from "../_shared/danubian/cities";
import { nationalBuilding } from "../_shared/danubian/buildings";

export const models = {
  ...nationalUnits("nosta"),
  city: nationalCity("nosta"),
  building: nationalBuilding("nosta"),
};

export { nostaTerrain as terrain } from "../imperia/terrain";
