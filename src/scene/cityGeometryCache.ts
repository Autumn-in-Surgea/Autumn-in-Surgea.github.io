import type { BufferGeometry } from "three";

interface CityMeshes {
  near?: BufferGeometry;
  far?: BufferGeometry;
  users: number;
}

// Keep both zoom levels while a city belongs to the board, even off screen.
// An outgoing model also stays alive until its exchange animation unmounts.
export class CityGeometryCache {
  private meshes = new Map<string, CityMeshes>();
  private current = new Set<string>();
  private queued = false;

  get(key: string, simple: boolean, build: () => BufferGeometry) {
    let pair = this.meshes.get(key);
    if (!pair) {
      pair = { users: 0 };
      this.meshes.set(key, pair);
    }
    return pair[simple ? "far" : "near"] ??= build();
  }

  retain(key: string) {
    const pair = this.meshes.get(key)!;
    pair.users++;
    return () => {
      pair.users--;
      if (!pair.users && !this.current.has(key)) this.scheduleCleanup();
    };
  }

  keep(keys: Set<string>) {
    this.current = keys;
    this.scheduleCleanup();
  }

  // Wait for all layout effects, including reparenting and StrictMode remounts.
  private scheduleCleanup() {
    if (this.queued) return;
    this.queued = true;
    queueMicrotask(() => {
      this.queued = false;
      for (const [key, pair] of this.meshes) {
        if (pair.users || this.current.has(key)) continue;
        pair.near?.dispose();
        pair.far?.dispose();
        this.meshes.delete(key);
      }
    });
  }
}
