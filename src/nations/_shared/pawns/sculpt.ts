import { BufferGeometry, Color, Float32BufferAttribute, Euler, Matrix4, Quaternion, Vector3, type Vector3Tuple } from "three";
import { setMiniatureColor } from "../../../scene/miniature";
import type { HeroId } from "../../../game/types";
import { portraitLayout } from "./face";
import { storyPalette } from "./storyPalette";
import type { NationId } from "../../types";

// A single enamel layer takes the current owner's colour, including custom games.
// All other surfaces are baked. This includes the contrasting linings and trims.
export const SOLE_Y = .119;
export const enamel = Symbol("enamel");
export type Paint = string | typeof enamel;
export type Point = Vector3Tuple;
export const gilt = "#ffbc3d", glint = "#fff1a1", pearl = "#fff4dc", ink = "#22223d";
export const wood = "#a45233", iron = "#394665", silver = "#b6d6ec";
export const sides = [-1, 1] as const;

const uniforms = {
  imperia:  { shade: "#30205b", trim: "#ffbd3c", scarf: "#f03138", hair: "#392550", gleam: "#7967a0", root: "#1f1a38" },
  determia: { shade: "#16325a", trim: "#f4eacd", scarf: "#b65c35", hair: "#bdcbe8", gleam: "#f6f4ff", root: "#6f79a6" },
  nosta:    { shade: "#572944", trim: "#ffedbd", scarf: "#cc421c", hair: "#b55630", gleam: "#faa965", root: "#733441" },
  ida:      { shade: "#7d1b43", trim: "#fff1cc", scarf: "#ffb11c", hair: "#87223c", gleam: "#d35a5b", root: "#4e1d38" },
  rina:     { shade: "#063a50", trim: "#fff3cd", scarf: "#4ce4fb", hair: "#1d4d61", gleam: "#53a1ae", root: "#16273e" },
} satisfies Record<NationId, unknown>;

// A cross section at y with x/z radii and optional lateral offset.
type Section = [y: number, rx: number, rz: number, x?: number, z?: number];
const origin: Point = [0, 0, 0];
const up = new Vector3(0, 1, 0);
const point = new Vector3();

const palette = new Map<Paint, Color>();
const side = new Vector3(), normal = new Vector3(), slope = new Vector3();
function tint(color: Paint) {
  let value = palette.get(color);
  if (!value) {
    value = color === enamel ? new Color(1,1,1) : setMiniatureColor(new Color(), color);
    palette.set(color,value);
  }
  return value;
}

// The body and owner paint remain separate, even along a shared curved seam.
// Vertices along a turned surface share the same normal on both sides.
class Surface {
  private positions: number[] = [];
  private colors: number[] = [];
  private normals: number[] = [];
  private indices: number[] = [];

  get count() { return this.positions.length / 3; }

  vertex(frame: Matrix4, color: Color, p: Point, n: Vector3) {
    point.fromArray(p).applyMatrix4(frame);
    this.positions.push(point.x,point.y,point.z);
    point.copy(n).transformDirection(frame);
    this.normals.push(point.x,point.y,point.z);
    this.colors.push(color.r,color.g,color.b);
  }

  polygon(frame: Matrix4, color: Color, points: Point[], reverse = false) {
    const start = this.count;
    normal.fromArray(points[1]).sub(point.fromArray(points[0]));
    normal.cross(side.fromArray(points[2]).sub(point));
    if (reverse) normal.negate();
    for (let i=0;i<points.length;i++)
      this.vertex(frame,color,points[reverse ? points.length-i-1 : i],normal);
    for (let i=1;i<points.length-1;i++) this.indices.push(start,start+i,start+i+1);
  }

  panel(frame: Matrix4, color: Color | ((i: number, j: number) => Color), rows: Point[][], joined: boolean) {
    const start = this.count, width = rows[0].length;
    for (let i=0;i<rows.length;i++) {
      const row = rows[i], prev = rows[Math.max(0,i-1)], next = rows[Math.min(i+1,rows.length-1)];
      for (let j=0;j<width;j++) {
        const left = j===0 ? joined ? width-1 : 0 : j-1;
        const right = j===width-1 ? joined ? 0 : width-1 : j+1;
        side.fromArray(row[right]).sub(point.fromArray(row[left]));
        slope.fromArray(next[j]).sub(point.fromArray(prev[j]));
        normal.crossVectors(side,slope);
        this.vertex(frame,typeof color === "function" ? color(i,j) : color,row[j],normal);
        if (i && right !== j) {
          const a = start + (i-1)*width+j, b = start + (i-1)*width+right;
          this.indices.push(a,b,a+width,b,b+width,a+width);
        }
      }
    }
  }

  finish() {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position",new Float32BufferAttribute(this.positions,3));
    geometry.setAttribute("normal",new Float32BufferAttribute(this.normals,3));
    geometry.setAttribute("color",new Float32BufferAttribute(this.colors,3));
    geometry.setIndex(this.indices);
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    return geometry;
  }
}

/**
 * Local joints let the rider, driver and deckhand wear the very same uniform.
 * All coordinates are baked into two indexed meshes. +Y is up, -Z is forward.
 */
export class Figure {
  private readonly body = new Surface();
  private readonly paint = new Surface();
  private frame = new Matrix4();
  private readonly skins: { start: number; end: number; frame: Matrix4; id?: HeroId }[] = [];
  private member?: { id: HeroId; scale: number };

  constructor(
    readonly nation: NationId,
    readonly facing: "left" | "right" | "front" = "right",
    private readonly subject?: HeroId,
    readonly paired = false,
  ) {}

  get heroId() { return this.member?.id ?? this.subject; }
  get colors() { return this.heroId ? storyPalette[this.heroId] : uniforms[this.nation]; }

  // Keep a group laid out across the screen at either board heading.
  formation(draw: () => void) {
    this.at(origin,draw,[0,this.facing === "left" ? Math.PI/4 : -Math.PI/4,0]);
  }

  // A shared body mesh and enamel draw, with independent costumes
  // and portrait projections. The head scales with its own wearer.
  person(id: HeroId, offset: Point, yaw: number, scale: number, draw: () => void) {
    this.member = { id, scale };
    this.at(offset, draw, [0,yaw,0], scale);
    this.member = undefined;
  }

  at(offset: Point, draw: () => void, rotation: Point | Quaternion = origin, scale = 1) {
    const parent = this.frame;
    this.frame = rotation instanceof Quaternion
      ? new Matrix4().makeRotationFromQuaternion(rotation)
      : new Matrix4().makeRotationFromEuler(new Euler(...rotation));
    this.frame.scale(point.setScalar(scale)).setPosition(...offset).premultiply(parent);
    draw();
    this.frame = parent;
  }

  // The crew can sit lower on a saddle or deck. Their heads always use the
  // same physical dimensions, independent of the scale of their parent joint.
  rigid(offset: Point, draw: () => void) {
    this.at(offset,draw,origin,(this.member?.scale ?? 1)/this.frame.getMaxScaleOnAxis());
  }

  faceSurface(draw: () => void) {
    const start = this.body.count;
    draw();
    this.skins.push({ start, end: this.body.count, frame: this.frame.clone(), id: this.heroId });
  }

  facet(color: Paint, vertices: Point[], twoSided = false) {
    const layer = color === enamel ? this.paint : this.body;
    const ink = tint(color);
    layer.polygon(this.frame,ink,vertices);
    if (twoSided) layer.polygon(this.frame,ink,vertices,true);
  }

  panel(color: Paint, rows: Point[][], joined = false) {
    const layer = color === enamel ? this.paint : this.body;
    layer.panel(this.frame,tint(color),rows,joined);
  }

  // Bake the shadow in a parting and the silk sheen into the same surface.
  // Values run from the root colour (-1) through hair (0) to the highlight (1).
  hairPanel(rows: Point[][], shade: (i: number, j: number) => number, joined = false) {
    const base = tint(this.colors.hair), dark = tint(this.colors.root), light = tint(this.colors.gleam);
    const color = new Color();
    this.body.panel(this.frame,(i,j) => {
      const amount = shade(i,j);
      return color.copy(base).lerp(amount < 0 ? dark : light, Math.abs(amount));
    },rows,joined);
  }

  // Facets are wound counterclockwise seen from above. Use an open band for
  // a raised rim or a two-tone stripe, a loft with end faces for solid forms.
  band(color: Paint, lower: Point[], upper: Point[]) {
    for (let i = 0; i < lower.length; i++) {
      const j = (i + 1) % lower.length;
      this.facet(color, [lower[i], lower[j], upper[j], upper[i]]);
    }
  }

  loft(color: Paint, sections: Section[], steps: number | "cut" = 10) {
    const rings = sections.map(([y, rx, rz, x = 0, z = 0]): Point[] => {
      if (steps !== "cut") return ellipse(x,y,z,rx,rz,steps);
      // Superellipses round off each corner without losing the plane of a
      // tunic, the toe of a boot, or the pressed plates of a vehicle.
      const curve = (u: number) => Math.sign(u)*Math.abs(u)**.53;
      return ellipse(0,0,0,1,1,12).map(([u,,v]) => [x+rx*curve(u),y,z+rz*curve(v)]);
    });
    this.panel(color,rings,true);
    this.facet(color, rings[0].reverse());
    this.facet(color, rings[rings.length - 1]);
  }

  // Horizontal sizes here are diameters, as in the Miniature library.
  block(color: Paint, x: number, y: number, z: number, w: number, h: number, d: number) {
    const bevel = Math.min(w,h,d,.085)*.19;
    this.loft(color, [
      [y-h/2,w/2-bevel,d/2-bevel,x,z],[y-h/2+bevel,w/2,d/2,x,z],
      [y+h/2-bevel,w/2,d/2,x,z],[y+h/2,w/2-bevel,d/2-bevel,x,z],
    ],"cut");
  }

  drum(color: Paint, x: number, y: number, z: number, w: number, h: number, d = w, steps = 10) {
    this.loft(color, [[y - h/2, w/2, d/2, x, z], [y + h/2, w/2, d/2, x, z]], steps);
  }

  bead(color: Paint, x: number, y: number, z: number, w: number, h = w, d = w) {
    this.loft(color, [
      [y-h/2,w*.12,d*.12,x,z],[y-h*.34,w*.37,d*.37,x,z],[y,w/2,d/2,x,z],
      [y+h*.34,w*.37,d*.37,x,z],[y+h/2,w*.12,d*.12,x,z],
    ],w>.075 ? 12 : 8);
  }

  along(a: Point, b: Point, draw: (length: number) => void) {
    const delta = new Vector3().fromArray(b).sub(point.fromArray(a));
    const h = delta.length();
    this.at(a, () => draw(h), new Quaternion().setFromUnitVectors(up, delta.normalize()));
  }

  rod(color: Paint, a: Point, b: Point, diameter: number, steps = 8) {
    this.along(a,b,h => this.drum(color,0,h/2,0,diameter,h,diameter,steps));
  }

  finish() {
    const { blankUV } = portraitLayout(this.nation, this.heroId);
    const body = this.body.finish(), enamel = this.paint.finish();
    const positions = body.getAttribute("position");
    const normals = body.getAttribute("normal");
    const uv = new Float32BufferAttribute(new Float32Array(positions.count * 2),2);
    for (let i = 0; i < positions.count; i++) uv.setXY(i,...blankUV);
    for (const { start, end, frame, id } of this.skins) {
      const { portraitUV } = portraitLayout(this.nation, id);
      const inverse = frame.clone().invert();
      for (let i = start; i < end; i++) {
        const { x, y, z } = point.fromBufferAttribute(positions,i).applyMatrix4(inverse);
        uv.setXY(i,...portraitUV(x,y));
        // Soft, broad lighting preserves the illustrated eyes at a steep board
        // angle. Separate normals keep a rounded jaw instead of a hard crease.
        point.set(2.84*x,3.23*y,z < 0 ? -1 : 1).transformDirection(frame);
        normals.setXYZ(i,point.x,point.y,point.z);
      }
    }
    body.setAttribute("uv",uv);
    return { body, enamel };
  }
}

export function ellipse(x: number, y: number, z: number, rx: number, rz: number, steps = 12): Point[] {
  return Array.from({ length: steps }, (_, i) => {
    const a = i * Math.PI * 2 / steps;
    return [x + rx * Math.sin(a), y, z + rz * Math.cos(a)];
  });
}
