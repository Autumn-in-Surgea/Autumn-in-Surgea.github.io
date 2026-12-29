import type { UnitType } from "../game/types";

// Models, portraits and their equipment share sculpt coordinates. Only the
// board converts those coordinates to tile units, outside animated poses.
export const BOARD_UNIT_SCALE = .75;

const radius: Partial<Record<UnitType, number>> = {
  rider: .324, knight: .324, giant: .351, catapult: .31,
  raft: .23, dinghy: .22, pirate: .28, rammer: .34,
  scout: .37, bomber: .48, juggernaut: .49,
};

export function pieceRadius(type?: UnitType) {
  return (type && radius[type]) ?? .245;
}
