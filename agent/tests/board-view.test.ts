import { describe, expect, it } from "vitest";
import { DirectionalLight, Matrix4, OrthographicCamera, Vector3 } from "three";
import { STORY_CITIES, STORY_SIZE } from "../../src/game/map/storyGeography";
import {
  alignShadowTarget, detailBudget, distantBudget, mapCameraDirection, mapCameraDistance,
  openingFrame, openingScenery, preferDistantModels, sceneryTileIds, shadowSpan, sunlightOffset,
} from "../../src/scene/boardView";
import { newGame } from "./helpers";

function boardProjection(side: number, zoom: number, target = new Vector3()) {
  const camera = new OrthographicCamera(-640, 640, 420, -420, .1, 240);
  camera.zoom = zoom;
  camera.position.copy(target).addScaledVector(mapCameraDirection, mapCameraDistance(side));
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
}

describe("board camera stability", () => {
  it.each([{ width: 360, height: 685 }, { width: 1360, height: 830 }])(
    "draws the home garrison, capital and nearby resources on the first frame at $width px", size => {
      const game = newGame({ civilization: "imperia", size: 24 });
      const known = new Set(game.players[0].explored);
      const city = game.cities.find(c => c.capitalOf === 0)!;
      const opening = openingScenery(game, size, false, known);
      expect(opening.simple).toBe(false);
      expect(opening.ids).toContain(city.y * 24 + city.x);
      expect(opening.ids).toEqual(expect.arrayContaining(city.territory));
      expect(opening.ids.every(id => known.has(id))).toBe(true);
      expect(opening.ids.some(id => game.tiles[id].resource)).toBe(true);
      const frame = openingFrame(game, size, false);
      expect(frame.target.toArray()).toEqual([city.x - 11.5, 0, city.y - 11.5]);
      expect(opening.zoom).toBe(frame.zoom);
    },
  );

  it("opens a full story-map preview with all cities in the distant budget", () => {
    const game = newGame({ scenario: "story", civilization: "imperia", aiCount: 4 });
    const size = { width: 390, height: 480 };
    const view = openingScenery(game, size, true, new Set(game.players[0].explored));
    expect(view.simple).toBe(true);
    expect(view.ids.length).toBeLessThanOrEqual(distantBudget);
    expect(view.ids).toEqual(expect.arrayContaining(game.cities.map(c => c.y * STORY_SIZE + c.x)));
    expect(openingFrame(game, size, true).target.toArray()).toEqual([0,0,0]);
  });

  it("keeps explored cities in the decoration budget at every zoom and pan", () => {
    const size = STORY_SIZE, offset = (size - 1) / 2;
    const cities = new Map(STORY_CITIES.map(c => [c.x + c.y * size, c.name]));
    const tiles = Array.from({ length: size ** 2 }, (_, id) =>
      ({ x: id % size, y: Math.floor(id / size), cityId: cities.get(id) ?? null }));
    const explored = new Set(tiles.keys());
    for (const zoom of [20, 30, 40, 73]) {
      const simple = preferDistantModels(1280, 840, zoom, explored.size, false);
      for (const pan of [0, 1, 4]) {
        const projection = boardProjection(size, zoom, new Vector3(pan, 0, -pan));
        const ids = sceneryTileIds(tiles, explored, offset, projection, simple);
        expect(ids.length).toBeLessThanOrEqual(simple ? distantBudget : detailBudget);
        if (zoom === 30) expect(ids.length).toBe(distantBudget);
        for (const [id, name] of cities) {
          const tile = tiles[id];
          const p = new Vector3(tile.x - offset, .25, tile.y - offset).applyMatrix4(projection);
          if (Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1) expect(ids, name).toContain(id);
        }
      }
    }
  });

  it("keeps a visible tower when its ground is past the lower overscan edge", () => {
    const projection = boardProjection(24, 226);
    expect(new Vector3(-3, .25, 3).applyMatrix4(projection).y).toBeLessThan(-1.2);
    expect(new Vector3(-3, 1.65, 3).applyMatrix4(projection).y).toBeGreaterThan(-1);
    const tiles = [{ x: 0, y: 6, cityId: "tower" }, { x: 3, y: 3, cityId: "unknown" },
      { x: 0, y: 15, cityId: "offscreen" }];
    expect(sceneryTileIds(tiles, new Set([0, 2]), 3, projection, false)).toEqual([0]);
  });

  it("keeps the nearest tower and farthest ground within the depth range at the pan limits", () => {
    for (const side of [24, 32, 48, 64]) {
      const edge = side / 2, limit = side * .7;
      const near = boardProjection(side, 5, new Vector3(limit, -3, -limit));
      const far = boardProjection(side, 5, new Vector3(-limit, 3, limit));
      expect(new Vector3(-edge, 2, edge).applyMatrix4(near).z).toBeGreaterThan(-1);
      expect(new Vector3(edge, -.33, -edge).applyMatrix4(far).z).toBeLessThan(1);
    }
  });

  it("keeps one tier while a diagonal pan adds and removes whole rows at the draw limit", () => {
    // 406–435 candidates in the same 1280×840 view at zoom 73.
    let simple = false;
    for (const zoom of [73, 72, 73, 74, 73, 75]) {
      simple = preferDistantModels(1280, 840, zoom, 4096, simple);
      expect(simple).toBe(true);
    }
    expect(preferDistantModels(1280, 840, 77, 4096, simple)).toBe(false);
    expect(preferDistantModels(1280, 840, 73, 100, false)).toBe(false);
    expect(preferDistantModels(390, 844, 47, 4096, false)).toBe(true);
    expect(preferDistantModels(390, 844, 49, 4096, true)).toBe(true);
    expect(preferDistantModels(390, 844, 50, 4096, true)).toBe(false);
  });

  it("holds the shadow projection for small changes around a zoom boundary", () => {
    const span = shadowSpan(1280, 840, 73, 5);
    expect(shadowSpan(1280, 840, 72, span)).toBe(span);
    expect(shadowSpan(1280, 840, 105, span)).toBeLessThan(span);
    expect(shadowSpan(1280, 840, 52, span)).toBeGreaterThan(span);
  });

  it("moves by integral texels in the actual light camera, including at map edges", () => {
    const light = new DirectionalLight();
    const shadow = light.shadow;
    shadow.mapSize.set(1024, 1024);
    for (const span of [7, 8, 17, 38]) {
      Object.assign(shadow.camera, { left: -span, right: span, bottom: -span, top: span });
      shadow.camera.updateProjectionMatrix();
      for (const [x, z] of [[-.51, -.51], [.51, 1.51], [31, -30], [-39, 38]]) {
        const center = alignShadowTarget(new Vector3(x, 0, z), 2 * span / shadow.mapSize.x);
        expect(center.y).toBeCloseTo(0, 10);
        expect(center.distanceTo(new Vector3(Math.round(x), 0, Math.round(z)))).toBeLessThan(.08);
        light.target.position.copy(center);
        light.position.copy(center).add(sunlightOffset);
        light.target.updateMatrixWorld();
        light.updateMatrixWorld();
        shadow.updateMatrices(light);
        const uv = new Vector3().applyMatrix4(shadow.matrix).multiplyScalar(shadow.mapSize.x);
        for (const c of [uv.x, uv.y]) expect(c).toBeCloseTo(Math.round(c), 8);
      }
    }
  });
});
