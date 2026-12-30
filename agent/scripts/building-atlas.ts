import { BUILDINGS } from "../../src/game/data/config";
import { isIndustry } from "../../src/game/rules/cityEconomy";
import { NATIONS } from "../../src/nations/registry";
import { cell } from "./atlas-cell";

const atlas = document.querySelector("canvas")!;
const tier = document.querySelector("select")!;
const board = document.querySelector<HTMLButtonElement>("#board")!;
const far = document.querySelector<HTMLInputElement>("#far")!;
const mono = document.querySelector<HTMLInputElement>("#mono")!;
const link = document.querySelector("a")!;
const buildings = Object.values(BUILDINGS);
const compare = document.createElement("optgroup");
compare.label = "三档并排";
for (const nation of NATIONS)
  compare.append(new Option(nation.name + " · 三档并排",nation.id));
tier.append(compare);
const params = new URLSearchParams(location.search);
const initial = params.get("compare");
let compact = params.get("board") === "1";
if (NATIONS.some(n => n.id === initial)) tier.value = initial!;
else if (compact) tier.value = "imperia";
const left = 146, header = 78, width = 206, height = 198, scale = 2;
const ctx = atlas.getContext("2d")!;
const stages = [1, 2, 3] as const;
const names = ["一档", "二档", "三档"];
const levels = ["主城 1–2 级", "主城 3–4 级", "主城 5 级起"];
const supply = ["设施 0–2 级", "设施 3–5 级", "设施 6–8 级"];

function page(w: number, h: number) {
  atlas.width = w * scale;
  atlas.height = h * scale;
  atlas.style.maxWidth = w + "px";
  atlas.style.minWidth = compact ? w + "px" : "";
  ctx.scale(scale, scale);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#edf2f3";
  ctx.fillRect(0, 0, w, h);
}

function label(value: string, x: number, y: number, small = false) {
  ctx.fillStyle = small ? "#496377" : "#193855";
  ctx.font = small ? "400 15px Han" : "700 20px Han";
  ctx.fillText(value, x, y);
}

type Nation = typeof NATIONS[number];
function boardSheet(nation: Nation) {
  const production = new Set(["farm", "lumberHut", "mine", "granary", "factory", "town"]);
  const groups = [
    { name: "生产", rows: buildings.filter(b => production.has(b.id)) },
    { name: "公共", rows: buildings.filter(b => !production.has(b.id) && !b.monument) },
    { name: "奇观", rows: buildings.filter(b => b.monument) },
  ];
  const pitch = 400, top = 56, rowHeight = 86;
  page(pitch * groups.length, top + rowHeight * Math.max(...groups.map(g => g.rows.length)) + 8);
  groups.forEach(({ name, rows }, group) => {
    const x = group * pitch;
    label(name, x + 40, 18);
    label(nation.name, x + 40, 40, true);
    const centre = (stage: number) => x + 130 + (stage - 1) * 104;
    for (const stage of stages) {
      label(names[stage - 1], centre(stage), 18);
      label(levels[stage - 1], centre(stage), 40, true);
    }
    rows.forEach(({ id, name, terrain }, row) => {
      const y = top + row * rowHeight + (isIndustry(id) ? 40 : 0);
      if (isIndustry(id) && row > 0 && !isIndustry(rows[row - 1].id)) {
        label("邻接", x + 40, y - 19, true);
        for (const stage of stages) label(supply[stage - 1], centre(stage), y - 19, true);
      }
      ctx.fillStyle = "#ccdadf";
      ctx.fillRect(x + 8, y, pitch - 16, 1);
      label(name, x + 40, y + rowHeight / 2, true);
      for (const stage of stages) {
        // Projecting a 100-unit square produces a diamond 100√2 units wide.
        // Scale the page here so cell() keeps the near-detail town model.
        ctx.save();
        ctx.translate(centre(stage), y + rowHeight / 2 + 3);
        ctx.scale(Math.SQRT1_2, Math.SQRT1_2);
        cell(ctx, 0, 0, far.checked ? .74 : 1, nation.id, terrain[0],
          { building: id, color: nation.boardColor, tier: stage, mono: mono.checked });
        ctx.restore();
      }
    });
  });
}

function printSheet(nation?: Nation) {
  const columns = nation
    ? stages.map(stage => ({ nation, stage, title:names[stage-1], subtitle:levels[stage-1] }))
    : NATIONS.map(nation => ({ nation, stage:Number(tier.value) as 1 | 2 | 3, title:nation.name, subtitle:nation.english }));
  page(left + width * columns.length + 24, header + height * buildings.length + 20);
  const simple = far.checked;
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
      if (isIndustry(id)) label(supply[stage-1], x+width/2, header+(row+1)*height-16, true);
    });
  });
}

let revision = 0;
function draw() {
  const version = ++revision;
  const nation = NATIONS.find(n => n.id === tier.value);
  if (!nation) compact = false;
  board.setAttribute("aria-pressed", String(compact));
  const url = new URL(location.href);
  if (nation) url.searchParams.set("compare", nation.id);
  else url.searchParams.delete("compare");
  if (compact) url.searchParams.set("board", "1");
  else url.searchParams.delete("board");
  if (url.href !== location.href) history.replaceState(null, "", url);
  atlas.setAttribute("aria-label", `${nation?.name ?? "五国"}${buildings.length} 类设施${nation ? "三档" : ""}对照`);
  if (compact && nation) boardSheet(nation);
  else printSheet(nation);
  if (link.href) URL.revokeObjectURL(link.href);
  link.removeAttribute("href");
  link.download = `buildings-${tier.value}${compact ? "-board" : ""}${far.checked ? "-far" : ""}${mono.checked ? "-mono" : ""}.png`;
  atlas.toBlob(blob => {
    if (blob && version === revision) link.href = URL.createObjectURL(blob);
  });
}

Promise.all([document.fonts.load("700 20px Han"), document.fonts.load("400 15px Han")]).then(() => {
  draw();
  document.querySelector("form")!.addEventListener("change", draw);
  board.addEventListener("click", () => {
    compact = !compact;
    if (compact && !NATIONS.some(n => n.id === tier.value)) tier.value = "imperia";
    draw();
  });
});
