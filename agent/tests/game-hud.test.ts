import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { GameHUD } from "../../src/ui/GameHUD";
import { newGame } from "./helpers";

it.each(["story", "fair", "free"] as const)("keeps the map controls together below the %s board", scenario => {
  const game = newGame({ scenario, civilization: "imperia" });
  const html = renderToStaticMarkup(createElement(GameHUD, {
    game, selectionRequest: 0, upgradePending: false, hasDestinations: false, target: null,
    onCommand() {}, onTech() {}, onDiplomacy() {}, onSettings() {}, onStars() {}, onStory() {}, onNextUnit() {},
  }));
  const header = html.match(/<header\b.*?<\/header>/s)?.[0] ?? "";
  const commands = html.match(/<nav [^>]*aria-label="对局菜单".*?<\/nav>/s)?.[0] ?? "";
  expect(header).toContain("设置");
  expect(header.includes("西陆纪事")).toBe(scenario === "story");
  expect(header).not.toContain("aria-pressed=");
  expect(commands).not.toContain("设置");
  expect(commands.match(/aria-pressed=/g)).toHaveLength(2);
  expect(commands).toMatch(/国家边界.*单位视野.*外交.*科技.*撤回.*结束回合/s);
});
