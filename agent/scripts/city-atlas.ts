// npm run dev → /agent/scripts/city-atlas.html. The comparison sheet is
// generated from the actual meshes and stays outside the release bundle.
import * as THREE from "three";
import { MODEL_SETS, cityLayoutSeed, getTerrainAssets } from "../../src/nations/models";
import { NATIONS } from "../../src/nations/registry";
import { miniatureMaterial } from "../../src/scene/miniature";
import { terrainCapOffset } from "../../src/scene/terrainElevation";

const atlas = document.querySelector("canvas")!;
const seed = document.querySelector<HTMLInputElement>("#seed")!;
const column = document.querySelector<HTMLInputElement>("#x")!;
const rowNumber = document.querySelector<HTMLInputElement>("#y")!;
const simple = document.querySelector<HTMLInputElement>("#simple")!;
const capital = document.querySelector<HTMLInputElement>("#capital")!;
const walls = document.querySelector<HTMLInputElement>("#walls")!;
const link = document.querySelector<HTMLAnchorElement>("#download")!;
const levels = ["村落", "一级", "二级", "三级", "四级", "五级", "六级"];
// ?levels=4-6 compares late skylines on a common baseline across all five
// countries. Keep camera and scale identical to the complete sheet.
const late = new URLSearchParams(location.search).get("levels") === "4-6";
const left = 144, header = late ? 92 : 72, step = 207, row = 266, scale = 2;
atlas.width = (left + step * (late ? NATIONS.length : levels.length) + 27) * scale;
atlas.height = (header + row * (late ? 3 : NATIONS.length) + 18) * scale;
const paper = atlas.getContext("2d")!;
paper.scale(scale, scale);
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setSize(step * scale, row * scale, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-step/2, step/2, row/2, -row/2, .1, 60);
camera.position.set(-13, 17.35, 13);
camera.lookAt(0, .35, 0);
camera.zoom = 119;
camera.updateProjectionMatrix();
const key = new THREE.DirectionalLight("#ffefd5", 1.95);
key.position.set(-10, 16, 5);
key.castShadow = true;
Object.assign(key.shadow.camera, { left: -1, right: 1, bottom: -1, top: 1, near: .1, far: 60 });
key.shadow.bias = -.0003;
key.shadow.normalBias = .015;
const fill = new THREE.DirectionalLight("#e1ecfa", .65);
fill.position.set(8, 6, -10);
scene.add(key, fill, new THREE.AmbientLight("#fffaff", .62),
  new THREE.HemisphereLight("#edf3ff", "#afb5c6", 1.18));

function text(value: string, x: number, y: number, size: number, small = false) {
  paper.fillStyle = small ? "#496377" : "#193855";
  paper.font = (small ? "400 " : "700 ") + size + "px Han";
  paper.textAlign = "center";
  paper.textBaseline = "middle";
  paper.fillText(value, x, y);
}

function draw() {
  const site = cityLayoutSeed(seed.value, { x: +column.value, y: +rowNumber.value });
  paper.fillStyle = "#edf2f3";
  paper.fillRect(0, 0, atlas.width, atlas.height);
  text("西陆经略", 84, 42, 23);
  if (late) {
    for (let i = 0; i < 3; i++) {
      const y = header + i * row;
      paper.fillStyle = "#ccdadf";
      paper.fillRect(30, y, atlas.width / scale - 60, 1);
      text(levels[4 + i], 84, y + row / 2, 22);
    }
  } else levels.forEach((label, level) => text(label, left + step * (level + .5), 42, 19));
  for (const [index, nation] of NATIONS.entries()) {
    const x = late ? left + step * (index + .5) : 84;
    const y = late ? 42 : header + (index + .5) * row;
    if (!late) {
      paper.fillStyle = "#ccdadf";
      paper.fillRect(30, y - row / 2, atlas.width / scale - 60, 1);
    }
    paper.fillStyle = nation.boardColor;
    paper.fillRect(x - 19, y - 31, 38, 5);
    text(nation.name, x, y, 22);
    text(nation.english, x, y + 27, 15, true);
    const shell = getTerrainAssets(nation.id).shells.plain;
    const finish = (color: string) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: .86, metalness: .03 });
    const top = new THREE.Mesh(shell.cap, finish(shell.color));
    const plinth = new THREE.Mesh(shell.plinth, finish(shell.plinthColor));
    top.position.y = -terrainCapOffset;
    top.receiveShadow = true;
    plinth.position.y = -.16;
    plinth.scale.set(.984, .24, .984);
    scene.add(top, plinth);
    for (let level = late ? 4 : 0; level < levels.length; level++) {
      const mesh = MODEL_SETS[nation.id].city(nation.color, level, capital.checked, walls.checked, site, simple.checked);
      const city = new THREE.Mesh(mesh, miniatureMaterial);
      city.castShadow = city.receiveShadow = true;
      scene.add(city);
      renderer.render(scene, camera);
      paper.save();
      paper.shadowColor = "#16385433";
      paper.shadowOffsetY = 4 * scale;
      paper.shadowBlur = 7 * scale;
      paper.drawImage(renderer.domElement, left + (late ? index : level) * step,
        header + (late ? level - 4 : index) * row, step, row);
      paper.restore();
      scene.remove(city);
      mesh.dispose();
    }
    scene.remove(top, plinth);
    top.material.dispose();
    plinth.material.dispose();
  }
  atlas.toBlob(blob => {
    if (!blob) return;
    if (link.href) URL.revokeObjectURL(link.href);
    link.href = URL.createObjectURL(blob);
  });
}

Promise.all([document.fonts.load("700 22px Han"), document.fonts.load("400 15px Han")]).then(() => {
  draw();
  document.querySelector("form")!.addEventListener("change", draw);
  document.querySelector("#next")!.addEventListener("click", () => {
    column.value = String((+column.value + 1) % 80);
    draw();
  });
});
