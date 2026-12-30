import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { applyAction, getIncome, tileAt, type GameState } from "../../src/game";
import { GameHUD } from "../../src/ui/GameHUD";
import { StarBudgetPanel } from "../../src/ui/Panels";
import { SelectionControls } from "../../src/ui/SelectionControls";
import { addUnit, battlefield, newGame } from "./helpers";

// The star dialog normally portals its contents into the browser root.
vi.mock("../../src/ui/Common", async importOriginal => ({
  ...await importOriginal<typeof import("../../src/ui/Common")>(),
  Modal: ({ children }: { children: ReactNode }) => children,
}));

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

it("在建造、选中和星星明细里显示伐木场的分期收入与清林时间", () => {
  const game = battlefield();
  game.options.quickMode = false;
  const normalIncome = getIncome(game, 0);
  const tile = game.tiles[14];
  tile.terrain = "forest";
  const controls = () => renderToStaticMarkup(createElement(SelectionControls, {
    game, tileId: tile.id, hasDestinations: false,
    onCommand() {}, onSelectCity() {}, onLocate() {}, onHero() {},
  }));
  expect(controls()).toContain("伐木场，3 星，2/3/3 星");
  expect(controls()).not.toContain("砍伐");
  expect(controls()).toContain("烧毁");
  tile.building = "lumberHut";
  for (const [turns, income] of [2,3,3].entries()) {
    tile.loggingTurns = turns;
    const html = controls();
    expect(html).toContain(`下回合 +${income} 星 · ${3 - turns} 回合后清林`);
    expect(html).toContain(turns ? "同时清林" : "保留森林");
    const budget = renderToStaticMarkup(createElement(StarBudgetPanel, {
      game, busy: false, onClose() {}, onCommand() {},
    })).replace(/<[^>]*>/g, "");
    expect(budget).toContain(`伐木场 · 下回合+${income}`);
    expect(budget).toContain(`交付后常态净收入+${normalIncome} 星/回合`);
  }
  game.options.mode = "score";
  game.round = game.options.maxRounds - 1;
  tile.loggingTurns = 0;
  expect(controls()).toContain("终局前无法清林");
  game.round++;
  expect(controls()).not.toMatch(/待收|下回合 \+2/);
  tile.building = null;
  expect(controls()).toContain("伐木场，3 星，本局无收益");
  tile.building = "lumberHut";
  game.players[0].explored = [];
  expect(controls()).not.toMatch(/伐木场|回合后清林|待收/);
});

it("按当前船型和原乘员列出维护费用，船费仍按船型计", () => {
  const game = battlefield();
  game.options.quickMode = false;
  for (const [x, type] of (["warrior", "defender", "warrior"] as const).entries()) {
    const ship = addUnit(game, 0, "scout", x, 0);
    game.tiles[x].terrain = "shallow";
    ship.carried = { type, kills: 0, veteran: false, maxHp: type === "defender" ? 15 : 10 };
  }
  const budget = renderToStaticMarkup(createElement(StarBudgetPanel, {
    game, busy: false, onClose() {}, onCommand() {},
  })).replace(/<[^>]*>/g, "");
  expect(budget).toContain("侦察船（国民步兵） × 2−4");
  expect(budget).toContain("侦察船（工兵） × 1−2");
});
