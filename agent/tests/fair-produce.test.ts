import { describe, expect, it } from "vitest";
import { createGame, DEFAULT_OPTIONS, distance, type GameState, type Resource, type Terrain } from "../../src/game";

const ground: Record<Resource, Terrain> = {
  fruit: "plain", crop: "plain", animal: "forest", ore: "mountain", fish: "shallow", starfish: "deep",
};
const sites = (s: GameState) => s.cities.map(c => [c.x, c.y, c.capitalOf, c.owner]);
const landmarks = (s: GameState) => s.tiles.map(t => [t.terrain, t.lighthouse, t.ruin]);
const sight = (s: GameState) => s.players.map(p => [p.explored, p.visible]);

describe("公平五国的首都物产", () => {
  // These maps include all five preferred resources, inland substitutes,
  // and small islands with no suitable unoccupied tile.
  it.each([
    ["continents", 16, "produce-2", { imperia: "fruit", determia: "ore", nosta: "crop", ida: "animal", rina: "fish" }],
    ["dryland", 12, "produce-0", { imperia: "fruit", determia: "ore", nosta: "crop", ida: "animal", rina: "fruit" }],
    ["lakes", 12, "produce-2", { imperia: "fruit", determia: "crop", nosta: "crop", ida: "fruit", rina: "fish" }],
    ["archipelago", 24, "produce-2", { imperia: "fruit", determia: "ore", nosta: "crop", rina: "fish" }],
    ["waterworld", 24, "produce-1", { ida: "animal", rina: "fish" }],
  ] as const)("%s 仅在本国首都两格内的合适空地增加至多一份物产", (mapType, size, seed, expected) => {
    const options = { ...DEFAULT_OPTIONS, scenario: "fair", civilization: "imperia", aiCount: 4, mapType, size, seed } as const;
    // The anonymous climbing profile has the same infantry and no resource override.
    const base = createGame({ ...options, civilization: "neutral", startingProfiles: Array(5).fill("climbing") });
    const game = createGame(options);
    expect(sites(game)).toEqual(sites(base));
    expect(landmarks(game)).toEqual(landmarks(base));
    expect(sight(game)).toEqual(sight(base));
    const additions = new Map<string, Resource>();
    for (const tile of game.tiles) {
      const original = base.tiles[tile.id];
      if (original.resource === tile.resource) continue;
      expect(original).toMatchObject({ resource: null, cityId: null, ruin: false });
      expect(original.lighthouse).toBeFalsy();
      const nation = tile.terrainVariant;
      const player = game.players.find(p => p.civilization === nation)!;
      const capital = game.cities.find(c => c.capitalOf === player.id)!;
      expect(distance(tile, capital)).toBeLessThanOrEqual(2);
      expect(additions.has(nation)).toBe(false);
      expect(tile.terrain).toBe(ground[tile.resource!]);
      additions.set(nation, tile.resource!);
    }
    expect(Object.fromEntries(additions)).toEqual(expected);
  });
});
