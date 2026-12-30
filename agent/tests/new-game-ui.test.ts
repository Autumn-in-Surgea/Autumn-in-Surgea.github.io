import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import NewGame from "../../src/ui/NewGame";
import { OpeningNation } from "../../src/ui/OpeningControls";
import { DEFAULT_OPTIONS } from "../../src/game";
import { NATIONS } from "../../src/nations/registry";

vi.mock("../../src/ui/Common", async importOriginal => ({
  ...await importOriginal<typeof import("../../src/ui/Common")>(),
  Modal: ({ children }: { children: ReactNode }) => children,
}));

it("opens fair games with four opponents and the largest of the three map sizes selected", () => {
  const markup = renderToStaticMarkup(createElement(NewGame, { onClose() {} }));
  expect(markup).toContain('data-scenario="fair"');
  expect(markup.match(/\d+ × \d+/g)).toEqual(["12 × 12", "16 × 16", "24 × 24"]);
  expect(markup).toContain('aria-pressed="true">24 × 24</button>');
  expect(markup).toContain('<option value="4" selected="">4 国</option>');
});

it("公平选国显示各国潮汐能力、相同起点与扣除军费后的可用星数", () => {
  const traits = { imperia: "颁历", determia: "隔潮", nosta: "留时", ida: "放大", rina: "听潮" };
  for (const nation of NATIONS) for (const quickMode of [false, true]) {
    const options = { ...DEFAULT_OPTIONS, civilization: nation.id, quickMode };
    const card = renderToStaticMarkup(createElement(OpeningNation, { nation, options })).replace(/<[^>]*>/g, "");
    expect(card).toContain(traits[nation.id]);
    expect(card).not.toContain(nation.notices.firstContact.message);
    expect(card).toContain(`科技无单位国民步兵首都${nation.capital} · 1 级`);
    expect(card).toContain(quickMode ? "国库可用 5 星" : "国库6 星可用 5");
  }
});

it("自由模式保留原有国别开局和介绍", () => {
  for (const nation of NATIONS) {
    const options = { ...DEFAULT_OPTIONS, scenario: "free" as const, civilization: nation.id };
    const card = renderToStaticMarkup(createElement(OpeningNation, { nation, options }));
    expect(card).toContain(nation.notices.firstContact.message);
    if (nation.id === "rina") expect(card).toContain("<dd>捕鱼</dd>");
    if (nation.id === "determia") expect(card).toContain("<dd>工兵</dd>");
  }
});
