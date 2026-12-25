import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { Miniature } from "./miniature";

// A polished face, two light-catching bevels and a rebated plinth. Each profile is
// one instanced mesh, including on empty plains and open sea.
type MouldingRing = readonly [height: number, halfWidth: number, cornerCut: number];

function mouldedSquare(profile: readonly MouldingRing[]) {
  const rings = profile.map(([y, r, cut]) => [
    [-r+cut,y,-r], [r-cut,y,-r], [r,y,-r+cut], [r,y,r-cut],
    [r-cut,y,r], [-r+cut,y,r], [-r,y,r-cut], [-r,y,-r+cut],
  ]);
  const positions: number[] = [];
  const indices: number[] = [];
  function polygon(points: number[][]) {
    const first = positions.length / 3;
    for (const point of points) positions.push(...point);
    for (let i = 1; i < points.length - 1; i++) indices.push(first, first+i, first+i+1);
  }
  polygon(rings[0]);
  for (let i = 1; i < rings.length; i++) {
    const low = rings[i-1], high = rings[i];
    for (let side = 0; side < high.length; side++) {
      const next = (side+1) % high.length;
      polygon([low[side], high[side], high[next], low[next]]);
    }
  }
  polygon(rings[rings.length - 1].slice().reverse());
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}
export const tileCap = mouldedSquare([
  [-0.036, 0.5, 0.002], [-0.012, 0.5, 0.002],
  [0.0147, 0.5, 0.002], [0.015, 0.483, 0.003],
]);
export const tilePlinth = mouldedSquare([
  [-0.50, 0.484, 0.032], [-0.42, 0.500, 0.003], [-0.29, 0.500, 0.003],
  [-0.19, 0.500, 0.003], [0.50, 0.500, 0.003],
]);
function makeFrame(size: number) {
  const frame = new Miniature();
  function block(x: number, y: number, z: number, w: number, h: number, d: number, color: string, turn = 0) {
    frame.box(color, x, y, z, w, h, d, 0, turn);
  }
  const edge = size / 2;
  block(0, -0.30, 0, size + 0.68, 0.17, size + 0.68, "#b89662");

  // The top rails sit outside the water surface and never cover a playable tile.
  function rail(offset: number, y: number, length: number, height: number, width: number, color: string) {
    for (const sign of [-1, 1]) {
      block(0, y, sign * offset, length, height, width, color);
      block(sign * offset, y, 0, width, height, length - width * 2, color);
    }
  }
  rail(edge + 0.18, -0.202, size + 0.72, 0.045, 0.36, "#cfab6c");
  rail(edge + 0.1925, -0.155, size + 0.77, 0.075, 0.385, "#e6c991");
  rail(edge + 0.17, -0.073, size + 0.68, 0.11, 0.34, "#f6e7bf");
  rail(edge + 0.065, -0.013, size + 0.15, 0.012, 0.022, "#91754d");
  rail(edge + 0.29, -0.013, size + 0.6, 0.012, 0.019, "#91754d");
  for (let i = 0; i <= size; i += 2) {
    const at = i - edge, length = i % 4 === 0 ? 0.135 : 0.066;
    for (const sign of [-1, 1]) {
      block(at, -0.009, sign * (edge + 0.17), 0.024, 0.012, length, "#957243");
      block(sign * (edge + 0.17), -0.009, at, length, 0.012, 0.024, "#957243");
    }
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    // Brass compass roses at the four corners, clear of the lighthouse tiles.
    const cx = x * (edge + .17), cz = z * (edge + .17);
    frame.part("drum", "#c68a35", cx, -.008, cz, .355, .056, .355);
    frame.part("drum", "#406f6e", cx, .024, cz, .304, .014, .304);
    for (const angle of [0, Math.PI / 2]) {
      frame.part("gem", "#ffe399", cx, .035, cz, .093, .046, .33, 0, angle);
      frame.part("gem", "#d89e50", cx, .035, cz, .056, .035, .227, 0, angle + Math.PI / 4);
    }
    frame.part("octagon", "#af513a", cx, .059, cz, .063, .024, .063);
  }
  return frame.finish();
}

const frameInk = new THREE.MeshBasicMaterial({vertexColors:true, toneMapped:false});

export function BoardFrame({ size }: { size: number }) {
  const shape = useMemo(() => makeFrame(size), [size]);
  useEffect(() => () => shape.dispose(), [shape]);
  return <mesh geometry={shape} material={frameInk} dispose={null} />;
}
