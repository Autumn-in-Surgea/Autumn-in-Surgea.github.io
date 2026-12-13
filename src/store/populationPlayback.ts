import type { GameState, PopulationGain } from "../game/types";

const populationPlayback = new WeakMap<GameState, readonly PopulationGain[]>();

export function recordPopulationFlights(before: GameState, next: GameState, gains: readonly PopulationGain[] = []) {
  if (!gains.length) return [];
  const personal = before.currentPlayer === 0 && next.currentPlayer === 0;
  const seen = new Set(before.players[0].visible);
  const visible = new Set(next.players[0].visible);
  const explored = personal ? new Set(next.players[0].explored) : null;
  const witnessed = gains.filter(({ source, cityTileId }) => {
    // Each end must be known at the same time. A city revealed after losing
    // sight of the source cannot retroactively identify an opponent's action.
    if (explored && next.tiles[cityTileId].owner === 0)
      return explored.has(source.tileId) && explored.has(cityTileId);
    return (seen.has(source.tileId) && seen.has(cityTileId)) ||
      (visible.has(source.tileId) && visible.has(cityTileId));
  });
  if (witnessed.length) populationPlayback.set(next, witnessed);
  return witnessed;
}

const noFlights: readonly PopulationGain[] = [];
export const getPopulationFlights = (game: GameState) => populationPlayback.get(game) ?? noFlights;
