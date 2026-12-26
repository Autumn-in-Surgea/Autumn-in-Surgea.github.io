import type { GameState } from "../types";
import { getCityCapacity, isUnitVisible } from "../rules/engine";

// Both competitive levels use the same planner and observation limits.
// The hard capital stipend belongs to the normal city income settlement.
const competitive = {
  coordinated: true,
  threatWeight: 1.25,
  moveNoise: 0.24,
  armyPerCity: 2.7,
  simulationCandidates: 5,
  simulationLimit: 84,
  economicHorizon: 8,
} as const;

export const AI_PROFILES = {
  easy: {
    coordinated: false,
    threatWeight: 0.25,
    moveNoise: 4,
    armyPerCity: 1.8,
    simulationCandidates: 0,
    simulationLimit: 0,
    economicHorizon: 4,
  },
  normal: competitive,
  hard: competitive,
} as const;
export type AiProfile = (typeof AI_PROFILES)[keyof typeof AI_PROFILES];

export function getAiBudget(s: GameState, maxActions?: number): number {
  if (maxActions !== undefined && Number.isFinite(maxActions))
    return Math.min(1600, Math.max(1, Math.floor(maxActions)));
  const units = s.units.filter((u) => u.owner === s.currentPlayer).length;
  const cities = s.cities.filter((c) => c.owner === s.currentPlayer).length;
  // Mandatory city rewards and END_TURN have their own bounded settlement.
  return Math.min(1600, Math.max(48, units * 4 + cities * 7 + s.options.size));
}

export function getArmyTarget(s: GameState): number {
  const p = s.players[s.currentPlayer];
  const cities = s.cities.filter((c) => c.owner === p.id);
  const visible = new Set(p.visible);
  const enemies = s.units.filter((u) =>
    u.owner !== p.id && !p.peaceWith.includes(u.owner) &&
    isUnitVisible(s, u, p.id, visible),
  );
  const capacity = cities.reduce((n, c) => n + getCityCapacity(c), 0);
  const profile = AI_PROFILES[s.options.difficulty];
  const exploration = Math.min(cities.length, Math.ceil((s.tiles.length - p.explored.length) / 100));
  const lateScore = s.options.mode === "score" && s.options.maxRounds - s.round < 5;
  // All 45 campaign cities start settled. In a timed game budget for
  // a garrison and a mobile reserve, adding visible threats separately.
  const perCity = s.story && s.options.mode === "score" ? 1.5 : profile.armyPerCity;
  return Math.min(capacity, Math.max(3, Math.ceil(
    cities.length * perCity + exploration + enemies.length * 0.65,
  ) - (lateScore ? cities.length : 0)));
}
