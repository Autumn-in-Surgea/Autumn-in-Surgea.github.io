import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { applyAction, getBuildingCost, getRecoveryAmount, type GameState } from "../../src/game";
import { closeTideRound, createTides, tideEffects, tideForecast, worldTide } from "../../src/game/rules/tides";
import { GameHUD } from "../../src/ui/GameHUD";
import { SelectionControls } from "../../src/ui/SelectionControls";
import { TideDial } from "../../src/ui/TideDial";
import { TidePanel } from "../../src/ui/Tides";
import { addUnit, battlefield, newGame } from "./helpers";

vi.mock("../../src/ui/Common", async importOriginal => ({
  ...await importOriginal<typeof import("../../src/ui/Common")>(),
  Modal: ({ children }: { children: ReactNode }) => children,
}));

function hud(game: GameState, tideFilter?: boolean) {
  return renderToStaticMarkup(createElement(GameHUD, {
    game, tideFilter, selectionRequest: 0, upgradePending: false, hasDestinations: false, target: null,
    onCommand() {}, onTech() {}, onDiplomacy() {}, onSettings() {}, onStars() {}, onStory() {}, onNextUnit() {},
  }));
}

function panel(game: GameState, busy = false) {
  return renderToStaticMarkup(createElement(TidePanel, { game, busy, onCommand() {}, onClose() {} }));
}

function advance(game: GameState, ...masks: number[]) {
  for (const mask of masks) {
    game.tides!.pending = mask;
    closeTideRound(game);
    game.round++;
  }
}

function dial(tide: ReturnType<typeof worldTide>) {
  return renderToStaticMarkup(createElement(TideDial, { tide }));
}

it("keeps tides separate from the map filter and hides both on legacy and free boards", () => {
  const game = newGame({ scenario: "story", civilization: "imperia" });
  expect(hud(game)).toMatch(/单位视野.*role="switch".*潮汐滤镜.*aria-checked="true".*外交/s);
  const off = hud(game, false);
  expect(off).toContain('aria-checked="false"');
  expect(off).toContain("世界潮汐 · 本轮温床");
  delete game.tides;
  for (const board of [game, newGame(), newGame({ scenario: "free", civilization: "imperia" })]) {
    expect(hud(board)).not.toMatch(/潮汐滤镜|世界潮汐 · 本轮/);
  }
});

it("shows fair tides with compact grades, a plain cradle and fair-only event rules", () => {
  const game = newGame({ scenario: "fair", civilization: "imperia", aiCount: 4 });
  const first = panel(game);
  expect(hud(game)).toMatch(/世界潮汐 · 本轮温床.*潮汐滤镜/s);
  expect(first).toContain('<details class="tide-rules">');
  expect(first).toContain("开拓村庄");
  expect(first).toContain("占领中立村庄，全局每 4 轮最多一次");
  expect(first).not.toMatch(/温床 [ⅠⅡ]|共用时标|各自校时|联合预警|地方历法|沿岸公约|航路失序/);
  const story = panel(newGame({ scenario: "story", civilization: "imperia" }));
  expect(story).toContain("共用时标");
  expect(story).not.toContain("开拓村庄");
  advance(game, 10, 10);
  expect(hud(game)).toContain("世界潮汐 · 本轮密林 Ⅰ");
  expect(panel(game)).toContain("密林 Ⅱ");
  advance(game, 0);
  expect(hud(game)).toContain("世界潮汐 · 本轮密林 Ⅱ");
  expect(panel(game)).not.toMatch(/大潮|常潮/);
});

it("uses a fixed trend within a period without printing clock numbers or disclosing the next draw", () => {
  const game = newGame({ scenario: "story", civilization: "nosta" });
  const first = worldTide(game);
  const opening = dial(first);
  expect(opening).toContain("首轮停在温床中心");
  expect(opening).toContain("第 13 轮换向");
  expect(opening).toContain("落点 (0, 0)");
  expect(opening).not.toMatch(/上轮|data-tick=|<text[^>]*>[0-9]+<|基潮|高塔/);
  for (let round = 2; round <= 11; round++) {
    advance(game, 0);
    const markup = dial(worldTide(game));
    expect(markup).toContain(`rotate(${first.trend}deg)`);
    expect(markup).toContain("自然推力");
    expect(markup).toContain("上轮");
    expect(markup).toContain("高山");
  }
  const unknown = dial(worldTide(game, 2));
  expect(unknown).toContain("新趋势尚未公布");
  expect(unknown).not.toMatch(/tide-hand|data-step="natural"/);
  advance(game, 0);
  expect(dial(worldTide(game))).toContain("下轮换向");
  expect(dial(worldTide(game, 1))).toContain("tide-hand");
  expect(dial(worldTide(game, 1))).toContain("第 25 轮换向");
  const legacy = dial({ ...first, legacy: true, x: 1, y: -1 });
  expect(legacy).toContain("旧档落点 (1, -1)");
  expect(legacy).not.toMatch(/tide-hand|上轮|自然推力/);
});

it("labels the previous position, event, echo and current position without pending events", () => {
  const game = newGame({ scenario: "story", civilization: "nosta" });
  advance(game, 2, 8);
  const { x, y } = worldTide(game);
  advance(game, 0);
  const visible = panel(game);
  expect(visible).toContain(`上轮 (${x}, ${y})`);
  expect(visible).toContain("回落");
  expect(visible).toContain("自然推力");
  expect(visible).toContain("余波 · 奇观揭幕 →1");
  expect(visible).toContain("首都易手 ↓2");
  expect(visible).toContain("地方钟慢一轮");
  game.tides!.pending = 15;
  expect(panel(game)).toBe(visible);
});

it("shows the net push and fractional echoes of public research and combat events", () => {
  const game = newGame({ scenario: "story", civilization: "imperia" });
  game.tides!.researchers = 0b111;
  expect(panel(game)).toContain("增加至少 3 次");
  expect(panel(game)).toContain("减少至少 2 次");
  game.tides!.clashes = 3;
  advance(game, 2, 0);
  const first = dial(worldTide(game));
  expect(first).toContain("奇观揭幕、多国研讨 →0.5");
  expect(first).toContain("战火蔓延 ↓2");
  advance(game, 0);
  const next = dial(worldTide(game));
  expect(next).toContain("余波 · 奇观揭幕、多国研讨 →0.25");
  expect(next).toContain("余波 · 战火蔓延 ↓1");
  expect(next).toContain("战事降温（逆流） ↑4");
  advance(game, 0);
  expect(dial(worldTide(game))).toContain("余波 · 战事降温 ↑1");
});

it("describes the cradle without empty modifiers and reports radial clipping", () => {
  const game = newGame({ scenario: "story", civilization: "rina" });
  const cradle = panel(game);
  expect(cradle).toContain("温床期间，行动按常规数值结算。");
  expect(cradle).not.toContain('class="tide-adjustments"');
  expect(cradle).toContain("振幅 0");
  expect(cradle).toContain("选择第 3 轮潮相");
  advance(game, 10, 10, 0);
  const strong = panel(game);
  expect(strong).toContain("首都易手（同向衰减） ↓1");
  expect(strong).not.toContain("奇观揭幕（同向衰减）");
  expect(strong).toContain("盘缘限幅");
  expect(strong).toContain("振幅 5");
  expect(strong).toContain('class="tide-adjustments"');
  const { benefit, penalty, positive, negative } = tideEffects(game);
  expect(strong).toContain(benefit);
  expect(strong).toContain(penalty);
  expect(strong).toContain(`剩 ${positive} 次`);
  expect(strong).toContain(`剩 ${negative} 次`);
});

it("uses the same action gates for insulation and paid forecasts as the rules", () => {
  const core = newGame({ scenario: "story", civilization: "determia" });
  expect(panel(core)).toContain("温床期间无需隔潮");
  advance(core, 5, 0);
  expect(panel(core)).toContain("本轮隔潮");
  expect(panel(core, true)).toContain("等待己方回合");
  const isolated = applyAction(core, {type:"TIDE_INSULATE"}).state;
  expect(panel(isolated)).toContain("已隔潮");
  expect(panel(isolated)).not.toContain('class="tide-order"');
  const port = newGame({ scenario: "story", civilization: "rina" });
  port.players[0].resources = tideForecast.stake - 1;
  expect(panel(port)).not.toContain("选择第 3 轮潮相");
  port.players[0].resources = 50;
  expect(panel(port)).toContain("选择第 3 轮潮相");
  expect(panel(port)).toContain(`花费 ${tideForecast.stake} 星，命中返还 ${tideForecast.reward} 星`);
  expect(panel(port)).toContain(`−${tideForecast.stake} 星`);
  const submitted = applyAction(port, {type:"TIDE_FORECAST", phase:"mountain"}).state;
  expect(submitted.players[0].resources).toBe(50 - tideForecast.stake);
  expect(panel(submitted)).toContain("已预报第 3 轮为高山");
  expect(panel(submitted)).not.toContain("提交预报");
  advance(submitted, 0);
  expect(panel(submitted)).toContain("已预报第 3 轮为高山");
  expect(panel(submitted)).not.toContain("提交预报");
  advance(submitted, 0);
  expect(panel(submitted)).toContain("选择第 5 轮潮相");
  port.options.mode = "score";
  port.options.maxRounds = 2;
  expect(panel(port)).toContain("已超出对局期限");
});

it("renders the effective building price and health restored in the order rail", () => {
  const game = battlefield();
  game.players[0].civilization = "determia";
  game.tides = createTides(game);
  game.tiles[14].terrain = "forest";
  const controls = () => renderToStaticMarkup(createElement(SelectionControls, {
    game, tileId: 14, unit: game.units[0], hasDestinations: false, onCommand() {},
    onSelectCity() {}, onLocate() {}, onHero() {},
  }));
  const price = getBuildingCost(game, 0, "lumberHut");
  advance(game, 5, 0);
  expect(getBuildingCost(game, 0, "lumberHut")).toBeLessThan(price);
  expect(controls()).toContain(`伐木场，${getBuildingCost(game, 0, "lumberHut")} 星`);
  const unit = addUnit(game, 0, "warrior", 2, 1);
  unit.hp = 1;
  const health = getRecoveryAmount(game, unit);
  game.players[0].civilization = "ida";
  expect(getRecoveryAmount(game, unit)).toBeGreaterThan(health);
  expect(controls()).toContain(`恢复，生命 +${getRecoveryAmount(game, unit)}`);
});
