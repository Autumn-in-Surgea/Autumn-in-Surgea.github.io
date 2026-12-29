import { AmbientLight, Box3, DirectionalLight, Group, HemisphereLight, Matrix4,
  Mesh, OrthographicCamera, Scene, Vector3, WebGLRenderer } from "three";
import type { UnitType } from "../../src/game/types";
import { NATIONS } from "../../src/nations/registry";
import { nationalUnits } from "../../src/nations/_shared/pawns";
import { portraitTexture } from "../../src/nations/_shared/pawns/face";
import { miniatureMaterial } from "../../src/scene/miniature";
import { unitFacingYaw } from "../../src/scene/unitFacing";
import { rosterColumns, rosterRows, rosterSlots } from "../../src/ui/roster";

// Render once at development time. Opening a drawer on a phone then only
// requires one small image per visible faction and no extra WebGL context.
const side = 108;
const renderer = new WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(side * 3, side * 3, false);
const scene = new Scene();
const key = new DirectionalLight(0xfff9ef, 1.84);
key.position.set(-7, 15, 8);
const rim = new DirectionalLight(0xe1ecfa, .3);
rim.position.set(8, 6, -10);
scene.add(key, rim, new AmbientLight(0xf2f7ff, .71), new HemisphereLight(0xe3f0f8, 0x829489, .94));
const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 20);
camera.position.set(-3.25, 3.4, 5);
camera.lookAt(0, 0, 0);
camera.updateMatrixWorld();

const material = miniatureMaterial.clone();
material.flatShading = false;
material.metalness = .018;
material.roughness = .84;
const paint = material.clone();
material.map = portraitTexture("open");
const group = new Group();
group.rotation.y = unitFacingYaw.right;
group.updateMatrixWorld();
scene.add(group);
const view = new Matrix4().multiplyMatrices(camera.matrixWorldInverse, group.matrixWorld);
const vertex = new Vector3();

function render(nation: typeof NATIONS[number], mask = false) {
  const sheet = document.createElement("canvas");
  sheet.width = rosterColumns * side;
  sheet.height = rosterRows * side;
  const ctx = sheet.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  // Custom flags reuse the imperial sculpture. Capture only the visible
  // enamel, retaining depth from the body and all fixed equipment.
  material.colorWrite = !mask;
  paint.color.set(mask ? "#ffffff" : nation.boardColor);
  const models = nationalUnits(nation.id);
  for (const [type, slot] of Object.entries(rosterSlots)) {
    const { body, enamel } = models.unit(type as UnitType, "right");
    const base = new Mesh(body, material);
    base.renderOrder = -1;
    group.add(base, new Mesh(enamel, paint));
    const bounds = new Box3();
    for (const geometry of [body, enamel]) {
      const positions = geometry.getAttribute("position");
      for (let i = 0; i < positions.count; i++)
        bounds.expandByPoint(vertex.fromBufferAttribute(positions, i).applyMatrix4(view));
    }
    const { x, y } = bounds.getCenter(new Vector3());
    const size = bounds.getSize(new Vector3());
    // One base scale for infantry. Allow long weapons and ships more room.
    const half = Math.max(.89, size.x, size.y) * .535;
    camera.left = x - half;
    camera.right = x + half;
    camera.top = y + half;
    camera.bottom = y - half;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    ctx.drawImage(renderer.domElement, slot % rosterColumns * side, Math.floor(slot / rosterColumns) * side, side, side);
    group.clear();
  }
  const link = document.createElement("a");
  link.download = (mask ? "enamel" : nation.id) + ".webp";
  link.href = sheet.toDataURL("image/webp", .94);
  link.append(mask ? "自定义势力着色区" : nation.name, sheet);
  document.querySelector("main")!.append(link);
}
for (const nation of NATIONS) render(nation);
render(NATIONS.find(nation => nation.id === "imperia")!, true);
renderer.dispose();
