import { BUILDINGS } from "../../src/game/data/config";
import { NATIONS } from "../../src/nations/registry";
import { cell } from "./atlas-cell";

const atlas = document.querySelector("canvas")!;
const tier = document.querySelector("select")!;
const far = document.querySelector<HTMLInputElement>("#far")!;
const mono = document.querySelector<HTMLInputElement>("#mono")!;
const link = document.querySelector("a")!;
const buildings = Object.values(BUILDINGS);
const compare = document.createElement("optgroup");
compare.label = "三档并排";
for (const nation of NATIONS)
  compare.append(new Option(nation.name + " · 三档并排",nation.id));
tier.append(compare);
const initial = new URLSearchParams(location.search).get("compare");
if (NATIONS.some(n => n.id === initial)) tier.value = initial!;
const left = 146, header = 78, width = 206, height = 198, scale = 2;
atlas.width = (left + width * NATIONS.length + 24) * scale;
atlas.height = (header + height * buildings.length + 20) * scale;
const ctx = atlas.getContext("2d")!;
ctx.scale(scale, scale);
ctx.textAlign = "center";
ctx.textBaseline = "middle";

function label(value: string, x: number, y: number, small = false) {
  ctx.fillStyle = small ? "#496377" : "#193855";
  ctx.font = small ? "400 15px Han" : "700 20px Han";
  ctx.fillText(value, x, y);
}

let revision = 0;
function draw() {
  const version = ++revision;
  const nation = NATIONS.find(n => n.id === tier.value);
  const names = ["一档", "二档", "三档"];
  const levels = ["主城 1–2 级", "主城 3–4 级", "主城 5 级起"];
  const columns = nation
    ? ([1, 2, 3] as const).map(stage => ({ nation, stage, title:names[stage-1], subtitle:levels[stage-1] }))
    : NATIONS.map(nation => ({ nation, stage:Number(tier.value) as 1 | 2 | 3, title:nation.name, subtitle:nation.english }));
  const size = (left + width * columns.length + 24) * scale;
  if (atlas.width !== size) {
    atlas.width = size;
    atlas.style.maxWidth = size / scale + "px";
    ctx.scale(scale, scale);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
  }
  const simple = far.checked;
  ctx.fillStyle = "#edf2f3";
  ctx.fillRect(0, 0, atlas.width, atlas.height);
  label("西陆经略", 82, 32);
  label((nation?.name ?? names[columns[0].stage-1]) + (simple ? " · 远景" : " · 近景"), 82, 57, true);
  buildings.forEach((building, row) => {
    const y = header + row * height;
    ctx.fillStyle = "#ccdadf";
    ctx.fillRect(24, y, atlas.width / scale - 48, 1);
    label(building.name, 82, y + height / 2);
  });
  columns.forEach(({ nation, stage, title, subtitle }, column) => {
    const x = left + column * width;
    ctx.fillStyle = nation.boardColor;
    ctx.fillRect(x + width / 2 - 19, 8, 38, 5);
    label(title, x + width / 2, 35);
    label(subtitle, x + width / 2, 59, true);
    buildings.forEach(({ id, terrain }, row) => {
      cell(ctx,x+width/2,header+(row+.5)*height,simple ? .74 : 1.34,nation.id,terrain[0],
        {building:id,color:nation.boardColor,tier:stage,mono:mono.checked});
    });
  });
  if (link.href) URL.revokeObjectURL(link.href);
  link.removeAttribute("href");
  link.download = `buildings-${tier.value}${simple ? "-far" : ""}${mono.checked ? "-mono" : ""}.png`;
  atlas.toBlob(blob => {
    if (blob && version === revision) link.href = URL.createObjectURL(blob);
  });
}

Promise.all([document.fonts.load("700 20px Han"), document.fonts.load("400 15px Han")]).then(() => {
  draw();
  document.querySelector("form")!.addEventListener("change", draw);
});
