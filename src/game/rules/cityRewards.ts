import type { City, OneTimeReward, Reward } from "../types";

// Place each newly unlocked pair first in the city drawer. Only the first
// queued level counts, even if a single action earned several upgrades.
const unlockLevel: Record<Reward, number> = {
  park: 5, giant: 5,
  population: 4, territory: 4,
  resources: 3, defense: 3,
  income: 2, explore: 2,
};
const rewards = Object.keys(unlockLevel) as Reward[];

export function oneTimeReward(reward: Reward): reward is OneTimeReward {
  return reward !== "park" && reward !== "giant";
}

export function getUpgradeRewards(city: City): Reward[] {
  const level = city.pendingRewardLevels[0];
  if (!level) return [];
  return rewards.filter(reward => unlockLevel[reward] <= level &&
    (!oneTimeReward(reward) || !city.claimedRewards.includes(reward)));
}

export function validClaimedRewards(value: unknown, lastLevel: number): value is OneTimeReward[] {
  if (!Array.isArray(value) || value.length > rewards.length || new Set(value).size !== value.length) return false;
  // Each later claim needs another level, even if the city started above level one.
  const latestFirstClaim = lastLevel - value.length + 1;
  return value.every((reward, index) => rewards.includes(reward) && oneTimeReward(reward) &&
    unlockLevel[reward] <= latestFirstClaim + index);
}
