import { isWater, neighbors } from "../map/generate";
import type { GameState, Player, Position, Tile } from "../types";
import { cityRates } from "./cityRates";

type MapState = Pick<GameState, "tiles" | "options">;

/** Shortest legal sailing links from a port, including both endpoint tiles. */
export function portRoutes(
  { tiles, options }: MapState,
  origin: Tile,
  player: Player,
  explored: ReadonlySet<number> | undefined,
  blocked?: ReadonlySet<number>,
): number[][] {
  const maximumSeaSteps = cityRates(player).seaRange;
  const canSailDeep = player.technologies.includes("sailing");
  const friendlyOwner = (owner: number | null) =>
    owner === null || owner === player.id || player.peaceWith.includes(owner);
  const origins = new Map([[origin.id, { from: origin.id, steps: 0, diagonals: 0 }]]);
  const queue = [origin.id], destinations: number[] = [];
  for (let i = 0; i < queue.length; i++) {
    const tile = tiles[queue[i]];
    const { steps, diagonals } = origins.get(tile.id)!;
    if (steps === maximumSeaSteps) continue;
    for (const next of neighbors(tiles, options.size, tile)) {
      if (blocked?.has(next.id) || (explored && !explored.has(next.id)) || !isWater(next) || !friendlyOwner(next.owner) ||
        (next.terrain === "deep" && !canSailDeep)) continue;
      const nextDiagonals = diagonals + Number(tile.x !== next.x && tile.y !== next.y);
      const reached = origins.get(next.id);
      if (reached && (reached.steps !== steps + 1 || reached.diagonals <= nextDiagonals)) continue;
      origins.set(next.id, { from: tile.id, steps: steps + 1, diagonals: nextDiagonals });
      if (reached) continue;
      queue.push(next.id);
      if (next.building === "port" && next.owner === player.id) destinations.push(next.id);
    }
  }
  return destinations.map((id) => {
    const path = [id];
    while (id !== origin.id) {
      id = origins.get(id)!.from;
      path.push(id);
    }
    return path.reverse();
  });
}

/** Optional incoming segments retain a shortest route for each reached tile.
 * A port connection is one network edge, including its intermediate sea tiles. */
export function capitalNetwork(
  s: GameState, p: Player, capital: Position, blocked?: ReadonlySet<number>,
  incoming?: Map<number, readonly number[]>,
) {
  const network = new Set<number>(),
    queue = [capital.y * s.options.size + capital.x];
  let explored: Set<number> | undefined;
  if (blocked?.has(queue[0])) return network;
  network.add(queue[0]);
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i],
      tile = s.tiles[id];
    for (const n of neighbors(s.tiles, s.options.size, tile)) {
      if (
        network.has(n.id) || blocked?.has(n.id) ||
        (n.owner !== null && n.owner !== p.id && !p.peaceWith.includes(n.owner))
      )
        continue;
      if (
        n.road ||
        n.cityId ||
        n.building === "bridge" ||
        n.building === "port"
      ) {
        network.add(n.id);
        incoming?.set(n.id, [id, n.id]);
        queue.push(n.id);
      }
    }
    if (tile.building === "port") {
      // A fully surveyed map allows every water tile to be considered.
      if (p.explored.length !== s.tiles.length) explored ??= new Set(p.explored);
      for (const route of portRoutes(s, tile, p, explored, blocked)) {
        const destination = route[route.length - 1];
        if (network.has(destination)) continue;
        network.add(destination);
        incoming?.set(destination, route);
        queue.push(destination);
      }
    }
  }
  return network;
}
