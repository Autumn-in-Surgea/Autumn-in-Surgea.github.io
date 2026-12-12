// Development-only contact sheet. Hold terrain layout, lighting and scale
// constant while comparing the actual models used by the five nations.
import * as THREE from "three";
import { BUILDINGS } from "../../src/game/data/config";
import { MODEL_SETS, getTerrainAssets } from "../../src/nations/models";
import { NATIONS } from "../../src/nations/registry";
import type { BuildingVisualTier } from "../../src/scene/buildingVisualTier";
import { miniatureMaterial } from "../../src/scene/miniature";
import { terrainCapOffset, terrainHeight } from "../../src/scene/terrainElevation";
import { portGangway } from "../../src/scene/Waterfront";

const atlas = document.querySelector("canvas")!;
const tier = document.querySelector("select")!;
const far = document.querySelector<HTMLInputElement>("#far")!;
const mono = document.querySelector<HTMLInputElement>("#mono")!;
const link = document.querySelector("a")!;
const buildings = Object.values(BUILDINGS);
const left = 146, header = 78, width = 206, height = 198, scale = 2;
atlas.width = (left + width * NATIONS.length + 24) * scale;
atlas.height = (header + height * buildings.length + 20) * scale;
const ctx = atlas.getContext("2d")!;
ctx.scale(scale, scale);
ctx.textAlign = "center";
ctx.textBaseline = "middle";

const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setSize(width * scale, height * scale, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-width/2, width/2, height/2, -height/2, .1, 60);
camera.position.set(-13, 17.14, 13);
camera.lookAt(0, .14, 0);
camera.zoom = 126;
camera.updateProjectionMatrix();
const key = new THREE.DirectionalLight("#ffefd5", 1.95);
key.position.set(-10, 16, 5);
key.castShadow = true;
Object.assign(key.shadow.camera, { left: -1, right: 1, bottom: -1, top: 1, near: .1, far: 60 });
key.shadow.normalBias = .015;
key.shadow.bias = -.0003;
const fill = new THREE.DirectionalLight("#e1ecfa", .65);
fill.position.set(8, 6, -10);
scene.add(key, fill, new THREE.AmbientLight("#fffaff", .62), new THREE.HemisphereLight("#edf3ff", "#afb5c6", 1.18));

const clay = new THREE.MeshStandardMaterial({ color: "#bcbcbc", flatShading: true });
const top = new THREE.Mesh(new THREE.BufferGeometry(), clay.clone());
top.position.y = -terrainCapOffset;
top.receiveShadow = true;
const base = top.clone();
base.material = clay.clone();
base.position.y = -.16;
base.scale.set(.984, .24, .984);
scene.add(top, base);
const sites = { lumberHut: "forestEdge", forestTemple: "forestShrine", mine: "quarry", mountainTemple: "ridge" } as const;
const bank = terrainHeight({ terrain: "plain" }) - terrainHeight({ terrain: "shallow" });

function label(value: string, x: number, y: number, small = false) {
  ctx.fillStyle = small ? "#496377" : "#193855";
  ctx.font = small ? "400 15px Han" : "700 20px Han";
  ctx.fillText(value, x, y);
}

let revision = 0;
function draw() {
  const version = ++revision;
  const stage = Number(tier.value) as BuildingVisualTier;
  const simple = far.checked;
  // A single unpainted material removes even differences in vertex brightness.
  scene.overrideMaterial = mono.checked ? clay : null;
  ctx.fillStyle = "#edf2f3";
  ctx.fillRect(0, 0, atlas.width, atlas.height);
  label("西陆经略", 82, 32);
  label(["一档", "二档", "三档"][stage-1] + (simple ? " · 远景" : " · 近景"), 82, 57, true);
  buildings.forEach((building, row) => {
    const y = header + row * height;
    ctx.fillStyle = "#ccdadf";
    ctx.fillRect(24, y, atlas.width / scale - 48, 1);
    label(building.name, 82, y + height / 2);
  });
  NATIONS.forEach((nation, column) => {
    const x = left + column * width;
    const assets = getTerrainAssets(nation.id);
    ctx.fillStyle = nation.boardColor;
    ctx.fillRect(x + width / 2 - 19, 8, 38, 5);
    label(nation.name, x + width / 2, 35);
    label(nation.english, x + width / 2, 59, true);
    buildings.forEach(({ id, terrain }, row) => {
      const shell = assets.shells[terrain[0]];
      top.geometry = shell.cap;
      top.material.color.set(shell.color);
      base.geometry = shell.plinth;
      base.material.color.set(shell.plinthColor);
      const parts = [MODEL_SETS[nation.id].building(id, nation.boardColor, stage, true, false, simple)];
      if (id in sites) parts.push(assets.developed(sites[id as keyof typeof sites], simple));
      if (id === "port") parts.push(portGangway(bank, stage));
      const meshes = parts.map(geometry => {
        const mesh = new THREE.Mesh(geometry, miniatureMaterial);
        mesh.castShadow = mesh.receiveShadow = true;
        return mesh;
      });
      scene.add(...meshes);
      renderer.render(scene, camera);
      ctx.drawImage(renderer.domElement, x, header + row * height, width, height);
      scene.remove(...meshes);
      parts.forEach(geometry => geometry.dispose());
    });
  });
  if (link.href) URL.revokeObjectURL(link.href);
  link.removeAttribute("href");
  link.download = `buildings-${stage}${simple ? "-far" : ""}${mono.checked ? "-mono" : ""}.png`;
  atlas.toBlob(blob => {
    if (blob && version === revision) link.href = URL.createObjectURL(blob);
  });
}

Promise.all([document.fonts.load("700 20px Han"), document.fonts.load("400 15px Han")]).then(() => {
  draw();
  document.querySelector("form")!.addEventListener("change", draw);
});
