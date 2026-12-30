import { describe, expect, it } from "vitest";
import {
  CIVILIZATIONS, DEFAULT_OPTIONS, MAP_SIZE_CHOICES, createGame, distance, isSettlementTerrain,
  isWater, neighbors, type GameState, type Resource, type Terrain,
} from "../../src/game";

const ground: Record<Resource, Terrain> = {
  fruit: "plain", crop: "plain", animal: "forest", ore: "mountain", fish: "shallow", starfish: "deep",
};
const sites = (s: GameState) => s.cities.map(c => [c.x, c.y, c.capitalOf, c.owner]);
const landmarks = (s: GameState) => s.tiles.map(t => [t.lighthouse, t.ruin]);
const sight = (s: GameState) => s.players.map(p => [p.explored, p.visible]);

// Flood the original land before dropping the new mountains and bays from
// the comparison. Even two changes that only cut a route together must fail.
function infantryRegions(s: GameState, remaining = s) {
  const seen = new Set<number>(), groups: number[][] = [];
  for (const tile of s.tiles) {
    if (seen.has(tile.id) || !isSettlementTerrain(tile)) continue;
    const queue = [tile];
    seen.add(tile.id);
    for (const at of queue) {
      for (const next of neighbors(s.tiles, s.options.size, at)) {
        if (seen.has(next.id) || !isSettlementTerrain(next)) continue;
        seen.add(next.id);
        queue.push(next);
      }
    }
    const ids = queue.map(t => t.id).filter(id => isSettlementTerrain(remaining.tiles[id]));
    if (ids.length) groups.push(ids.sort((a, b) => a - b));
  }
  return groups.sort((a, b) => a[0] - b[0]);
}

function checkBoard(base: GameState, game: GameState) {
  const { seed, mapType, size } = game.options;
  const sample = `${seed} · ${mapType} · ${size}`;
  expect(sites(game), sample).toEqual(sites(base));
  expect(landmarks(game), sample).toEqual(landmarks(base));
  expect(sight(game), sample).toEqual(sight(base));
  for (const capital of base.cities.filter(c => c.capitalOf !== null)) {
    const exits = neighbors(game.tiles, size, capital).filter(t => !t.lighthouse && isSettlementTerrain(t));
    expect(exits.length, sample).toBeGreaterThanOrEqual(4);
  }

  const additions = new Map<string, Resource>(), changes = new Set<string>();
  for (const tile of game.tiles) {
    const original = base.tiles[tile.id];
    if (original.resource === tile.resource && original.terrain === tile.terrain) continue;
    const at = `${sample} · ${tile.id}`;
    expect(original, at).toMatchObject({ resource: null, cityId: null, ruin: false });
    expect(original.lighthouse, at).toBeFalsy();
    expect(tile.resource, at).not.toBeNull();
    expect(tile.terrain, at).toBe(ground[tile.resource!]);
    const nation = tile.terrainVariant;
    const player = game.players.find(p => p.civilization === nation)!;
    const capital = game.cities.find(c => c.capitalOf === player.id)!;
    expect(distance(tile, capital), at).toBeLessThanOrEqual(2);
    expect(additions.has(nation), at).toBe(false);
    additions.set(nation, tile.resource!);

    if (nation === "nosta" || nation === "imperia") {
      const nearby = neighbors(base.tiles, size, capital);
      const available = nearby.filter(t => t.resource === "fruit" || t.resource === "animal" || t.resource === "fish");
      expect(available.length, at).toBeLessThan(nation === "nosta" ? 5 : 4);
    }
    if (original.terrain === tile.terrain) continue;
    expect(isSettlementTerrain(original), at).toBe(true);
    if (mapType === "lakes")
      expect(Math.min(tile.x, tile.y, size - 1 - tile.x, size - 1 - tile.y), at).toBeGreaterThan(0);
    if (nation === "determia") expect(tile.resource, at).toBe("ore");
    else if (nation === "ida") expect(tile.resource, at).toBe("animal");
    else {
      expect(nation, at).toBe("rina");
      expect(tile.resource, at).toBe("fish");
      expect(neighbors(base.tiles, size, original).some(isWater), at).toBe(true);
    }
    changes.add(nation);
  }

  if (mapType === "dryland") expect(game.tiles.some(isWater), sample).toBe(false);
  const wrongDepth = game.tiles.filter(t => isWater(t) &&
    (t.terrain === "shallow") !== neighbors(game.tiles, size, t).some(n => !isWater(n)));
  expect(wrongDepth, sample).toEqual([]);
  expect(infantryRegions(game), sample).toEqual(infantryRegions(base, game));
  return { additions, changes };
}

describe("公平五国的首都物产", () => {
  it("各国至多改一格空地，保留原物产、初始视野、首都出口和全图步兵通路", () => {
    const changed = new Set<string>(), empire = new Set<Resource>(), nosta = new Set<Resource>();
    for (const mapType of ["dryland", "lakes", "continents", "archipelago", "waterworld"] as const)
      for (const size of MAP_SIZE_CHOICES)
        for (const [i, nation] of CIVILIZATIONS.entries()) {
          const options = { ...DEFAULT_OPTIONS, mapType, size, aiCount: 4, seed: `produce-${i}` };
          // Anonymous climbing starts have infantry with no resource override.
          const base = createGame({ ...options, civilization: "neutral", startingProfiles: Array(5).fill("climbing") });
          const game = createGame({ ...options, civilization: nation.id });
          const { additions, changes } = checkBoard(base, game);
          for (const id of changes) changed.add(id);
          if (additions.has("imperia")) empire.add(additions.get("imperia")!);
          if (additions.has("nosta")) nosta.add(additions.get("nosta")!);
        }
    expect(changed).toEqual(new Set(["determia", "ida", "rina"]));
    expect(empire.size).toBeGreaterThan(1);
    expect(nosta).toEqual(new Set(["fruit", "animal", "fish"]));
  });
});
