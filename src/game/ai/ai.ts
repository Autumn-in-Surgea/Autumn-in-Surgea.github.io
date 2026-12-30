import { getCampaignAiAction, getCampaignProject } from "../story/campaign";
import { UNITS, VETERAN_KILLS_REQUIRED } from "../data/config";
import { distance } from "../map/generate";
import {
  applyAction, canApplyAction, getNavalUpgradeOrderCost, getPendingUpgradeCity, getSpendableStars, getTechCost, getUnitTrainingRounds,
  getUnitUpkeep, getVisibleResource, hasMovementAllowance,
} from "../rules/engine";
import type { Action, GameState, Unit } from "../types";
import { bestAssault } from "./assault";
import { roadLink } from "./development";
import { leaveClosedBorders, passageOrders, proposePeace, reconsiderPeace, respondToPeace, visionSharingOrders } from "./diplomacy";
import { chooseCityReward, chooseEconomic, chooseReactivation, getMaintenanceBudget, recruitGarrison } from "./economy";
import { buildThreatMap, expanding, incomingDamage, observe } from "./knowledge";
import { defensiveOrders, exposedCities, reliefUnit } from "./defense";
import { captureIncome, navigationField } from "./navigation";
import { AI_PROFILES, getAiBudget, getArmyTarget } from "./profiles";
import { researchSteps } from "./research";
import { priceSequence, usesTides } from "./tidePlanning";
import { tideAdjustment } from "../rules/tides";
import { chooseAttack, chooseFocus, chooseMove } from "./tactics";
export { AI_PROFILES, getAiBudget, getArmyTarget } from "./profiles";

export interface AiDiagnostics {
  difficulty: GameState["options"]["difficulty"];
  budget: number;
  /** Discretionary commands counted against the planning budget. */
  actionCount: number;
  requiredRewardCount: number;
  unitCount: number;
  armyTarget: number;
  truncated: boolean;
  simulations: number;
  phases: { military: number; economy: number; diplomacy: number };
}
export interface AiTurnResult { state: GameState; actions: Action[]; diagnostics: AiDiagnostics }

export function chooseAiAction(s: GameState): Action {
  if (s.status !== "playing") return { type: "END_TURN" };
  if (s.story) {
    const decision = getCampaignAiAction(s, getSpendableStars(s, s.currentPlayer));
    if (decision) return decision;
  }
  const knowledge = observe(s), profile = AI_PROFILES[s.options.difficulty];
  return respondToPeace(knowledge) ?? reconsiderPeace(knowledge) ?? leaveClosedBorders(knowledge)
    ?? passageOrders(knowledge)[0] ?? visionSharingOrders(knowledge)[0] ?? proposePeace(knowledge)
    ?? chooseEconomic(s, knowledge, buildThreatMap(s, knowledge, profile.coordinated), profile)
    ?? { type: "END_TURN" };
}

/** Deterministic planning with bounded command and rollout budgets. All actual
 * and simulated mutations go through the shared applyAction rule interface. */
export function runAiTurnDetailed(input: GameState, maxActions?: number,
  onCommand?: (before: GameState, after: GameState, action: Action) => void): AiTurnResult {
  let s = input;
  const player = input.currentPlayer, profile = AI_PROFILES[input.options.difficulty];
  const diagnostics: AiDiagnostics = {
    difficulty: input.options.difficulty, budget: getAiBudget(input, maxActions),
    actionCount: 0, requiredRewardCount: 0, unitCount: input.units.filter((u) => u.owner === player).length,
    armyTarget: getArmyTarget(input), truncated: false, simulations: 0,
    phases: { military: 0, economy: 0, diplomacy: 0 },
  };
  const actions: Action[] = [];
  if (s.status !== "playing") return { state: s, actions, diagnostics };
  let k = observe(s), threats = buildThreatMap(s, k, profile.coordinated);
  const simulations = {
    used: 0, limit: Math.min(profile.simulationLimit, 14 + k.own.length * 2),
  };
  const fields = new Map<string, Map<number, number>>();
  const sameTurn = () => s.status === "playing" && s.currentPlayer === player;
  const active = () => sameTurn() && diagnostics.actionCount < diagnostics.budget;
  const perform = (action: Action, phase: keyof AiDiagnostics["phases"] = "military"): boolean => {
    if (!sameTurn() || (action.type !== "CITY_REWARD" && !active())) return false;
    const result = applyAction(s, action);
    if (!result.ok) return false;
    onCommand?.(s, result.state, action);
    s = result.state; actions.push(action); diagnostics.phases[phase]++;
    if (action.type === "CITY_REWARD") diagnostics.requiredRewardCount++;
    else diagnostics.actionCount++;
    const previous = k;
    k = observe(s);
    // Capturing a city adds a new centre to protect even if the visible
    // enemy formation hasn't changed. The lists retain the engine's order.
    if (action.type === "CAPTURE" || action.type === "BREAK_PEACE" || action.type === "PEACE" ||
      k.enemies.length !== previous.enemies.length ||
      k.enemies.some((e, i) => {
        const before = previous.enemies[i];
        return e.id !== before.id || e.x !== before.x || e.y !== before.y || e.type !== before.type;
      })) threats = buildThreatMap(s, k, profile.coordinated);
    if (action.type === "CAPTURE" || action.type === "RESEARCH" || "targetPlayer" in action ||
      (profile.coordinated && (k.cities.length !== previous.cities.length ||
        (action.type === "MOVE" && (s.tiles[action.to].cityId || s.tiles[action.to].ruin)))))
      fields.clear();
    return true;
  };
  const secureCities = () => {
    for (const city of exposedCities(k, threats)) {
      if (!active()) break;
      const to = city.y * s.options.size + city.x;
      if (k.occupants.has(to) || !threats.posts.has(to)) continue;
      const relief = reliefUnit(k, threats, city);
      const orders = relief?.canHold ? [] : recruitGarrison(k, threats, city, diagnostics.budget - diagnostics.actionCount);
      if (relief && !orders.length) perform({ type: "MOVE", unitId: relief.unit.id, to });
      for (const order of orders) if (!perform(order, "economy")) break;
    }
  };
  const settleRewards = () => {
    const queued = k.ownCities.reduce((count, city) => count + city.pendingRewardLevels.length, 0);
    // A level-four reward, border expansion, trade links or a newly visible
    // lighthouse can add levels. Allow a bounded margin for these chains.
    const limit = queued * 2 + s.tiles.length * 4;
    for (let i = 0; sameTurn(); i++) {
      const city = getPendingUpgradeCity(s);
      if (!city) return;
      if (i >= limit || !perform(chooseCityReward(s, city, k, threats, profile), "economy"))
        throw new Error("AI 未能完成城市升级。");
    }
  };
  const decide = () => {
    if (!s.story || !active()) return;
    const decision = getCampaignAiAction(s, getSpendableStars(s, player));
    if (decision) perform(decision, "diplomacy");
  };
  decide();
  let realign = reconsiderPeace(k);
  while (active() && realign?.type === "MOVE") {
    if (!perform(realign)) break;
    realign = reconsiderPeace(k);
  }
  if (realign?.type === "BREAK_PEACE") perform(realign, "diplomacy");
  while (active() && s.players[player].peaceOffers.length) {
    const response = respondToPeace(k);
    if (!response || !perform(response, "diplomacy")) break;
  }
  while (active()) {
    const withdraw = leaveClosedBorders(k);
    if (!withdraw || !perform(withdraw)) break;
  }
  if (active()) for (const order of passageOrders(k)) {
    if (!perform(order, "diplomacy")) break;
  }
  if (active()) for (const order of visionSharingOrders(k)) {
    if (!perform(order, "diplomacy")) break;
  }
  const overture = !realign && proposePeace(k);
  if (overture) perform(overture, "diplomacy");
  // Resolve free city rewards before ordering armies; a giant can join this
  // turn's unit pass and emergency walls protect the city immediately.
  settleRewards();
  secureCities();
  if (s.story && active()) {
    const project = getCampaignProject(k.view, canApplyAction,
      () => roadLink(k.view, k, getSpendableStars(s, player))?.tileId);
    if (project) perform(project, "economy");
    settleRewards();
  }
  while (active()) {
    const reactivation = chooseReactivation(s, k, profile);
    if (!reactivation || !perform(reactivation, "economy")) break;
  }
  if (profile.coordinated && active()) {
    // A new city raises the price of every technology. If the economy
    // already wants to buy one this turn, lock in the current price first.
    const claims = k.own.filter(u => u.capturedTurn !== null &&
      canApplyAction(k.view, { type: "CAPTURE", unitId: u.id }));
    if (claims.length && diagnostics.budget - diagnostics.actionCount > claims.length) {
      const buy = chooseEconomic(s, k, threats, profile);
      if (buy?.type === "RESEARCH") perform(buy, "economy");
    }
    for (const u of claims) perform({ type: "CAPTURE", unitId: u.id });
    settleRewards();
    for (const u of k.own) {
      if (u.kills >= VETERAN_KILLS_REQUIRED && !u.veteran && canApplyAction(k.view, { type: "PROMOTE", unitId: u.id }))
        perform({ type: "PROMOTE", unitId: u.id });
    }
  }
  let guards = defensiveOrders(k, threats);
  if (profile.coordinated && active() && k.enemies.length) {
    // A conversion both clears the threat and recruits a friendly unit.
    for (const u of k.own.filter(u => UNITS[u.type].skills.includes("convert"))) {
      const target = k.enemies.filter(e => !k.restrained.has(e.owner) && distance(u,e) <= 1)
        .sort((a,b) => UNITS[b.type].cost + b.hp - UNITS[a.type].cost - a.hp)[0];
      if (target && canApplyAction(k.view, { type: "CONVERT", unitId: u.id, targetId: target.id }))
        perform({ type: "CONVERT", unitId: u.id, targetId: target.id });
    }
    for (let i = 0; active() && i < 4; i++) {
      const plan = bestAssault(k, threats, guards, diagnostics.budget - diagnostics.actionCount);
      if (!plan) break;
      const before = actions.length;
      for (const shot of plan.shots) {
        const unitId = shot.attacker.id;
        if (!active() || !k.units.has(plan.target)) break;
        if (shot.move) {
          const seen = k.enemies.length;
          if (!perform({ type: "MOVE", unitId, to: shot.from })) break;
          // Newly revealed blockers or reinforcements invalidate the line.
          if (k.enemies.length !== seen || k.occupants.get(shot.from)?.id !== unitId) break;
        }
        if (!perform({ type: "ATTACK", unitId, targetId: plan.target })) break;
      }
      if (actions.length === before) break;
    }
    threats = buildThreatMap(s, k, true);
    // Ranged fire can clear a siege without leaving anyone in the centre.
    secureCities();
    guards = defensiveOrders(k, threats);
  }
  let focus = profile.coordinated ? chooseFocus(k) : undefined;
  const priority = (u: Unit) => {
    const c = k.cities.find((c) => c.x === u.x && c.y === u.y && c.owner !== player);
    const attack = chooseAttack(s, k, threats, u, profile.coordinated, focus);
    return (c ? 200 + (profile.coordinated ? Math.min(5, captureIncome(s, k, c)) * 7 : 0) : 0) +
      (guards.has(u.id) ? 80 : 0) +
      (attack ? attack.score + UNITS[u.type].range * 8 : 0) +
      (u.type === "mindBender" ? 15 : 0);
  };
  const readyUnits = k.own.filter((unit) => !unit.upkeep && !unit.navalTraining);
  const priorities = new Map(readyUnits.map((u) => [u.id, priority(u)]));
  const unitIds = readyUnits.sort((a, b) => profile.coordinated
    ? priorities.get(b.id)! - priorities.get(a.id)! || a.id.localeCompare(b.id)
    : 0).map((u) => u.id);

  // The unit pass precedes economic planning. Don't move past a harvest
  // or use the last spare hull for a scout if the whole project is affordable.
  const researchForOrder = (tech: string, action: Action, allowance: number) => {
    if (!profile.coordinated || !active() || s.players[player].technologies.includes(tech)) return;
    const steps = researchSteps(s.players[player], tech);
    if (!steps.length || diagnostics.actionCount + steps.length >= diagnostics.budget) return;
    const at = priceSequence(k.view, player, "research");
    const cost = steps.reduce((sum, id, i) => sum + getTechCost(at(i), player, id), 0);
    if (cost > allowance) return;
    const players = k.view.players.map(p => p.id === player
      ? { ...p, technologies: [...p.technologies, ...steps], resources: p.resources - cost }
      : p);
    if (!canApplyAction({ ...k.view, players }, action)) return;
    for (const techId of steps) if (!perform({ type: "RESEARCH", techId }, "economy")) return;
  };

  const special = (unitId: string): boolean => {
    const u = k.units.get(unitId);
    if (!u) return false;
    if (UNITS[u.type].skills.includes("convert")) {
      const targets = k.enemies.filter((e) => !k.restrained.has(e.owner) && distance(u, e) <= 1)
        .sort((a, b) => UNITS[b.type].cost + b.hp - UNITS[a.type].cost - a.hp);
      for (const target of targets)
        if (perform({ type: "CONVERT", unitId, targetId: target.id })) return true;
      if (canApplyAction(k.view, { type: "HEAL_OTHERS", unitId }))
        return perform({ type: "HEAL_OTHERS", unitId });
    }
    if (UNITS[u.type].skills.includes("infiltrate")) {
      const city = k.cities.filter(c => c.owner !== null && c.owner !== player &&
        !k.restrained.has(c.owner) && distance(c, u) <= 1 &&
        canApplyAction(k.view, { type: "INFILTRATE", unitId, cityId: c.id }))
        .sort((a,b) => captureIncome(s, k, b) - captureIncome(s, k, a))[0];
      if (city && perform({ type: "INFILTRATE", unitId, cityId: city.id })) return true;
    }
    return false;
  };
  for (const unitId of unitIds) {
    if (!active()) break;
    let u = k.units.get(unitId);
    if (!u) continue;
    if (canApplyAction(k.view, { type: "CAPTURE", unitId }) && perform({ type: "CAPTURE", unitId })) continue;
    if (canApplyAction(k.view, { type: "EXAMINE", unitId }) && perform({ type: "EXAMINE", unitId })) continue;
    if (canApplyAction(k.view, { type: "PROMOTE", unitId })) perform({ type: "PROMOTE", unitId });
    u = k.units.get(unitId)!;
    const tileId = u.y * s.options.size + u.x;
    if (getVisibleResource(s, s.tiles[tileId], player) === "starfish") {
      const harvest = { type: "HARVEST", tileId } as const;
      researchForOrder("navigation", harvest, Math.min(8, getSpendableStars(k.view, player)));
      if (perform(harvest)) continue;
    }
    if (u.type === "raft") {
      const navy = k.own.filter((ally) => UNITS[ally.type].skills.includes("water"));
      const enemyShips = k.enemies.filter((e) => UNITS[e.type].skills.includes("water"));
      const upgrades: ("scout" | "rammer" | "bomber")[] = profile.coordinated && enemyShips.length
        ? ["rammer", "bomber", "scout"]
        : profile.coordinated && navy.length >= 3 && !navy.some((n) => (n.navalTraining?.unitType ?? n.type) === "bomber")
          ? ["bomber", "scout", "rammer"] : ["scout", "rammer", "bomber"];
      const { available, recurringRoom } = getMaintenanceBudget(s, k);
      const previousUpkeep = getUnitUpkeep(s, u);
      // Preserve a transport for landing, counting pending refits as well.
      const lastTransport = !navy.some(n => n.id !== unitId && n.carried &&
        !UNITS[n.navalTraining?.unitType ?? n.type].skills.includes("navalOnly"));
      for (const unitType of upgrades) {
        if (lastTransport && UNITS[unitType].skills.includes("navalOnly")) continue;
        const rounds = getUnitTrainingRounds(s, unitType);
        if (s.options.mode === "score" && s.round + rounds > s.options.maxRounds) continue;
        const extraUpkeep = getUnitUpkeep(s, { type: unitType }) - previousUpkeep;
        const price = getNavalUpgradeOrderCost(k.view, u, unitType);
        if (price > available || extraUpkeep > recurringRoom) continue;
        // Postpone an optional refit only if a fleet is already in service
        // and the cheaper order will still finish before the deadline.
        if (usesTides(s) && !enemyShips.length && navy.some(n => n.type !== "raft") &&
          (s.options.mode !== "score" || s.round + rounds < s.options.maxRounds) &&
          tideAdjustment(k.view, player, "naval", 1) < tideAdjustment(k.view, player, "naval")) break;
        if (profile.coordinated && extraUpkeep > 0 && recurringRoom <= extraUpkeep &&
          !enemyShips.length && navy.some(n => n.type !== "raft" || n.navalTraining)) continue;
        const action = { type: "UPGRADE_NAVAL", unitId, unitType } as const;
        if (unitType === "bomber" && upgrades[0] === "bomber")
          researchForOrder(UNITS.bomber.tech!, action, available - price);
        if (canApplyAction(k.view, action) && perform(action)) break;
      }
      if (k.units.get(unitId)?.navalTraining) continue;
    }
    if (special(unitId)) continue;
    u = k.units.get(unitId);
    if (!u) continue;
    // Keep specialists on their assignments while their post is safe.
    if (u.heroId && !u.carried && ["myoukin", "oriha", "sera", "eirin", "yuqian"].includes(u.heroId)
      && s.tiles[u.y * s.options.size + u.x].owner === player
      && !k.enemies.some(e => distance(e, u!) <= 2)) {
      special(unitId);
      continue;
    }
    if (focus && !k.units.has(focus)) focus = profile.coordinated ? chooseFocus(k) : undefined;
    let attack = chooseAttack(s, k, threats, u, profile.coordinated, focus);
    const guard = guards.get(unitId);
    const risk = incomingDamage(s, k, threats, u, u.y * s.options.size + u.x);
    const safeToRest = !attack && (!profile.coordinated || risk < u.hp * 0.5);
    const rest = () => canApplyAction(k.view, { type: "HEAL", unitId }) && perform({ type: "HEAL", unitId });
    if (safeToRest && u.hp < u.maxHp * (guard ? 0.85 : 0.55) && rest()) continue;
    const mission = guard?.id ?? (expanding(s, k) ? u.id : "campaign");
    const key = `${u.type}:${u.carried?.type ?? ""}:${mission}`;
    const nextMove = (unit: Unit) => {
      if (!hasMovementAllowance(unit) || (guard && distance(unit, guard) === 0)) return;
      if (!fields.has(key)) fields.set(key, navigationField(s, k, unit, guard));
      return chooseMove(s, k, threats, unit, fields.get(key)!, profile, simulations, guard, focus);
    };
    let move = nextMove(u);
    // An optional tide heal can wait if this move secures an objective.
    // Keep the ordinary low-health retreat and the original tactical choice.
    if (safeToRest && usesTides(s) && u.hp + 5 <= u.maxHp &&
      (!guard || !distance(guard, u)) && s.tiles[tileId].owner === player &&
      tideAdjustment(k.view, player, "recover") > 0) {
      const target = move && k.known.has(move.to) ? s.tiles[move.to] : undefined;
      if (!target?.cityId && !target?.ruin && rest()) continue;
    }
    if (attack && (!profile.coordinated || !move || move.score <= attack.score + 4 ||
      !UNITS[u.type].skills.includes("dash") || UNITS[u.type].skills.includes("escape"))) {
      perform(attack.action);
      u = k.units.get(unitId);
      if (!u) continue;
      move = nextMove(u);
    }
    if (move) perform({ type: "MOVE", unitId, to: move.to });
    if (special(unitId)) continue;
    u = k.units.get(unitId);
    // Persistence is bounded by visible target count as well as total budget.
    const chainLimit = Math.min(64, Math.max(12, k.enemies.length + 1));
    for (let chain = 0; chain < chainLimit && u && active(); chain++) {
      attack = chooseAttack(s, k, threats, u, profile.coordinated, focus);
      if (!attack || !perform(attack.action)) break;
      u = k.units.get(unitId);
      if (!u || !UNITS[u.type].skills.includes("persist")) break;
    }
    // A rider that dashed before attacking has a second move. Route it on
    // the updated position, including any advance onto a captured square.
    if (profile.coordinated && active() && u?.attacked && !u.escapeUsed && UNITS[u.type].skills.includes("escape")) {
      const escape = nextMove(u);
      if (escape) perform({ type: "MOVE", unitId, to: escape.to });
      u = k.units.get(unitId);
    }
    u = k.units.get(unitId);
    if (u && !u.moved && !u.attacked && u.hp < u.maxHp &&
      incomingDamage(s, k, threats, u, u.y * s.options.size + u.x) < u.hp)
      perform({ type: "HEAL", unitId });
  }
  // The economy allowance scales with the empire and treasury. It shares
  // the global budget, so even huge saved games have a finite upper bound.
  threats = buildThreatMap(s, k, profile.coordinated);
  secureCities();
  const economicLimit = Math.min(512, Math.max(16, k.ownCities.length * 5 + Math.floor(getSpendableStars(s, player) / 8)));
  for (let i = 0; i < economicLimit && active(); i++) {
    const action = chooseEconomic(s, k, threats, profile, diagnostics.budget - diagnostics.actionCount);
    if (!action || (action.type === "BURN_FOREST" && diagnostics.actionCount + 2 > diagnostics.budget)) break;
    if (!perform(action, action.type === "EMBASSY" ? "diplomacy" : "economy")) break;
    // Reclamation is a single funded project. Never leave a bare field
    // while the rest of the treasury is spent on unrelated purchases.
    if (action.type === "BURN_FOREST") perform({ type: "BUILD", tileId: action.tileId, building: "farm" }, "economy");
  }
  // New contacts, an embassy or research may open a channel this turn.
  if (active() && !realign && !overture) {
    const proposal = proposePeace(k);
    if (proposal) perform(proposal, "diplomacy");
  }
  decide();
  diagnostics.truncated = diagnostics.actionCount >= diagnostics.budget;
  diagnostics.simulations = simulations.used;
  settleRewards();
  if (sameTurn()) {
    const end: Action = { type: "END_TURN" };
    const result = applyAction(s, end);
    if (!result.ok) throw new Error(result.error);
    s = result.state;
    actions.push(end);
  }
  return { state: s, actions, diagnostics };
}

export function runAiTurn(input: GameState, maxActions?: number): GameState {
  return runAiTurnDetailed(input, maxActions).state;
}
