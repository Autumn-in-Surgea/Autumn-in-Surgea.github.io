import type { UnitType } from "../game/types";

// Fixed slots shared with the development-only contact sheet. Regenerate
// with agent/scripts/roster-atlas.html after changing the chess pieces.
export const rosterColumns = 6;
export const rosterRows = 3;
export const rosterSlots: Record<UnitType, number> = {
  warrior: 0, rider: 1, defender: 2, archer: 3, swordsman: 4, catapult: 5,
  knight: 6, mindBender: 7, cloak: 8, dagger: 9, giant: 10, raft: 11,
  scout: 12, rammer: 13, bomber: 14, juggernaut: 15, dinghy: 16, pirate: 17,
};
