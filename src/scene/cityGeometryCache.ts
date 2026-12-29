import { Color, type BufferGeometry } from "three";
import { NATIONS } from "../nations/registry";
import { setMiniatureColor } from "./miniature";

interface CityMeshes {
  near?: BufferGeometry;
  far?: BufferGeometry;
  users: number;
}

// Read the same linear RGB values as the miniature vertex buffers. Never
// apply the stone wash or window tint to faction enamel on a roof or flag.
function rgb(r: number, g: number, b: number) {
  return Math.round(r * 255) << 16 | Math.round(g * 255) << 8 | Math.round(b * 255);
}
const enamel = new Set(NATIONS.map(({ color }) => {
  const { r, g, b } = setMiniatureColor(new Color(), color);
  return rgb(r, g, b);
}));

function finishCity(mesh: BufferGeometry) {
  const colors = mesh.getAttribute("color");
  if (!colors) return mesh;
  for (let i = 0; i < colors.count; i++) {
    const r = colors.getX(i), g = colors.getY(i), b = colors.getZ(i);
    if (enamel.has(rgb(r, g, b))) {
      colors.setXYZ(i, .01 + .85*r, .01 + .85*g, .01 + .85*b);
    } else if (b > g * 1.5 && b > r * 1.09) {
      colors.setXYZ(i, .075 + .56*r, .082 + .64*g, .15 + .6*b);
    } else if ((g > r * 1.4 && b > r * 1.25) || (r > g * 2.1 && r > b * 1.8 && r > .31)) {
      colors.setXYZ(i, .03 + .83*r, .02 + .8*g, .008 + .76*b);
    } else {
      const light = .28*r + .55*g + .17*b;
      colors.setXYZ(i, .25 + .27*light + .55*r, .195 + .24*light + .54*g, .12 + .23*light + .55*b);
    }
  }
  return mesh;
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
    return pair[simple ? "far" : "near"] ??= finishCity(build());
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
