import { BufferAttribute, BufferGeometry } from "three";
import type { Tile } from "../game/types";
import { foreshore } from "./foreshore";
import { Miniature } from "./miniature";

interface Span {
  vertex: number;
  index: number;
  vertices: number;
  indices: number;
}

export interface ShoreBatch {
  size: number;
  shore: BufferGeometry;
  edges: Map<number, Span>;
}

// A pan usually changes only the edges entering and leaving the viewport.
// Keep offsets into the last committed mesh, not another copy of its vertices.
export class ShoreBuilder {
  private previous?: ShoreBatch;
  private fresh?: Miniature;
  private added = new Map<number, Span>();
  private edges = new Map<number, Span>();
  private vertices = 0;
  private indices = 0;
  private unchanged = true;
  private size: number;

  constructor(size: number, previous?: ShoreBatch) {
    this.size = size;
    if (previous?.size === size) this.previous = previous;
  }

  add(tile: Tile, bank: Tile, direction: number, height: number) {
    // The seed and coordinates are fixed by board size, water tile and side.
    const rock = bank.terrain === "mountain";
    const key = tile.id * 8 + direction * 2 + Number(rock);
    let span = this.previous?.edges.get(key);
    if (!span) {
      const m = this.fresh ??= new Miniature();
      const vertex = m.vertexCount, index = m.indexCount, origin = (this.size-1)/2;
      foreshore(m, tile.x-origin, height, tile.y-origin, bank.x-tile.x, bank.y-tile.y, tile.id*3+bank.id, rock);
      span = { vertex, index, vertices: m.vertexCount - vertex, indices: m.indexCount - index };
      this.added.set(key,span);
      this.unchanged = false;
    }
    if (span.vertex !== this.vertices) this.unchanged = false;
    this.edges.set(key, { ...span, vertex: this.vertices, index: this.indices });
    this.vertices += span.vertices;
    this.indices += span.indices;
  }

  finish(): ShoreBatch {
    const { previous, edges, size, vertices, indices } = this;
    if (previous && this.unchanged && previous.edges.size === edges.size) return previous;
    const fresh = (this.fresh ?? new Miniature()).finish();
    if (!previous || edges.size === this.added.size) return { size, edges, shore: fresh };

    // Repack in the exact same order as a fresh bake, still a single draw.
    const shore = new BufferGeometry();
    const attributes = ["position", "normal", "color"] as const;
    for (const name of attributes) shore.setAttribute(name,new BufferAttribute(new Float32Array(vertices*3),3));
    const index = vertices > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
    for (const [key, out] of edges) {
      const added = this.added.get(key);
      const from = added ?? previous.edges.get(key)!;
      const source = added ? fresh : previous.shore;
      for (const name of attributes) {
        const data = source.getAttribute(name).array;
        shore.getAttribute(name).array.set(data.subarray(from.vertex*3,(from.vertex + from.vertices)*3),out.vertex*3);
      }
      const base = out.vertex - from.vertex, src = source.index!.array;
      for (let i=0; i<out.indices; i++) index[out.index+i] = src[from.index+i] + base;
    }
    shore.setIndex(new BufferAttribute(index,1));
    shore.computeBoundingSphere();
    return { size, edges, shore };
  }
}
