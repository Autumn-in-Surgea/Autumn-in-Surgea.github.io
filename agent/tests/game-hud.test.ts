import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { applyAction, tileAt, type GameState } from "../../src/game";
import { GameHUD } from "../../src/ui/GameHUD";
import { SelectionControls } from "../../src/ui/SelectionControls";
import { addUnit, battlefield, newGame } from "./helpers";

it("distinguishes the current gunboat refit from its cheaper replacement options", () => {
  const game = battlefield();
  game.options.quickMode = false;
  const raft = addUnit(game, 0, "raft", 2, 1);
  const tile = tileAt(game, raft);
  tile.terrain = "shallow";
  const render = (state: GameState) => renderToStaticMarkup(createElement(SelectionControls, {
    game: state, tileId: tile.id, unit: state.units[0], hasDestinations: false,
    onCommand() {}, onSelectCity() {}, onLocate() {}, onHero() {},
  }));
  const before = render(game);
  expect(before).toContain("侦察船，5 星，即时出场，交付后维护费每回合 2 星");
  expect(before).toContain("鱼雷艇，5 星，需 1 回合，交付后维护费每回合 2 星");
  expect(before).toContain("炮舰，15 星，需 3 回合，交付后维护费每回合 3 星");
  const ordered = applyAction(game, { type: "UPGRADE_NAVAL", unitId: raft.id, unitType: "bomber" });
  const refit = render(ordered.state);
  expect(refit).toContain("侦察船，返还 10 星，即时出场，交付后维护费每回合 2 星");
  const after = refit.replace(/<[^>]*>/g, "");
  expect(after).toContain("改装炮舰 · 剩余 3 回合交付后维护 3 星/回合");
  expect(after.match(/维护 2 星\/回合/g)).toHaveLength(2);
});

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
  expect(commands.match(/aria-pressed=/g)).toHaveLength(1);
  expect(commands).not.toMatch(/国家边界|国界/);
  expect(commands).toMatch(/单位视野.*外交.*科技.*撤回.*结束回合/s);
});

it("keeps a saved vision setting while dropping the obsolete hidden borders preference", async () => {
  const key = "four-shades-of-autumn.settings.v1";
  const storage = new Map([[key, JSON.stringify({ showBorders: false, showVision: true })]]);
  vi.stubGlobal("localStorage", {
    getItem: (name: string) => storage.get(name) ?? null,
    setItem: (name: string, value: string) => storage.set(name, value),
  });
  try {
    vi.resetModules();
    const { useGameStore } = await import("../../src/store/gameStore");
    const { settings, updateSettings } = useGameStore.getState();
    expect(settings.showVision).toBe(true);
    expect(settings).not.toHaveProperty("showBorders");
    updateSettings({ showVision: false });
    const saved = JSON.parse(storage.get(key)!);
    expect(saved.showVision).toBe(false);
    expect(saved).not.toHaveProperty("showBorders");
  } finally {
    vi.unstubAllGlobals();
  }
});
