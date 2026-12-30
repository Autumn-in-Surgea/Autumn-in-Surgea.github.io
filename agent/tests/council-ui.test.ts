import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { TECHNOLOGIES, UNITS, getActiveUpkeep } from "../../src/game";
import { StarBudgetPanel, DiplomacyPanel } from "../../src/ui/Panels";
import { StoryAtlas } from "../../src/ui/StoryAtlas";
import { TechSeal } from "../../src/ui/TechSeal";
import { addUnit, battlefield, newGame } from "./helpers";

vi.mock("../../src/ui/Common", async importOriginal => ({
  ...await importOriginal<typeof import("../../src/ui/Common")>(),
  Modal: ({ children }: { children: ReactNode }) => children,
}));

it("gives every technology its own chart symbol", () => {
  const symbols = TECHNOLOGIES.map(({ id }) => render(createElement(TechSeal, { id })));
  for (const symbol of symbols) expect(symbol).toContain("<path");
  expect(new Set(symbols).size).toBe(TECHNOLOGIES.length);
});

it("lists only units currently charged for upkeep in the expandable ledger", () => {
  const game = battlefield();
  game.options.quickMode = false;
  addUnit(game, 0, "bomber", 2, 2);
  addUnit(game, 0, "bomber", 2, 3);
  addUnit(game, 0, "bomber", 2, 4).deployedRound = game.round;
  addUnit(game, 0, "bomber", 2, 5).upkeep = "suspended";
  addUnit(game, 1, "bomber", 2, 6);
  const budget = () => render(createElement(StarBudgetPanel, {
    game, busy: false, onClose() {}, onCommand() {},
  })).replace(/<[^>]*>/g, "");
  expect(budget()).toContain(`${UNITS.bomber.name} × 2−${getActiveUpkeep(game, 0)}`);
  game.options.quickMode = true;
  expect(budget()).not.toContain("部队明细");
});

it("starts with the pending letter and excludes unseen countries from the register", () => {
  const game = newGame({ aiCount: 3 });
  game.players[0].metPlayers = [1, 2];
  game.players[0].peaceOffers = [2];
  game.players[3].name = "未接触邻国";
  const page = render(createElement(DiplomacyPanel, {game, onClose() {}, onCommand() {}}));
  expect(page).toContain("接受和平");
  expect(page.match(/class="resolution"/g)).toHaveLength(4);
  expect(page).not.toContain("<details");
  expect(page).not.toContain('role="switch"');
  game.players[0].peaceOffers = [];
  game.players[0].peaceWith = [1];
  game.players[1].peaceWith = [0];
  const allied = render(createElement(DiplomacyPanel, {game, onClose() {}, onCommand() {}}));
  expect(allied.match(/class="resolution"/g)).toHaveLength(4);
  expect(allied).not.toContain('role="switch"');
  expect(allied).toContain("<h4>外交决议</h4>");
  expect(allied.match(/class="diplomacy-actions"/g)).toHaveLength(4);
  expect(allied).toMatch(/和平协议.*大使馆.*共享视野.*收回通行权/s);
  expect(page).not.toContain("未接触邻国");
  expect(page.match(/class="diplomacy-row"/g)).toHaveLength(1);
});

it("only the in-game story chart has city targets and they occupy a single tab stop", () => {
  const game = newGame({ scenario: "story", civilization: "imperia" });
  const opening = render(createElement(StoryAtlas, { game }));
  expect(opening).not.toContain("<button");
  const live = render(createElement(StoryAtlas, { game, onLocate() {} }));
  expect(live.match(/class="atlas-pin"/g)).toHaveLength(game.cities.length);
  expect(live.match(/tabindex="0"/gi)).toHaveLength(1);
});
