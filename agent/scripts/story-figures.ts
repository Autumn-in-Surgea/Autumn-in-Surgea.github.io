import * as THREE from "three";
import { HEROES, HERO_IDS } from "../../src/game/story/heroes";
import { portraitTexture, type FaceExpression } from "../../src/nations/_shared/pawns/face";
import { nationalUnits } from "../../src/nations/_shared/pawns";
import { getNation, NATIONS } from "../../src/nations/registry";
import { miniatureMaterial } from "../../src/scene/miniature";
import { unitFacingYaw } from "../../src/scene/unitFacing";

// Render the same cached body, enamel and facial expressions used by GameScene.
// The atlas never needs a game or access to a save.
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(768, 768);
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
const view = document.querySelector<HTMLSelectElement>("#view")!;
const expression = document.querySelector<HTMLSelectElement>("#expression")!;
const afloat = document.querySelector<HTMLInputElement>("#afloat")!;
const single = document.querySelector<HTMLInputElement>("#single")!;
const roster = document.querySelector<HTMLElement>("#roster")!;
for (const nation of NATIONS) {
  const emblem = new Image();
  emblem.src = nation.images.emblem;
  emblem.alt = "";
  document.querySelector("aside")!.append(emblem);
}

function portraits() {
  roster.replaceChildren();
  const facing = view.value === "left" ? "left" : "right";
  if (view.value === "portrait") camera.position.set(-3.7,3.4,5);
  else camera.position.set(-3.9,5.1,3.9);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
  material.map = portraitTexture(expression.value as FaceExpression, true);

  const rosterIds = single.checked ? HERO_IDS : HERO_IDS.filter(id => id !== "oriha");
  roster.classList.toggle("single", single.checked);
  for (const [index,id] of rosterIds.entries()) {
    const hero = HEROES[id];
    const nation = getNation(hero.nation)!;
    const role = afloat.checked ? "raft" : hero.type;
    const paired = id === "myoukin" && !single.checked;
    const { body, enamel } = nationalUnits(nation.id).unit(role,facing,id,paired ? "oriha" : undefined);
    const group = new THREE.Group();
    group.add(new THREE.Mesh(body, material), new THREE.Mesh(enamel, paint));
    group.rotation.y = unitFacingYaw[facing];
    group.updateMatrixWorld();
    scene.add(group);
    paint.color.set(nation.boardColor);

    // The cavalry hat and white plume need a taller frame than the pedestrians.
    const matrix = new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse, group.matrixWorld);
    const bounds = new THREE.Box3(), vertex = new THREE.Vector3();
    for (const geometry of [body, enamel]) {
      const vertices = geometry.getAttribute("position");
      for (let i = 0; i < vertices.count; i++)
        bounds.expandByPoint(vertex.fromBufferAttribute(vertices, i).applyMatrix4(matrix));
    }
    const { x, y } = bounds.getCenter(vertex);
    const size = bounds.getSize(vertex);
    const half = Math.max(.89, size.x, size.y) / (2 * .935);
    camera.left = x - half;
    camera.right = x + half;
    camera.top = y + half;
    camera.bottom = y - half;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    scene.remove(group);

    const link = document.createElement("a");
    const title = document.createElement("h2"), skill = document.createElement("p");
    const country = document.createElement("div"), number = document.createElement("b");
    const emblem = new Image(), image = new Image();
    country.className = "country";
    number.textContent = String(index+1).padStart(2,"0");
    emblem.src = nation.images.emblem;
    emblem.alt = "";
    country.append(emblem,nation.name,number);
    image.src = link.href = renderer.domElement.toDataURL("image/png");
    image.className = "figure";
    image.alt = "";
    link.download = paired ? "myoukin-oriha.png" : id + ".png";
    link.title = (paired ? "华明瑾 × 折葉" : hero.role) + " · 保存兵人肖像";
    title.textContent = paired ? "华明瑾 × 折葉" : hero.name;
    skill.textContent = paired ? hero.skill + " · " + HEROES.oriha.skill : id === "myoukin" ? "金丝雀" : hero.skill;
    link.append(country,image,title,skill);
    roster.append(link);
  }
}

view.onchange = expression.onchange = afloat.onchange = single.onchange = portraits;
portraits();
