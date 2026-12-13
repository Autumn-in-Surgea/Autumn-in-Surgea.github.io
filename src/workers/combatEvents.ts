import { isUnitVisible, tileAt } from "../game/rules/engine";
import type { GameEvent, GameState } from "../game/types";

export interface WitnessedMove {
  id: number;
  unitId: string;
  /** One contiguous visible interval, including a single tile if necessary. */
  path: number[];
  entered?: boolean;
  exited?: boolean;
  swapWith?: string;
  /** Indices of visible friendly pieces passed on the route. */
  passing?: number[];
}
interface AiPresentation {
  round: number;
  attacks: GameEvent[];
  moves: WitnessedMove[];
  effects?: GameEvent[];
}
// Keep one AI round's visual history outside saves. React can coalesce very fast
// opponents' updates; the last reply must still contain the earlier visible battle.
const presentations = new WeakMap<GameState, AiPresentation>();
export function rememberCombatEvents(
  state: GameState,
  attacks: GameEvent[],
  moves: WitnessedMove[] = [],
  input?: GameState,
  effects?: GameEvent[],
) {
  const round = input?.round ?? state.round;
  const previous = input && presentations.get(input);
  const sameRound = previous?.round === round;
  presentations.set(state, {
    round,
    attacks: sameRound ? [...previous.attacks, ...attacks] : attacks,
    moves: sameRound ? [...previous.moves, ...moves] : moves,
    effects: sameRound && previous.effects ? [...previous.effects, ...(effects ?? [])] : effects,
  });
}

/** A skipped AI order still exists in the game log. Never let the following
 * handoff or a merged React update replay it as a newly observed event. */
export function rememberActionPlayback(
  before: GameState,
  next: GameState,
  attacks: GameEvent[],
  moves: WitnessedMove[],
  follow: boolean,
) {
  rememberCombatEvents(next, follow ? attacks : [], follow ? moves : [], undefined,
    follow ? freshPlaybackEvents(before, next) : []);
}

/** Non-combat effects have no stored witness flags. Resolve them on the
 * original step, before the observer can gain or lose sight of a tile.
 * Raw MOVE events contain hidden endpoints. Only witnessedMoves can show them. */
export function freshPlaybackEvents(before: GameState, after: GameState): GameEvent[] {
  const lastId = before.events.at(-1)?.id ?? 0;
  const recorded = presentations.get(after)?.effects;
  if (recorded) return recorded.filter(event => event.id > lastId);
  return after.events.filter(event => {
    if (event.id <= lastId || !event.at) return false;
    if (event.type === "death" || event.type === "promotion") {
      const state = event.type === "death" ? before : after;
      const actor = state.units.find(unit => unit.id === event.unitId);
      return !!actor && actor.x === event.at.x && actor.y === event.at.y && isUnitVisible(state, actor, 0);
    }
    if (event.type !== "capture" && event.type !== "upgrade") return false;
    const tile = tileAt(after, event.at).id;
    return after.players[0].visible.includes(tile) ||
      (before.currentPlayer === 0 && event.player === 0 && after.players[0].explored.includes(tile));
  });
}
export function witnessedMoves(
  before: GameState,
  after: GameState,
): WitnessedMove[] {
  const lastId = before.events.at(-1)?.id ?? 0;
  return (presentations.get(after)?.moves ?? []).filter(
    (move) => move.id > lastId,
  );
}
export function freshCombatEvents(
  before: GameState,
  after: GameState,
): GameEvent[] {
  const lastId = before.events.at(-1)?.id ?? 0;
  return (presentations.get(after)?.attacks ?? after.events).filter(
    (event) =>
      event.id > lastId &&
      event.type === "attack" &&
      event.combat?.targetVisible,
  ).map(event => {
    if (event.combat!.originVisible || (!event.from && !event.unitId)) return event;
    const { from: _from, unitId: _unitId, ...impact } = event;
    return impact;
  });
}
