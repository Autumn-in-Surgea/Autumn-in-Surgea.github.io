import { describe, expect, it } from "vitest";
import { applyAction, canApplyAction, getSpendableStars, TECHNOLOGIES, validateAction } from "../../src/game";
import { roadLink } from "../../src/game/ai/development";
import { observe } from "../../src/game/ai/knowledge";
import { recordHostility } from "../../src/game/rules/relations";
import {
  advanceCampaign, getCampaignAiAction, getCampaignProject, getCampaignView,
} from "../../src/game/story/campaign";
import { getDossier, keepsakes, worldBulletin } from "../../src/game/story/dispatches";
import { HERO_IDS } from "../../src/game/story/heroes";
import type { NationId } from "../../src/nations/types";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { advanceCalendar, newGame } from "./helpers";

const start = (civilization: NationId) => newGame({ scenario: "story", civilization, aiCount: 4 });
const routes = ["open", "local", "late"] as const;
const nations = ["imperia", "determia", "nosta", "ida", "rina"] as const;

describe("白鹭号手记", () => {
  it.each(nations)("%s 的三次答复或错过各有对应文字，不能提前阅读，所有台词有说话人", id => {
    const story = start(id).story!;
    const decisions = story.mandates[0].decisions;
    const endings = new Set<string>();
    for (const a of routes) for (const b of routes) for (const c of routes) {
      decisions.length = 0;
      expect(getDossier(story, id, 0)).toHaveLength(1);
      for (const [index, route] of [a,b,c].entries()) {
        decisions.push({ round: [1,4,10][index], route });
        const pages = getDossier(story, id, 0);
        expect(pages).toHaveLength(index + 2);
        const page = pages.at(-1)!;
        expect(page.place).toBeTruthy();
        expect(page.scene).not.toMatch(/undefined|NaN/);
        for (const [speaker, text] of page.lines) {
          expect(HERO_IDS).toContain(speaker);
          expect(text).toBeTruthy();
        }
        if (index === 2) endings.add(page.scene);
      }
    }
    expect(endings.size).toBe(27);
  });

  it("旧档仅凭已有议案还原，结算前不刊登公报，每人有独立随身物", () => {
    const game = start("ida");
    expect(worldBulletin(game.story!, 0)).toBeUndefined();
    advanceCalendar(game, 4);
    advanceCampaign(game);
    const archive = getDossier(game.story!, "ida", 0);
    const raw = serializeGame(game);
    expect(raw).not.toContain(archive[0].scene);
    const loaded = deserializeGame(raw);
    expect(getDossier(loaded.story!, "ida", 0)).toEqual(archive);
    for (let i = 0; i < 3; i++) {
      const story = loaded.story!;
      story.reports[i] = { votes: 0, ports: 0, linked: false };
      const failed = worldBulletin(story, i);
      story.reports[i] = { votes: 4, ports: 3, linked: true };
      expect(worldBulletin(story, i)).not.toBe(failed);
      expect(failed).toBeTruthy();
    }
    expect(new Set(HERO_IDS.map(id => keepsakes[id].item)).size).toBe(HERO_IDS.length);
  });

  it("同局表决可重放，财力不足不会透支，不同种子保留两条开局路线", () => {
    const game = start("imperia");
    const treasury = getSpendableStars(game, 0);
    const before = serializeGame(game);
    const vote = getCampaignAiAction(game, treasury)!;
    expect(validateAction(game, vote)).toBeNull();
    expect(getCampaignAiAction(deserializeGame(before), treasury)).toEqual(vote);
    expect(serializeGame(game)).toBe(before);
    const choices = new Set<string>();
    for (let i = 0; i < 24; i++) {
      game.options.seed = "vote-" + i;
      const next = getCampaignAiAction(game, treasury);
      if (next?.type === "STORY_CHOICE") choices.add(next.choiceId);
      expect(getCampaignAiAction(game, 3)).toMatchObject({ choiceId: "imperia.0.local" });
    }
    expect(choices.size).toBe(2);
  });

  it("新近交战且没有和约时，即使财力充足也不会向对方拨款", () => {
    const game = start("determia");
    const partner = game.players.find(p => p.civilization === "nosta")!;
    const row = game.story!.mandates[0];
    row.decisions.push({ route: "open", round: 1 });
    row.baseline.science -= 2;
    advanceCalendar(game, 4);
    advanceCampaign(game);
    partner.peaceWith = [];
    game.players[0].peaceWith = [];
    recordHostility(game, partner.id, 0);
    expect(getCampaignAiAction(game, 100)).toMatchObject({ choiceId: "determia.1.local" });
  });

  it("驿道提案会给出可执行的接路步骤，沿线每一步都经过当前视野与预算检查", () => {
    let game = applyAction(start("imperia"), { type: "STORY_CHOICE", choiceId: "imperia.0.local" }).state;
    const first = getCampaignView(game, 0)!.progress;
    for (let i = 0; i < 9 && getCampaignView(game, 0)!.progress === first; i++) {
      const k = observe(game);
      const action = getCampaignProject(k.view, canApplyAction,
        () => roadLink(k.view, k, getSpendableStars(k.view, 0))?.tileId);
      expect(action?.type).toBe("ROAD");
      if (action?.type !== "ROAD") break;
      expect(game.players[0].visible).toContain(action.tileId);
      expect(validateAction(game, action)).toBeNull();
      game = applyAction(game, action).state;
    }
    expect(getCampaignView(game, 0)!.progress).toBeGreaterThan(first);
  });

  it("剩余科技不足时预览、接案、AI 建设和读档共用接案时确定的替代目标", () => {
    const game = start("determia");
    game.players[0].technologies = TECHNOLOGIES.map(t => t.id);
    const first = getCampaignView(game, 0)!.choices[0];
    expect(first.next).toBe("设施净增 2");
    const next = applyAction(game, {type: "STORY_CHOICE", choiceId: first.id}).state;
    const restored = deserializeGame(serializeGame(next));
    expect(getCampaignView(restored, 0)?.objective).toBe(first.next);
    const work = getCampaignProject(restored, canApplyAction)!;
    expect(work.type).toBe("BUILD");
    expect(validateAction(restored, work)).toBeNull();

    const other = start("determia");
    const pending = applyAction(other, {type: "STORY_CHOICE", choiceId: first.id}).state;
    pending.players[0].technologies = TECHNOLOGIES.map(t => t.id);
    expect(getCampaignView(pending, 0)).toMatchObject({ objective: "科技净增 2", progress: 2 });
  });
});
