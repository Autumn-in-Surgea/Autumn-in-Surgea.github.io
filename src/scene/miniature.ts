import * as THREE from "three";

type Point = [number, number, number];

// Each prototype occupies a unit box, including its cap. Sculptors can specify
// a physical width rather than switching between a radius and a diameter.
function unitBounds(geometry: THREE.BufferGeometry) {
  geometry.computeBoundingBox();
  const size = geometry.boundingBox!.getSize(new THREE.Vector3());
  return geometry.scale(1 / size.x, 1 / size.y, 1 / size.z);
}

function bevelBox() {
  const footprint = new THREE.Shape();
  const cut = 0.1;
  const corners: [number, number][] = [
    [-0.5 + cut, -0.5], [0.5 - cut, -0.5], [0.5, -0.5 + cut], [0.5, 0.5 - cut],
    [0.5 - cut, 0.5], [-0.5 + cut, 0.5], [-0.5, 0.5 - cut], [-0.5, -0.5 + cut],
  ];
  footprint.moveTo(...corners[0]);
  for (const corner of corners.slice(1)) footprint.lineTo(...corner);
  footprint.closePath();
  const geometry = new THREE.ExtrudeGeometry(footprint, {
    depth: 0.9, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.035, bevelSegments: 1,
  }).rotateX(-Math.PI / 2).center();
  return unitBounds(geometry);
}

// Turned profiles produce a few broad, polished planes, like cuts on a wooden
// chessman. These small prototypes bake into the same per-asset buffer.
function turnedProfile(sides: number, profile: [radius: number, height: number][]) {
  return unitBounds(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides));
}

const prototypes = {
  foliage: turnedProfile(8, [[0,-0.5], [0.31,-0.41], [0.5,-0.15], [0.46,0.17], [0.28,0.41], [0.06,0.5], [0,0.5]]),
  whorl: turnedProfile(8, [[0,-0.5], [0.37,-0.5], [0.5,-0.35], [0.34,-0.06], [0.18,0.23], [0.025,0.5], [0,0.5]]),
  crystal: turnedProfile(6, [[0,-0.5], [0.36,-0.41], [0.49,-0.25], [0.47,0.28], [0.25,0.41], [0,0.5]]),
  box: new THREE.BoxGeometry(1, 1, 1),
  bevel: bevelBox(),
  disc: new THREE.CylinderGeometry(0.5, 0.5, 1, 20),
  octagon: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
  drum: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
  spire: new THREE.ConeGeometry(0.5, 1, 8),
  spire4: unitBounds(new THREE.ConeGeometry(0.5, 1, 4).rotateY(Math.PI / 4)),
  hip: unitBounds(new THREE.CylinderGeometry(0.19, 0.5, 1, 4).rotateY(Math.PI / 4)),
  gem: new THREE.OctahedronGeometry(0.5),
  crown: unitBounds(new THREE.DodecahedronGeometry(0.5)),
};

export const miniatureMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.72,
  metalness: 0.1,
  flatShading: true,
});

export function setMiniatureColor(target: THREE.Color, color: string) {
  const { h, s, l } = target.set(color).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
  return target.setHSL(
    h, Math.min(1, s * 1.13), l + 0.027 * Math.sin(Math.PI * l), THREE.SRGBColorSpace,
  );
}

// Bake a coloured assembly into a single indexed mesh. No model part needs its
// own material, draw call, raycast, or React component after the sculpt is built.
export class Miniature {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];
  private matrix = new THREE.Matrix4();
  private normalMatrix = new THREE.Matrix3();
  private point = new THREE.Vector3();
  private origin = new THREE.Vector3();
  private edge = new THREE.Vector3();
  private rotation = new THREE.Quaternion();
  private euler = new THREE.Euler();
  private color = new THREE.Color();

  get vertexCount() { return this.positions.length / 3; }
  get indexCount() { return this.indices.length; }

  // Leave earlier parts at their original size. Only a non-uniform scale changes normals.
  scaleFrom(firstVertex: number, scale: number, height = scale) {
    if (height !== scale) this.normalMatrix.getNormalMatrix(this.matrix.makeScale(scale, height, scale));
    for (let i = firstVertex * 3; i < this.positions.length; i += 3) {
      this.positions[i] *= scale;
      this.positions[i + 1] *= height;
      this.positions[i + 2] *= scale;
      if (height !== scale) this.point.fromArray(this.normals, i).applyNormalMatrix(this.normalMatrix).toArray(this.normals, i);
    }
  }

  // Orient only the new structure. Existing resource vertices stay in tile space.
  placeFrom(firstVertex: number, yaw: number, scale: number, x: number, z: number) {
    this.matrix.makeRotationY(yaw);
    this.applyFrom(firstVertex, scale, x, z);
  }

  tiltFrom(firstVertex: number, pivotY: number, angle: number) {
    this.matrix.makeRotationZ(angle);
    this.applyFrom(firstVertex, 1, 0, 0, pivotY);
  }

  private applyFrom(firstVertex: number, scale: number, x: number, z: number, pivotY = 0) {
    for (let i = firstVertex * 3; i < this.positions.length; i += 3) {
      this.point.fromArray(this.positions, i);
      this.point.y -= pivotY;
      this.point.applyMatrix4(this.matrix).multiplyScalar(scale);
      this.point.y += pivotY;
      this.point.x += x;
      this.point.z += z;
      this.point.toArray(this.positions, i);
      this.point.fromArray(this.normals, i).applyMatrix4(this.matrix).toArray(this.normals, i);
    }
  }

  part(shape: keyof typeof prototypes, color: string, x: number, y: number, z: number,
    width: number, height: number, depth: number, rx = 0, ry = 0, rz = 0) {
    this.matrix.makeRotationFromEuler(this.euler.set(rx, ry, rz));
    this.matrix.scale(this.point.set(width, height, depth));
    this.matrix.setPosition(x, y, z);
    this.append(prototypes[shape], color);
  }

  box(color: string, x: number, y: number, z: number,
    width: number, height: number, depth: number, rx = 0, ry = 0, rz = 0) {
    this.part("box", color, x, y, z, width, height, depth, rx, ry, rz);
  }

  beam(color: string, from: Point, to: Point, width: number, depth = width) {
    const difference = this.point.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const length = difference.length();
    if (length < 0.00001) return;
    this.rotation.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, difference.normalize());
    this.matrix.makeRotationFromQuaternion(this.rotation);
    this.matrix.scale(this.point.set(width, length, depth));
    this.matrix.setPosition((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
    this.append(prototypes.box, color);
  }

  /** A flat-shaded convex face in model space, with an outward-facing winding. */
  face(color: string, points: Point[]) {
    if (points.length < 3) return;
    this.point.fromArray(points[1]).sub(this.origin.fromArray(points[0]));
    this.point.cross(this.edge.fromArray(points[2]).sub(this.origin)).normalize();
    const start = this.positions.length / 3;
    setMiniatureColor(this.color, color);
    for (const p of points) {
      this.positions.push(...p);
      this.normals.push(this.point.x, this.point.y, this.point.z);
      this.colors.push(this.color.r, this.color.g, this.color.b);
    }
    for (let i = 1; i < points.length-1; i++) this.indices.push(start, start+i, start+i+1);
  }

  private append(geometry: THREE.BufferGeometry, color: string) {
    const positions = geometry.getAttribute("position");
    const normals = geometry.getAttribute("normal");
    const base = this.positions.length / 3;
    this.normalMatrix.getNormalMatrix(this.matrix);
    setMiniatureColor(this.color, color);
    for (let i = 0; i < positions.count; i++) {
      this.point.fromBufferAttribute(positions, i).applyMatrix4(this.matrix);
      this.positions.push(this.point.x, this.point.y, this.point.z);
      this.point.fromBufferAttribute(normals, i).applyNormalMatrix(this.normalMatrix);
      this.normals.push(this.point.x, this.point.y, this.point.z);
      this.colors.push(this.color.r, this.color.g, this.color.b);
    }
    const index = geometry.index;
    const count = index ? index.count : positions.count;
    for (let i = 0; i < count; i++) this.indices.push(base + (index ? index.getX(i) : i));
  }

  finish() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeBoundingSphere();
    return geometry;
  }
}
