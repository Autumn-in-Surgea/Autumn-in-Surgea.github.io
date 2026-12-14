import { describe, expect, it } from "vitest";
import { DirectionalLight, Vector3 } from "three";
import {
  alignShadowTarget, preferDistantModels, shadowSpan, sunlightOffset,
} from "../../src/scene/boardView";

describe("board camera stability", () => {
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
