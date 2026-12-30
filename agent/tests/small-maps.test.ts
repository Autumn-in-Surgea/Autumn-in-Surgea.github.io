import { describe, expect, it } from "vitest";
import {
  DEFAULT_OPTIONS, createGame, distance, generateMap, getReachableTiles, isSettlementTerrain,
  type GameOptions, type Tile,
} from "../../src/game";

const free: GameOptions = {
  ...DEFAULT_OPTIONS, scenario: "free", civilization: "neutral",
  size: 12, aiCount: 10, seed: "small-0", mapType: "continents",
};
function manualTerrain(options: GameOptions) {
  return generateMap({
    ...options, mapSettings: { ...options.mapSettings, spawnMode: "custom", customSpawns: [] },
  }, { previewCustomSpawns: true });
}

describe("automatic starts on small free maps", () => {
  it("preserves the previously playable seeded layout", () => {
    const map = generateMap({ ...free, aiCount: 4 });
    expect(map.starts).toEqual([52, 58, 124, 117, 55]);
    expect(map.villages).toEqual([13, 16, 49, 88]);
  });

  it("finds eleven natural sites after greedy and lattice placement fail", () => {
    const raw = manualTerrain(free);
    const map = generateMap(free);
    expect(map.starts).toHaveLength(11);
    const sites = (tiles: Tile[]) => tiles.filter(isSettlementTerrain).map(t => t.id);
    expect(sites(map.tiles)).toEqual(sites(raw.tiles));
    const customSpawns = map.starts.map(id => raw.tiles[id]);
    const manual = generateMap({ ...free, mapSettings: { ...free.mapSettings, spawnMode: "custom", customSpawns } });
    expect(manual.starts).toEqual(map.starts);
  });

  it.each(["balanced", "random"] as const)("keeps starts apart on crowded %s boards", spawnMode => {
    for (const size of [12, 16, 24]) {
      for (const aiCount of [4, 10]) {
        const options: GameOptions = {
          ...free, size, aiCount, seed: "small-1", mapType: "waterworld",
          mapSettings: { ...free.mapSettings, landRatio: .08, noiseScale: 10, spawnMode },
        };
        const map = generateMap(options);
        const game = createGame(options);
        expect(map.starts).toHaveLength(aiCount + 1);
        expect(game.cities.filter(c => c.capitalOf !== null).map(c => c.y*size + c.x)).toEqual(map.starts);
        for (const [i, id] of map.starts.entries()) {
          const p = map.tiles[id];
          expect(p.terrain).toBe("plain");
          expect(map.starts.slice(0, i).every(other => distance(p, map.tiles[other]) >= 3)).toBe(true);
        }
        if (size === 12 && aiCount === 10) {
          const raw = manualTerrain(options);
          expect(raw.starts).toEqual([]);
          const customSpawns = map.starts.map(id => map.tiles[id]);
          expect(customSpawns.some(p => !isSettlementTerrain(raw.tiles[p.id]))).toBe(true);
          expect(() => generateMap({
            ...options, mapSettings: { ...options.mapSettings, spawnMode: "custom", customSpawns },
          })).toThrow(/水域或山地/);
          for (const unit of game.units) {
            expect(getReachableTiles({ ...game, currentPlayer: unit.owner }, unit.id).length).toBeGreaterThan(0);
          }
        }
      }
    }
  });
});
