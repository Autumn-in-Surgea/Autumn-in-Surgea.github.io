// npm run dev → /agent/scripts/city-atlas.html. The comparison sheet renders
// the actual meshes under board lighting and stays outside the release bundle.
import * as THREE from "three";
import { MODEL_SETS, cityLayoutSeed, getTerrainAssets } from "../../src/nations/models";
import { NATIONS, getNation } from "../../src/nations/registry";
import { miniatureMaterial } from "../../src/scene/miniature";
import { terrainCapOffset } from "../../src/scene/terrainElevation";
import { mapCameraOffset } from "../../src/scene/boardView";
import { BOARD_FACILITY_SCALE } from "../../src/scene/buildingVisualTier";
import { CityGeometryCache } from "../../src/scene/cityGeometryCache";
import { citySculpture } from "../../src/nations/_shared/danubian/cities";
import { districts, type District } from "../../src/nations/_shared/danubian/cityPlan";

const studies: Record<District, [string, string]> = {
  square: ["仪典广场", "后退主楼，打开前庭"],
  exchange: ["双塔商埠", "错开塔楼，架空连廊"],
  heritage: ["新旧街巷", "保留旧城，沿街扩建"],
  gardens: ["花园会馆", "玻璃穹顶，绿荫庭院"],
  station: ["中央车站", "并列站棚，阶梯街坊"],
};

const landmarkNames = [
  ["奉国寺大殿", "独乐寺观音阁", "隆兴寺摩尼殿"],
  ["青岛街角旅馆", "胶澳总督府", "青岛天主教堂"],
  ["汉口商埠 · 江汉关", "汉口巴公房子", "大智门火车站"],
  ["长春综合法衙", "武大老图书馆", "南京外交部旧址"],
  ["外滩海关大楼", "天津疙瘩楼", "外滩汇丰银行大楼"],
  ["和平饭店", "天津劝业场", "天津渤海大楼"],
  ["伍尔沃斯大厦", "大都会人寿大厦", "公园街大厦"],
  ["克莱斯勒大厦", "帝国大厦", "洛克菲勒中心主楼"],
] as const;
const periods = ["辽宋木构","青岛街景","汉口商埠","近代公建","沪津街坊","沪津商厦","石材商厦","装饰艺术"];

const atlas = document.querySelector("canvas")!;
const input = (id: string) => document.querySelector<HTMLInputElement>("#"+id)!;
const seed = input("seed"), column = input("x"), rowNumber = input("y");
const simple = input("simple"), capital = input("capital"), walls = input("walls");
const sheet = document.querySelector<HTMLSelectElement>("#sheet")!;
const nationSelect = document.querySelector<HTMLSelectElement>("#nation")!;
const link = document.querySelector<HTMLAnchorElement>("#download")!;
for (const n of NATIONS) nationSelect.add(new Option(n.name, n.id));
const params = new URLSearchParams(location.search);
for (const control of [column, rowNumber]) {
  const n = Number(params.get(control.id));
  if (params.has(control.id) && Number.isInteger(n) && n >= 0 && n < 80) control.value = String(n);
}
if (params.get("seed")) seed.value = params.get("seed")!;
const range = params.get("levels");
const stage = document.querySelector<HTMLSelectElement>("#level")!;
if (["5", "6", "7", "8"].includes(params.get("level")!)) stage.value = params.get("level")!;
const mode = range ? "late" : params.get("sheet") ?? "all";
if ([...sheet.options].some(o => o.value === mode)) sheet.value = mode;
nationSelect.value = getNation(params.get("nation") ?? "")?.id ?? "";
const levels = ["村落", "一级", "二级", "三级", "四级", "五级", "六级", "七级", "八级"];
const scale = 2;
const paper = atlas.getContext("2d")!;
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const key = new THREE.DirectionalLight("#ffefd5", 1.95);
key.position.set(-10, 16, 5);
key.castShadow = true;
Object.assign(key.shadow.camera, { left: -1.3, right: 1.3, bottom: -1.3, top: 1.8, near: .1, far: 60 });
key.shadow.bias = -.0003;
key.shadow.normalBias = .015;
const fill = new THREE.DirectionalLight("#e1ecfa", .65);
fill.position.set(8, 6, -10);
scene.add(key, fill, new THREE.AmbientLight("#fffaff", .62),
  new THREE.HemisphereLight("#edf3ff", "#afb5c6", 1.18));

function text(value: string, x: number, y: number, size: number, small = false, align: CanvasTextAlign = "center") {
  paper.fillStyle = small ? "#56746d" : "#123b39";
  paper.font = (small ? "400 " : "700 ") + size + "px Han";
  paper.textAlign = align;
  paper.textBaseline = "middle";
  paper.fillText(value, x, y);
}

function draw() {
  const all = sheet.value === "all", study = sheet.value === "study", town = sheet.value === "town";
  const skyline = sheet.value === "skyline", early = sheet.value === "landmarks";
  const compare = skyline || early;
  nationSelect.options[0].disabled = compare;
  if (compare && !nationSelect.value) nationSelect.value = NATIONS[0].id;
  const focus = !all && getNation(nationSelect.value);
  nationSelect.disabled = all;
  walls.disabled = capital.disabled = town;
  stage.disabled = !study;
  const stages = all ? levels : study ? districts : early ? levels.slice(1,7) : skyline ? levels.slice(7,9) : town ? ["0 – 2 级","3 – 5 级","6 – 8 级"] :
    range === "4-6" ? levels.slice(4,7) : levels.slice(5);
  const rows = all ? NATIONS.length : stages.length;
  const columns = all ? levels.length : compare ? landmarkNames[0].length : NATIONS.length;
  const left = compare ? 136 : 202, header = compare ? 72 : 94, step = compare ? 324 : 205;
  const rowHeight = (i: number) => early ? (i < 4 ? 322 : 376) : skyline ? 458 : town ? 175 : 276;
  const height = Array.from({length:rows},(_,i)=>rowHeight(i)).reduce((a,b)=>a+b);
  const width = left + step * columns + 22;
  atlas.width = width * scale;
  atlas.height = (header + height + 18) * scale;
  paper.scale(scale,scale);
  paper.fillStyle = "#fffefa";
  paper.fillRect(0,0,width,atlas.height/scale);
  if (compare && focus) {
    paper.fillStyle = focus.boardColor;
    paper.fillRect(32,23,6,27);
    text(early ? "一至六级  ·  城市主楼" : "近代纽约  ·  城市主楼", 54, 36, 24, false, "left");
    text(focus.name+"  /  "+(early ? "同城址对照" : studies.square[0]), width-32, 36, 18, false, "right");
  } else {
    text(study ? "城市街区" : town ? "新城街区" : "西陆经略", 32, 37, 24, false, "left");
    text(study ? levels[+stage.value] + (focus ? "  /  五处城址" : "  /  五国对照") : town ? "依邻接等级扩建" : "城市图集", 33, 66, 14, true, "left");
  }
  const camera = new THREE.OrthographicCamera(-step/2,step/2,1,-1,.1,60);
  const cache = new CityGeometryCache();
  let top = header;
  for (let i=0;i<rows;i++) {
    const row = rowHeight(i), frame = compare ? row - 44 : row;
    if (i === 0 || row !== rowHeight(i-1)) {
      renderer.setSize(step*scale, frame*scale,false);
      camera.top = frame/2;
      camera.bottom = -frame/2;
      const lift = early ? (i < 4 ? .078 : .51) : town ? .02 : study && +stage.value < 7 ? .445 : .575;
      camera.position.copy(mapCameraOffset);
      camera.position.y += lift;
      camera.lookAt(0,lift,0);
      camera.zoom = early ? (i < 4 ? 183 : 154) : skyline ? 185 : town ? 125 : study && +stage.value < 7 ? 116 : 105;
      camera.updateProjectionMatrix();
    }
    paper.fillStyle = "#dfdfd2";
    paper.fillRect(29,top,width-58,1);
    const title = all ? NATIONS[i].name : study ? studies[districts[i]][0] : String(stages[i]);
    const sub = all ? NATIONS[i].english : study ? studies[districts[i]][1] :
      compare ? periods[levels.indexOf(title)-1] : town ? ["三栋店屋","增建一栋","两翼合围"][i] : "";
    if (study) {
      paper.fillStyle = "#9a692c";
      paper.font = "700 17px Han";
      paper.fillText(String.fromCharCode(65+i),32,top+row/2-40);
    }
    text(title,32,top+row/2-4,22,false,"left");
    text(sub,33,top+row/2+26,14,true,"left");
    for (let j=0;j<columns;j++) {
      const nation = focus || NATIONS[all ? i : j];
      const x = left+j*step;
      const level = all ? j : study ? +stage.value : levels.indexOf(String(stages[i]));
      // On the comparison sheets, only the main building varies across a row.
      const siteX = (+column.value + (focus && !compare ? j : 0)) % 80;
      const site = cityLayoutSeed(seed.value,{x:siteX,y:+rowNumber.value});
      if (compare) {
        text(landmarkNames[level-1][j],x+step/2,top+frame+11,20);
      } else if (i === 0) {
        const label = all ? levels[j] : focus ? nation.name+"  ·  X"+siteX : nation.name;
        const center = x + step/2;
        if (!all) {
          paper.fillStyle = nation.boardColor;
          paper.fillRect(center-16,24,32,4);
        }
        text(label,center,54,19);
      }
      const models = MODEL_SETS[nation.id];
      const mesh = cache.get(i+"."+j,simple.checked,() =>
        town ? models.building("town",nation.color,(i+1) as 1|2|3,false,false,simple.checked,site)
        : compare ? citySculpture(nation.id,nation.color,level,capital.checked,walls.checked,site,simple.checked,{district:"square",skyline:j as 0|1|2})
        : study ? citySculpture(nation.id,nation.color,level,capital.checked,walls.checked,site,simple.checked,{district:districts[i]})
        : models.city(nation.color,level,capital.checked,walls.checked,site,simple.checked));
      const city = new THREE.Mesh(mesh,miniatureMaterial);
      city.scale.setScalar(BOARD_FACILITY_SCALE);
      city.castShadow = city.receiveShadow = true;
      const shell = getTerrainAssets(nation.id).shells.plain;
      const finish = (color:string) => new THREE.MeshStandardMaterial({color,flatShading:true,roughness:.86,metalness:.03});
      const turf = new THREE.Mesh(shell.cap,finish(shell.color));
      const plinth = new THREE.Mesh(shell.plinth,finish(shell.plinthColor));
      turf.position.y = -terrainCapOffset;
      turf.receiveShadow = true;
      plinth.position.y = -.16;
      plinth.scale.set(.984,.24,.984);
      scene.add(city,turf,plinth);
      renderer.render(scene,camera);
      paper.save();
      paper.shadowColor = "#25422d30";
      paper.shadowOffsetY = 3*scale;
      paper.shadowBlur = 5*scale;
      paper.drawImage(renderer.domElement,x,top,step,frame);
      paper.restore();
      scene.remove(city,turf,plinth);
      turf.material.dispose();
      plinth.material.dispose();
    }
    top += row;
  }
  cache.keep(new Set());
  atlas.toBlob(blob=>{
    if (!blob) return;
    if (link.href) URL.revokeObjectURL(link.href);
    link.href = URL.createObjectURL(blob);
  });
}

Promise.all([document.fonts.load("700 22px Han"),document.fonts.load("400 15px Han")]).then(()=>{
  draw();
  document.querySelector("form")!.addEventListener("change",draw);
  document.querySelector("#next")!.addEventListener("click",()=>{
    column.value=String((+column.value+1)%80);
    draw();
  });
});
