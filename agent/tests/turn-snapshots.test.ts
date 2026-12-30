import { expect, it } from "vitest";
import { applyAction, getUnitSightTiles, updateVisibility } from "../../src/game";
import { addUnit, battlefield, newGame } from "./helpers";

it("相邻回合不共享可写的国家记录、外交记忆或视野数组", () => {
  const game = newGame({civilization: "imperia", aiCount: 4});
  const p = game.players[0];
  p.relations = { 1: { value: 10, metRound: 1 } };
  p.unlockedMonuments = [];
  const snapshot = structuredClone(game);
  const result = applyAction(game, {type:"END_TURN"});
  expect(result.ok).toBe(true);
  const next = result.state.players[0];
  for (const key of Object.keys(p) as (keyof typeof p)[]) {
    if (p[key] && typeof p[key] === "object") expect(next[key], key).not.toBe(p[key]);
  }
  next.relations![1].value = 90;
  next.stats.kills++;
  next.explored.pop();
  expect(game).toEqual(snapshot);
});

it("道路连接后能看到第二步，断开后保留探索记录并收窄视野", () => {
  const game = battlefield();
  const unit = addUnit(game, 0, "warrior", 1, 1);
  const [first, second] = [game.tiles[14], game.tiles[15]];
  second.road = true;
  for (const linked of [false, true, false]) {
    first.road = linked;
    updateVisibility(game);
    const { visible, explored } = game.players[0];
    expect(visible.includes(second.id)).toBe(linked);
    expect(getUnitSightTiles(game, unit).includes(second.id)).toBe(linked);
    expect(explored).toContain(second.id);
    expect(visible).toEqual([...new Set(visible)].sort((a,b) => a-b));
  }
});
