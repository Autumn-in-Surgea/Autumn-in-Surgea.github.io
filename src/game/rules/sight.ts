import { UNITS } from "../data/config";
import { isWater } from "../map/generate";
import type { GameState, Position, Tile, Unit } from "../types";

/** The same square radius uncovers terrain and spots other forces. */
export function getUnitVision(s: GameState, unit: Unit, destination?: Tile): number {
  const tile = destination ?? s.tiles[unit.y * s.options.size + unit.x];
  if (unit.companionId === "oriha") {
    const sailing = destination ? isWater(tile) && (tile.building !== "bridge" || !!unit.carried) : !!unit.carried;
    return sailing ? UNITS[unit.carried ? unit.type : "raft"].vision : 2;
  }
  return Math.max(UNITS[unit.type].vision, tile.terrain === "mountain" ? 2 : 1);
}

/** Rebuild current sight separately from permanently surveyed terrain. */
export function sightByPlayer(s: GameState): number[][] {
  const size = s.options.size;
  const sight = s.players.map(() => new Set<number>());
  function add(owner: number, at: Position, radius: number) {
    const cells = sight[owner];
    for (let y = Math.max(0, at.y - radius); y <= Math.min(size - 1, at.y + radius); y++)
      for (let x = Math.max(0, at.x - radius); x <= Math.min(size - 1, at.x + radius); x++)
        cells.add(y * size + x);
  }
  for (const unit of s.units) add(unit.owner, unit, getUnitVision(s, unit));
  for (const city of s.cities) {
    if (city.owner === null) continue;
    add(city.owner, city, 1);
    if (city.capitalOf === city.owner)
      for (const p of s.players)
        if (p.embassies.includes(city.owner)) add(p.id, city, 1);
  }
  return sight.map(cells => [...cells].sort((a, b) => a - b));
}

export function isUnitVisible(s: GameState, u: Unit, viewer: number, sight?: ReadonlySet<number>): boolean {
  if (u.owner === viewer) return true;
  const player = s.players[viewer];
  if (u.hidden && !player.peaceWith.includes(u.owner)) return false;
  const id = u.y * s.options.size + u.x;
  return sight ? sight.has(id) : player.visible.includes(id);
}
