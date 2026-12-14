import * as THREE from "three";
import { UNITS } from "../../src/game/data/config";
import type { UnitType } from "../../src/game/types";
import { portraitTexture, type FaceExpression } from "../../src/nations/_shared/pawns/face";
import { nationalUnits } from "../../src/nations/_shared/pawns";
import { NATIONS } from "../../src/nations/registry";
import { miniatureMaterial } from "../../src/scene/miniature";
import { unitFacingYaw } from "../../src/scene/unitFacing";

// The menu portraits come from the live two-mesh units. Fit their projected
// vertices, not a world bounding box containing empty corners around the hat.
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(768, 768);
const output = document.createElement("canvas");
output.width = output.height = 256;
const ctx = output.getContext("2d")!;
ctx.imageSmoothingQuality = "high";

const scene = new THREE.Scene();
const key = new THREE.DirectionalLight(0xfff9ef, 1.84);
key.position.set(-7, 15, 8);
const rim = new THREE.DirectionalLight(0xe1ecfa, .3);
rim.position.set(8, 6, -10);
scene.add(key, rim, new THREE.AmbientLight(0xf2f7ff, .71), new THREE.HemisphereLight(0xe3f0f8, 0x829489, .94));
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 20);

const material = miniatureMaterial.clone();
material.flatShading = false;
material.metalness = .018;
material.roughness = .84;
const paint = material.clone();
const select = document.querySelector<HTMLSelectElement>("#role")!;
const viewpoint = document.querySelector<HTMLSelectElement>("#view")!;
const expression = document.querySelector<HTMLSelectElement>("#expression")!;
const roster = document.querySelector<HTMLElement>("#roster")!;
for (const [id, unit] of Object.entries(UNITS)) select.add(new Option(unit.name, id));

function portraits() {
  roster.replaceChildren();
  const facing = viewpoint.value === "left" ? "left" : "right";
  if (viewpoint.value === "portrait") camera.position.set(-3.7,3.4,5);
  else camera.position.set(-3.9,5.1,3.9);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
  material.map = portraitTexture(expression.value as FaceExpression);
  // Use one scale for all openings and a second, wider frame for the
  // complete roster. Changing the equipment must never resize the face.
  const figures = NATIONS.map(nation => {
    const role = (select.value || nation.opening.unit) as UnitType;
    const { body, enamel } = nationalUnits(nation.id).unit(role,facing);
    const group = new THREE.Group();
    group.add(new THREE.Mesh(body, material), new THREE.Mesh(enamel, paint));
    group.rotation.y = unitFacingYaw[facing];
    group.updateMatrixWorld();
    const view = new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse, group.matrixWorld);
    const bounds = new THREE.Box3(), vertex = new THREE.Vector3();
    for (const geometry of [body, enamel]) {
      const vertices = geometry.getAttribute("position");
      for (let i = 0; i < vertices.count; i++)
        bounds.expandByPoint(vertex.fromBufferAttribute(vertices, i).applyMatrix4(view));
    }
    return { nation,role,group,bounds };
  });
  const top = Math.max(...figures.map(f => f.bounds.max.y));
  const bottom = Math.min(...figures.map(f => f.bounds.min.y));
  const width = Math.max(...figures.map(f => f.bounds.max.x - f.bounds.min.x));
  const half = select.value ? .744 : Math.max(width,top-bottom) / (2 * .92);
  for (const { nation,role,group,bounds } of figures) {
    scene.add(group);
    paint.color.set(nation.boardColor);
    const x = (bounds.min.x + bounds.max.x) / 2;
    const y = select.value ? (bounds.min.y + bounds.max.y) / 2 : (top+bottom)/2;
    camera.left = x - half;
    camera.right = x + half;
    camera.top = y + half;
    camera.bottom = y - half;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    ctx.clearRect(0, 0, 256, 256);
    ctx.drawImage(renderer.domElement, 0, 0, 256, 256);
    scene.remove(group);

    const save = document.createElement("a"), preview = new Image();
    preview.src = save.href = output.toDataURL("image/png");
    preview.alt = nation.name + UNITS[role].name;
    save.download = nation.id + "-" + role + ".png";
    save.dataset.nation = nation.id;
    save.append(preview, nation.name);
    roster.append(save);
  }
}

select.onchange = portraits;
viewpoint.onchange = portraits;
expression.onchange = portraits;
portraits();
