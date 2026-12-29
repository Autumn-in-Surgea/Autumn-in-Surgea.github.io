import { BufferGeometry, Color, Float32BufferAttribute } from "three";
import { expect, it, vi } from "vitest";
import { NATIONS } from "../../src/nations/registry";
import { CityGeometryCache } from "../../src/scene/cityGeometryCache";
import { setMiniatureColor } from "../../src/scene/miniature";

function mesh() {
  const geometry = new BufferGeometry();
  vi.spyOn(geometry, "dispose");
  return geometry;
}

it("keeps the five colours of enamel on the same hue as flags after the masonry wash", () => {
  const cache = new CityGeometryCache();
  const inks = NATIONS.map(n => setMiniatureColor(new Color(), n.boardColor));
  const build = () => mesh().setAttribute("color", new Float32BufferAttribute(inks.flatMap(c => c.toArray()), 3));
  const colors = cache.get("roofs", false, build).getAttribute("color");
  inks.forEach((ink, i) => {
    const roof = new Color().fromBufferAttribute(colors, i);
    expect(roof.getHSL({ h: 0, s: 0, l: 0 }).h).toBeCloseTo(ink.getHSL({ h: 0, s: 0, l: 0 }).h, 3);
    expect(roof.getHSL({ h: 0, s: 0, l: 0 }).s).toBeGreaterThan(.65);
  });
});

it("softens light and dark masonry once per model, retaining the blue roof", () => {
  const cache = new CityGeometryCache();
  const build = () => mesh().setAttribute("color", new Float32BufferAttribute([
    .08, .08, .08, .86, .86, .86, .11, .08, .92,
  ], 3));
  const near = cache.get("city", false, build).getAttribute("color");
  const tones = Array.from(near.array);
  expect(near.getX(1) - near.getX(0)).toBeLessThan(.86 - .08);
  expect(near.getZ(2)).toBeGreaterThan(near.getY(2) * 3);
  for (const simple of [true, false]) {
    const colors = cache.get("city", simple, build).getAttribute("color");
    expect(Array.from(colors.array)).toEqual(tones);
  }
});

it("reuses both detail levels across panning, then retires the off-screen city together", async () => {
  const cache = new CityGeometryCache();
  cache.keep(new Set(["city", "other"]));
  const near = cache.get("city", false, mesh);
  const far = cache.get("city", true, mesh);
  const other = cache.get("other", true, mesh);
  expect(far).not.toBe(near);
  const release = cache.retain("city");
  release();
  await Promise.resolve();
  expect(cache.get("city", true, mesh)).toBe(far);
  expect(cache.get("city", false, mesh)).toBe(near);
  cache.keep(new Set(["other"]));
  await Promise.resolve();
  expect(near.dispose).toHaveBeenCalledOnce();
  expect(far.dispose).toHaveBeenCalledOnce();
  expect(other.dispose).not.toHaveBeenCalled();
});

it("keeps an outgoing city through a model exchange even if it mounts after the new one", async () => {
  const cache = new CityGeometryCache();
  const previous = cache.get("villagers", false, mesh);
  const current = cache.get("settled", false, mesh);
  cache.keep(new Set(["settled"]));
  const incoming = cache.retain("settled");
  const outgoing = cache.retain("villagers");
  await Promise.resolve();
  expect(previous.dispose).not.toHaveBeenCalled();
  outgoing();
  const remounted = cache.retain("villagers");
  await Promise.resolve();
  expect(previous.dispose).not.toHaveBeenCalled();
  remounted();
  incoming();
  await Promise.resolve();
  expect(previous.dispose).toHaveBeenCalledOnce();
  expect(current.dispose).not.toHaveBeenCalled();
});

it("survives a StrictMode cleanup and releases both detail levels on scene exit", async () => {
  const cache = new CityGeometryCache();
  const near = cache.get("city", false, mesh);
  const far = cache.get("city", true, mesh);
  const mount = () => {
    const unmount = cache.retain("city");
    cache.keep(new Set(["city"]));
    return () => { cache.keep(new Set()); unmount(); };
  };
  mount()();
  const remove = mount();
  await Promise.resolve();
  expect(near.dispose).not.toHaveBeenCalled();
  expect(far.dispose).not.toHaveBeenCalled();
  remove();
  await Promise.resolve();
  expect(near.dispose).toHaveBeenCalledOnce();
  expect(far.dispose).toHaveBeenCalledOnce();
});
