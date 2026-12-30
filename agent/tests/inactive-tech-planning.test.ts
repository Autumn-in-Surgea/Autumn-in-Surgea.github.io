import { describe, expect, it } from "vitest";
import { ACTIVE_TECHNOLOGIES, applyAction, canApplyAction } from "../../src/game";
import { chooseEconomic } from "../../src/game/ai/economy";
import { buildThreatMap, observe } from "../../src/game/ai/knowledge";
import { AI_PROFILES } from "../../src/game/ai/profiles";
import { getCampaignView, isValidCampaign } from "../../src/game/story/campaign";
import { getHeroIncome } from "../../src/game/story/heroes";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { addUnit, battlefield, newGame } from "./helpers";

const active = ACTIVE_TECHNOLOGIES.map(t => t.id);

describe("暂不生效的科技", () => {
  it.each(["easy", "normal", "hard"] as const)("%s 计分局收官只为生效科技花星", difficulty => {
    const game = battlefield();
    Object.assign(game.options, { difficulty, mode: "score" });
    game.round = game.options.maxRounds;
    const player = game.players[0];
    player.metPlayers = [];
    player.visible = [];
    player.technologies = active.filter(id => id !== "mathematics");
    addUnit(game, 0, "warrior", 1, 1);
    addUnit(game, 0, "warrior", 2, 1);
    const choose = () => {
      const k = observe(game), profile = AI_PROFILES[difficulty];
      return chooseEconomic(game, k, buildThreatMap(game, k, profile.coordinated), profile);
    };
    expect(choose()).toEqual({ type: "RESEARCH", techId: "mathematics" });
    player.technologies.push("mathematics");
    expect(canApplyAction(game, { type: "RESEARCH", techId: "hygiene" })).toBe(true);
    expect(choose()).toBeUndefined();
  });

  it("米拉只按有效科技计算收入", () => {
    const game = newGame({ scenario: "story", civilization: "ida", aiCount: 4 });
    game.players[0].resources = 100;
    const first = applyAction(game, { type: "RESEARCH", techId: "hygiene" });
    expect(first.ok).toBe(true);
    expect(getHeroIncome(first.state, 0)).toBe(getHeroIncome(game, 0));
    const next = applyAction(first.state, { type: "RESEARCH", techId: "climbing" });
    expect(next.ok).toBe(true);
    expect(getHeroIncome(next.state, 0)).toBe(getHeroIncome(game, 0) + 1);
  });

  it("故事任务按有效科技的剩余数量、接案基线和后续研究计算进度", () => {
    const game = newGame({ scenario: "story", civilization: "determia", aiCount: 4 });
    const player = game.players[0];
    player.resources = 100;
    player.technologies = active.filter(id => id !== "smithery");
    expect(getCampaignView(game, 0)!.choices[0].next).toBe("设施净增 2");
    player.technologies = active.filter(id => id !== "smithery" && id !== "mathematics");
    player.technologies.push("hygiene");
    const choice = getCampaignView(game, 0)!.choices[0];
    expect(choice.next).toBe("科技净增 2");
    const start = applyAction(game, { type: "STORY_CHOICE", choiceId: choice.id });
    expect(start.ok).toBe(true);
    expect(start.state.story!.mandates[0].baseline.science).toBe(active.length - 2);
    const purchase = applyAction(start.state, { type: "RESEARCH", techId: "bookkeeping" });
    expect(purchase.ok).toBe(true);
    const saved = deserializeGame(serializeGame(purchase.state));
    expect(getCampaignView(saved, 0)!.task).toMatchObject({ measure: "science", gain: 0 });
    const next = applyAction(saved, { type: "RESEARCH", techId: "smithery" });
    expect(next.ok).toBe(true);
    expect(getCampaignView(next.state, 0)!.task?.gain).toBe(1);
    saved.story!.mandates[0].baseline.science++;
    expect(isValidCampaign(saved)).toBe(false);
  });
});
