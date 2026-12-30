import { canApplyAction, getBuildingCost, getTechCost, getTrainingCost, tidePrice } from "../rules/engine";
import { forecastReward, inspiration, tideEffects, tideForecast, tideGrant, worldTide, type TideKind } from "../rules/tides";
import type { Action, GameState } from "../types";
import type { Knowledge, ThreatMap } from "./knowledge";
import { tideWeights } from "./trainedTides";

export function usesTides(s: GameState) {
  return !!s.tides && tideWeights.price > 0;
}

/** A short-lived windfall cannot support another unit through the next payroll. */
export function incomeDrop(s: GameState, id: number) {
  if (!usesTides(s)) return 0;
  if (s.players[id].civilization === "ida") return Math.max(0, inspiration(s) - inspiration(s, 1));
  return forecastReward(s, id) + tideGrant(s, id);
}

/** A purchase consumes one allowance. Do not price a whole prerequisite
 * chain (or all simultaneous defenders) as if each were the first order. */
export function priceSequence(s: GameState, id: number, kind: TideKind) {
  if (!s.tides) return () => s;
  const effects = tideEffects(s, id);
  const allowance = kind === effects.bonus ? effects.positive : kind === effects.malus ? effects.negative : 0;
  if (!allowance) return () => s;
  const normal = { ...s, tides: undefined };
  return (index: number) => index < allowance ? s : normal;
}

export function forecastOrder(k: Knowledge, threats: ThreatMap, available: number): Action | undefined {
  const { view: s, player } = k;
  if (!usesTides(s) || s.players[player].civilization !== "rina" || available - tideForecast.stake < tideWeights.reserve ||
    k.own.some(u => u.upkeep) || [...threats.canOccupy.keys()].some(id => !k.occupants.has(id))) return;
  // At +2 only the public trajectory and published echoes are known.
  // Never inspect unannounced impulses or the next unknown trend.
  const action = { type: "TIDE_FORECAST", phase: worldTide(s, 2).phase } as const;
  if (canApplyAction(s, action)) return action;
}

export const insulate = { type: "TIDE_INSULATE" } as const;

// A large order should gain priority, but a costly shipyard or technology
// must not crowd out every smaller project just to use a discount.
const value = (stars: number) => Math.sign(stars) * Math.sqrt(Math.abs(stars));

/** Compare current and next locked national prices. Cache by order type
 * and base price, independent of the number of plots and cities. */
export function tideBids(k: Knowledge, available: number, commands: number) {
  const { view: s, player } = k;
  if (!usesTides(s)) return;
  const mayIsolate = commands > 1 && s.players[player].civilization === "determia" && canApplyAction(s, insulate);
  const final = s.options.mode === "score" && s.round >= s.options.maxRounds;
  const base = { ...s, tides: undefined };
  const prices = new Map<string, { now: number; later: number }>();
  let hasDiscount = false;
  function price(kind: TideKind, cost: number) {
    const key = kind + ":" + cost;
    if (!prices.has(key)) prices.set(key, {
      now: tidePrice(s, player, cost, kind) - cost,
      later: tidePrice(s, player, cost, kind, 1) - cost,
    });
    return prices.get(key)!;
  }
  function quote(action: Action) {
    switch (action.type) {
      case "TRAIN": return price("train", getTrainingCost(base, player, action.unitType));
      case "RESEARCH": return price("research", getTechCost(base, player, action.techId));
      case "BURN_FOREST": return price("build", getBuildingCost(base, player, "farm"));
      case "BUILD": return price(action.building === "port" || action.building === "bridge" ? "port" : "build",
        getBuildingCost(base, player, action.building));
    }
  }
  return {
    score(action: Action, score: number, cost: number) {
      if (!cost || score <= 0) return score;
      const delta = quote(action);
      if (!delta) return score;
      if (mayIsolate && !hasDiscount && delta.now < 0 && cost <= available && canApplyAction(s, action))
        hasDiscount = true;
      const timing = final ? 0 : value(delta.later - delta.now) * tideWeights.timing;
      return score - value(delta.now) * tideWeights.price + timing;
    },
    prepare(action: Action) {
      // Keep a usable discount instead of giving up both sides for a wash.
      if (mayIsolate && !hasDiscount && (quote(action)?.now ?? 0) > 0 &&
        (action.type !== "BURN_FOREST" || commands > 2)) return insulate;
      return action;
    },
  };
}
