import { nationalUnits } from "../_shared/pawns";
import { imperialBuilding, imperialCity } from "./structures";

export const models = {
  ...nationalUnits("imperia"),
  city: imperialCity,
  building: imperialBuilding,
};

export { imperialTerrain as terrain } from "./terrain";
