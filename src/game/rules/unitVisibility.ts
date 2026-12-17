import type { GameState, Unit } from "../types";

export function isUnitVisible(s: GameState, u: Unit, viewer: number, sight?: ReadonlySet<number>): boolean {
  if (u.owner === viewer) return true;
  const player = s.players[viewer];
  if (u.hidden && !player.peaceWith.includes(u.owner)) return false;
  const id = u.y * s.options.size + u.x;
  return sight ? sight.has(id) : player.visible.includes(id);
}
