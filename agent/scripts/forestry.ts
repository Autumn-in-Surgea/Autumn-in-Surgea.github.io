import { BUILDINGS, LOGGING_YIELDS } from "../../src/game/data/config";
import { NATIONS } from "../../src/nations/registry";
import type { BuildingVisualTier } from "../../src/scene/buildingVisualTier";
import { cell } from "./atlas-cell";

const nations = document.querySelector<HTMLSelectElement>("#nation")!;
const tiers = document.querySelector<HTMLSelectElement>("#tier")!;
const small = document.querySelector<HTMLInputElement>("#small")!;
const grid = document.querySelector("section")!;
for (const n of NATIONS) nations.add(new Option(n.name,n.id));

const cost = BUILDINGS.lumberHut.cost;
const total = LOGGING_YIELDS.reduce<number>((sum, n) => sum + n, 0);
document.querySelector("#total")!.textContent = `共收入 ${total} 星，扣除建造费后净赚 ${total - cost} 星。`;

function display() {
  const nation = NATIONS[nations.selectedIndex];
  const tier = Number(tiers.value) as BuildingVisualTier;
  grid.replaceChildren();
  let left = total;
  for (const [turns, amount] of [-cost, ...LOGGING_YIELDS].entries()) {
    if (turns) left -= amount;
    const finished = turns === LOGGING_YIELDS.length;
    const plot = document.createElement("figure");
    const title = document.createElement("h2");
    title.textContent = turns ? `第 ${turns} 回合` : "建造";
    const canvas = document.createElement("canvas");
    canvas.width = 680;
    canvas.height = 456;
    cell(canvas.getContext("2d")!, 340, 241, small.checked ? 2 : 4.18,
      nation.id, finished ? "plain" : "forest", finished ? {} :
        { building: "lumberHut", color: nation.boardColor, tier, loggingTurns: turns });
    const caption = document.createElement("figcaption");
    const income = document.createElement("strong");
    income.textContent = (amount < 0 ? "−" : "+") + Math.abs(amount) + " 星";
    caption.append(income, finished ? "恢复平原" : `待收 ${left} 星`);
    plot.append(title, canvas, caption);
    grid.append(plot);
  }
}
document.querySelector("nav")!.addEventListener("change",display);
display();
