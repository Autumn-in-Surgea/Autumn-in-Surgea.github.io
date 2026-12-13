import { describe, expect, it } from "vitest";
import { applyAction, updateVisibility } from "../../src/game/rules/engine";
import { planEncounter } from "../../src/scene/combatMotion";
import { activeLeg, lastSighting, legEndsAt, mistDuration, sightFraction } from "../../src/scene/unitSight";
import { rememberCombatEvents } from "../../src/workers/combatEvents";
import { addUnit, battlefield } from "./helpers";

describe("unit sight transitions", () => {
  it("reveals and conceals a stationary enemy while leaving surveyed terrain open", () => {
    const before = battlefield();
    addUnit(before, 0, "warrior", 3, 5);
    const enemy = addUnit(before, 1, "rider", 5, 5);
    updateVisibility(before);
    const next = structuredClone(before);
    next.units[0].x = 4;
    updateVisibility(next);
    expect(next.players[0].explored).toEqual(before.players[0].explored);
    const [entry] = planEncounter(before, next).journeys.get(enemy.id)!;
    expect(entry).toMatchObject({ entered: true, duration: 0, path: [{ x: 5, y: 5 }] });
    expect(sightFraction(entry, 0)).toBe(0);
    expect(sightFraction(entry, mistDuration / 2)).toBeCloseTo(.5);
    expect(sightFraction(entry, mistDuration)).toBe(1);
    const [exit] = planEncounter(next, before).journeys.get(enemy.id)!;
    expect(exit.path).toEqual(entry.path);
    expect(sightFraction(exit, 0)).toBe(1);
    expect(sightFraction(exit, legEndsAt(exit))).toBe(0);
    expect(planEncounter(next, before, undefined, 0, true).journeys.size).toBe(0);
  });

  it("holds a one-square glimpse without using the hidden destination or its appearance", () => {
    const before = battlefield();
    before.players[0].visible = [65];
    const enemy = addUnit(before, 1, "rider", 4, 5);
    const next = structuredClone(before);
    Object.assign(next.units[0], { x: 6, hp: 1, type: "raft" });
    rememberCombatEvents(next, [], [{
      id: next.nextId, unitId: enemy.id, path: [65], entered: true, exited: true,
    }]);
    const [leg] = planEncounter(before, next).journeys.get(enemy.id)!;
    expect(leg.path).toEqual([{ x: 5, y: 5 }]);
    expect(leg.duration).toBe(0);
    expect(lastSighting(enemy, leg)).toMatchObject({ x: 5, y: 5, hp: enemy.hp, type: "rider" });
    expect(sightFraction(leg, 0)).toBe(0);
    expect(sightFraction(leg, leg.start + .1)).toBe(1);
    expect(sightFraction(leg, legEndsAt(leg))).toBe(0);
  });

  it("does not cross or interpolate the gap between successive witnessed sections", () => {
    const before = battlefield();
    before.players[0].visible = [63, 64, 67, 68];
    const enemy = addUnit(before, 1, "rider", 3, 5);
    const next = structuredClone(before);
    next.units[0].x = 8;
    rememberCombatEvents(next, [], [
      { id: next.nextId, unitId: enemy.id, path: [63, 64], exited: true },
      { id: next.nextId, unitId: enemy.id, path: [67, 68], entered: true },
    ]);
    const legs = planEncounter(before, next).journeys.get(enemy.id)!;
    expect(legs.map(leg => leg.path.map(p => p.x))).toEqual([[3, 4], [7, 8]]);
    const edge = legEndsAt(legs[0]);
    expect(legs[1].start - edge).toBeCloseTo(mistDuration);
    expect(activeLeg(legs, edge - .01)).toBe(legs[0]);
    expect(activeLeg(legs, edge + .01)).toBe(legs[1]);
    expect(sightFraction(legs[1], edge)).toBeCloseTo(0);
    expect(sightFraction(legs[1], legEndsAt(legs[1]))).toBe(1);
  });

  it("does not turn a death into disappearance or lose the observed attack on the last scout", () => {
    const before = battlefield();
    const observer = addUnit(before, 0, "warrior", 5, 5);
    observer.hp = 1;
    const archer = addUnit(before, 1, "archer", 6, 5);
    const standby = addUnit(before, 1, "warrior", 5, 6);
    before.currentPlayer = 1;
    updateVisibility(before);
    const result = applyAction(before, { type: "ATTACK", unitId: archer.id, targetId: observer.id });
    expect(result.ok).toBe(true);
    const { strikes, journeys } = planEncounter(before, result.state);
    const [strike] = strikes;
    expect(strike).toMatchObject({ attackerId: archer.id, targetId: observer.id, lethal: true });
    expect(journeys.has(observer.id)).toBe(false);
    for (const enemy of [archer, standby]) {
      const [fade] = journeys.get(enemy.id)!;
      expect(fade.exited).toBe(true);
      expect(fade.start).toBeGreaterThanOrEqual(strike.impact);
      expect(fade.path).toEqual([{ x: enemy.x, y: enemy.y }]);
    }
  });

  it("reveals neither a concealed piece nor its route, even if the terrain is visible", () => {
    const before = battlefield();
    const enemy = addUnit(before, 1, "cloak", 4, 5);
    enemy.hidden = true;
    const next = structuredClone(before);
    next.units[0].x = 5;
    expect(planEncounter(before, next).journeys.size).toBe(0);
    const revealed = structuredClone(next);
    revealed.units[0].hidden = false;
    const [leg] = planEncounter(next, revealed).journeys.get(enemy.id)!;
    expect(leg).toMatchObject({ entered: true, path: [{ x: 5, y: 5 }] });
  });
});
