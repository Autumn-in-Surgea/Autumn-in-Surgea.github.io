import { nationalUnits } from "../pawns";
import { danubianBuilding } from "./buildings";
import { nationalCity } from "./cities";

export const danubianModels = {
  ...nationalUnits("imperia"),
  city: nationalCity("imperia"),
  building: danubianBuilding,
};
