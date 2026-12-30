import { describe, expect, it } from "vitest";
import { applyAction, assessRelations, canApplyAction, type Action, type GameState } from "../../src/game";
import { visionSharingOrders } from "../../src/game/ai/diplomacy";
import { observe } from "../../src/game/ai/knowledge";
import { grantsPassage, initializeContacts, sharesVisionWith } from "../../src/game/rules/relations";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { battlefield } from "./helpers";

// Keep the two capitals apart and avoid the last-rival penalty in conquest.
function neutral() {
  const game = battlefield();
  game.options.mode = "score";
  initializeContacts(game);
  return game;
}

function act(game: GameState, action: Action) {
  const result = applyAction(game, action);
  expect(result.ok, result.error).toBe(true);
  return result.state;
}
const end = (game: GameState) => act(game, { type: "END_TURN" });
function advance(game: GameState, rounds = 1) {
  for (let i = 0; i < rounds; i++) game = end(end(game));
  return game;
}
const peace = (game: GameState) => act(game, { type: "PEACE", targetPlayer: 1 - game.currentPlayer });
const partners = () => end(peace(end(peace(neutral()))));
const report = (game: GameState, observer = 1) => assessRelations(game, observer).get(1 - observer)!;
const passage = (game: GameState, enabled: boolean) =>
  act(game, { type: "SET_PASSAGE", targetPlayer: 1 - game.currentPlayer, enabled });
const sight = (game: GameState, enabled: boolean) =>
  act(game, { type: "SET_VISION_SHARING", targetPlayer: 1 - game.currentPlayer, enabled });

describe("diplomatic decisions and the partner's opinion", () => {
  it("separates an overture, a signed treaty and one or two embassies from neutral contact", () => {
    const start = neutral();
    expect(report(start)).toMatchObject({ value: 50, target: 50, change: 0 });
    const offer = peace(start);
    expect(report(offer)).toMatchObject({ value: 50, target: 57 });
    expect(report(offer, 0)).toEqual(report(start, 0));
    expect(canApplyAction(offer, { type: "PEACE", targetPlayer: 1 })).toBe(false);
    const treaty = peace(end(offer));
    expect(report(treaty)).toMatchObject({ value: 50, target: 77, change: 4 });
    expect(report(treaty, 0)).toEqual(report(treaty));
    expect(report(end(treaty)).value).toBe(54);

    const embassy = act(start, { type: "EMBASSY", targetPlayer: 1 });
    expect(report(embassy)).toMatchObject({ value: 50, target: 66 });
    expect(report(embassy, 0)).toEqual(report(embassy));
    expect(canApplyAction(embassy, { type: "EMBASSY", targetPlayer: 1 })).toBe(false);
    const reciprocal = act(end(embassy), { type: "EMBASSY", targetPlayer: 0 });
    expect(report(reciprocal)).toMatchObject({ value: 50, target: 73 });
    expect(report(end(reciprocal)).value).toBe(54);
  });

  it("evaluates access received, independently in each direction, once per round", () => {
    const base = partners();
    const closed = passage(base, false);
    expect(report(closed)).toMatchObject({ value: 54, target: 48, change: -2 });
    expect(report(closed).factors[0]).toEqual({ label: "收回通行权", weight: -21 });
    expect(report(closed, 0)).toEqual(report(base, 0));
    const next = advance(closed);
    expect(report(next).value).toBe(52);
    expect(report(next, 0).value).toBe(58);
    const reopened = passage(next, true);
    expect(report(reopened)).toMatchObject({ value: 52, target: 77, change: 4 });
    expect(report(reopened, 0)).toEqual(report(next, 0));
  });

  it("uses settled trust in the AI's decision to reciprocate sight", () => {
    const shared = sight(partners(), true);
    expect(report(shared)).toMatchObject({ value: 54, target: 92 });
    expect(report(shared, 0)).toMatchObject({ value: 54, target: 77 });
    expect(visionSharingOrders(observe(end(shared)))).toEqual([]);
    const after = end(advance(shared, 2));
    const privateSight = end(advance(partners(), 2));
    expect(report(after).value).toBe(62);
    expect(visionSharingOrders(observe(after))).toEqual([
      { type: "SET_VISION_SHARING", targetPlayer: 0, enabled: true },
    ]);
    expect(visionSharingOrders(observe(privateSight))).toEqual([]);
    const trusted = advance(shared, 6);
    const withdrawn = sight(trusted, false);
    expect(report(withdrawn).change).toBeLessThan(0);
    expect(report(withdrawn, 0)).toEqual(report(trusted, 0));
  });

  it("never stacks bonuses or penalties when a decision is changed repeatedly", () => {
    const once = sight(partners(), true);
    const closed = sight(passage(once, false), false);
    expect(canApplyAction(closed, { type: "SET_PASSAGE", targetPlayer: 1, enabled: false })).toBe(false);
    expect(canApplyAction(closed, { type: "SET_VISION_SHARING", targetPlayer: 1, enabled: false })).toBe(false);
    let repeated = once;
    for (let i = 0; i < 5; i++) {
      repeated = sight(passage(repeated, false), false);
      expect(report(repeated)).toEqual(report(closed));
      repeated = sight(passage(repeated, true), true);
      expect(report(repeated)).toEqual(report(once));
    }
    expect(repeated.players[0].relations?.[1].visionWithdrawnOn).toBeUndefined();
    expect(report(advance(repeated))).toEqual(report(advance(once)));
    expect(report(advance(repeated), 0)).toEqual(report(advance(once), 0));
  });

  it("persists the withdrawal date, softens the grievance and clears it on re-sharing", () => {
    // Withdraw immediately after signing, before peaceful coexistence enters the top three.
    const treaty = peace(end(peace(neutral())));
    const shared = sight(treaty, true);
    const withdrawn = sight(shared, false);
    expect(report(withdrawn, 0)).toMatchObject({ value: 50, target: 61 });
    const restored = deserializeGame(serializeGame(withdrawn));
    expect(restored.players[1].relations?.[0].visionWithdrawnOn).toBe(withdrawn.round);
    expect(report(restored, 0)).toEqual(report(withdrawn, 0));
    const weight = (game: GameState) => report(game, 0).factors.find(f => f.label === "中断共享")?.weight;
    expect(weight(restored)).toBe(-16);
    expect(weight(advance(restored))).toBe(-12);
    expect(weight(advance(restored, 2))).toBe(-8);
    const settled = advance(restored, 4);
    expect(weight(settled)).toBeUndefined();
    expect(report(settled, 0).target).toBe(report(advance(treaty, 4), 0).target);
    const renewed = sight(restored, true);
    expect(renewed.players[1].relations?.[0].visionWithdrawnOn).toBeUndefined();
    expect(report(renewed, 0)).toEqual(report(shared, 0));
    restored.players[1].relations![0].visionWithdrawnOn = restored.round + 1;
    expect(() => deserializeGame(serializeGame(restored))).toThrow(/外交日期/);
  });

  it("clears both partners' permission history after a break and re-sign, keeping the breach itself", () => {
    const withdraw = (game: GameState) => passage(sight(sight(game, true), false), false);
    const both = withdraw(end(withdraw(partners())));
    const broken = act(both, { type: "BREAK_PEACE", targetPlayer: 0 });
    const resigned = peace(end(peace(deserializeGame(serializeGame(broken)))));
    for (const id of [0, 1]) {
      const other = 1 - id;
      expect(grantsPassage(resigned, id, other)).toBe(true);
      expect(sharesVisionWith(resigned, id, other)).toBe(false);
      for (const state of [broken, resigned]) {
        const memory = state.players[id].relations![other];
        expect(memory.visionWithdrawnOn).toBeUndefined();
        expect(memory.passageChangedOn).toBeUndefined();
        expect(memory.passageClosed).toBeUndefined();
      }
    }
    expect(report(resigned, 0).factors.map(f => f.label)).toContain("背弃和约");
    expect(report(resigned, 1).factors.map(f => f.label)).not.toContain("背弃和约");
  });
});
