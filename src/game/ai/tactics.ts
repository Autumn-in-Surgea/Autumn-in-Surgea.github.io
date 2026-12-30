import { UNITS } from "../data/config";
import { distance, neighbors } from "../map/generate";
import { hashSeed } from "../map/random";
import { applyAction, getAttackTargets, getReachableTiles, getVisibleResource, getUnitVision, movementCost, previewCombat } from "../rules/engine";
import type { Action, City, GameState, Unit } from "../types";
import { expanding, incomingDamage, nearPartner, observe, simulationState, type Knowledge, type ThreatMap } from "./knowledge";
import { exposesCity, reserveForDelivery } from "./defense";
import { extraCaptureIncome } from "./navigation";
import type { AiProfile } from "./profiles";
import { isFirstStrike } from "./treatyStrategy";

export interface SimulationBudget { used: number; limit: number }
export interface AttackChoice { action: Extract<Action, {type: "ATTACK"}>; score: number }

export function chooseAttack(s: GameState, k: Knowledge, threats: ThreatMap, u: Unit, normal: boolean, focus?: string): AttackChoice | undefined {
  let best: AttackChoice | undefined;
  const origin = u.y * s.options.size + u.x, here = s.tiles[origin];
  const posted = here.cityId && here.owner === u.owner;
  const holding = posted && !u.moved ? { ...u, hp: Math.min(u.maxHp, u.hp + 4) } : u;
  for (const target of getAttackTargets(k.view, u.id)) {
    if (k.restrained.has(target.owner)) continue;
    const result = previewCombat(k.view, u.id, target.id);
    if (!result.damage) continue;
    const killed = result.damage >= target.hp, lost = result.retaliation >= u.hp;
    const tile = s.tiles[target.y * s.options.size + target.x];
    const rescue = tile.cityId && tile.owner === k.player;
    const advances = killed && UNITS[u.type].range === 1 &&
      Number.isFinite(movementCost(k.view, u, here, tile, k.occupants));
    if ((UNITS[u.type].skills.includes("splash") || (advances && u.type === "juggernaut")) &&
      nearPartner(k, target)) continue;
    const survivor = { ...u, hp: u.hp - result.retaliation };
    const wounded = { ...target, hp: target.hp - result.damage };
    const reply = incomingDamage(s, k, threats, survivor, advances ? tile.id : origin, wounded);
    const lethal = lost || reply >= survivor.hp;
    // Compare the next turn with doing nothing (including passive recovery).
    // A forced advance can hand the centre to a second enemy even on a kill.
    if (posted && !rescue) {
      if (advances && exposesCity(k, threats, origin, target)) continue;
      if (!killed && (lost || result.retaliation > result.damage ||
        (lethal && incomingDamage(s, k, threats, holding, origin) < holding.hp))) continue;
    }
    if (!rescue && !killed && result.retaliation >= result.damage * 2) continue;
    let score = result.damage * 2 - result.retaliation * (normal ? 1.5 : 0.8) +
      (killed ? 12 + UNITS[target.type].cost * 2 : 0) - (lost ? 16 + UNITS[u.type].cost * 3 : 0);
    if (normal) {
      // Do not let a focus marker turn a losing exchange into a charge.
      if (lost && !rescue) continue;
      if (lethal && !rescue && !lost && !UNITS[u.type].skills.includes("escape")) {
        const safeToHold = incomingDamage(s, k, threats, holding, origin) < holding.hp;
        if (safeToHold && !killed && result.retaliation) continue;
        if (safeToHold) score -= 12 + 3 * UNITS[u.type].cost;
      }
      if (!killed && score <= 0 && !rescue) continue;
      if (target.id === focus && (score > 0 || killed)) score += 12;
      if (rescue) score += 70;
      if (tile.cityId && tile.owner === target.owner && isFirstStrike(k, target.owner)) score += 24;
      if (tile.cityId && tile.owner === target.owner && killed)
        score += UNITS[u.type].range === 1 ? 32 : 16;
      if (k.ownCities.some((c) => distance(c, target) <= 2)) score += 8;
      if (UNITS[u.type].skills.includes("splash"))
        score += k.enemies.filter((e) => e.id !== target.id && distance(e, target) <= 1).length * 8;
      if (UNITS[u.type].skills.includes("persist") && killed) {
        // Hitting the end of a chain leaves the linked targets in range.
        const next = { ...u, x: target.x, y: target.y, moved: true };
        for (const e of k.enemies) if (e.id !== target.id && distance(e,target) <= 1) {
          const follow = previewCombat({ ...k.view, units: [next,e] }, u.id, e.id);
          score += follow.damage >= e.hp ? 14 : 2;
        }
      }
    }
    if (score >= 0 && (!best || score > best.score))
      best = { action: { type: "ATTACK", unitId: u.id, targetId: target.id }, score };
  }
  return best;
}

/** Shared focus gives ranged units the first shot and avoids spreading damage
 * across several healthy targets when a combined kill is already available. */
export function chooseFocus(k: Knowledge): string | undefined {
  let best: string | undefined, bestScore = -Infinity;
  for (const target of k.enemies) {
    if (k.restrained.has(target.owner)) continue;
    let damage = 0, attackers = 0;
    for (const u of k.own) {
      if (distance(u, target) > UNITS[u.type].range || u.attacked) continue;
      const c = previewCombat(k.view, u.id, target.id);
      if (c.canAttack) { damage += c.damage; attackers++; }
    }
    if (!attackers) continue;
    const score = Math.min(damage, target.hp) + (damage >= target.hp ? 20 : 0) +
      UNITS[target.type].attack * 4 + UNITS[target.type].cost +
      (k.ownCities.some((c) => distance(c, target) === 0) ? 100 : 0);
    if (score > bestScore) { bestScore = score; best = target.id; }
  }
  return best;
}

export function chooseMove(
  s: GameState, k: Knowledge, threats: ThreatMap, u: Unit, nav: Map<number, number>,
  profile: AiProfile, simulations: SimulationBudget, guard?: City, focus?: string,
): { to: number; score: number } | undefined {
  const current = u.y * s.options.size + u.x;
  const home = k.ownCities.find(c => c.x === u.x && c.y === u.y);
  if (guard && distance(u, guard) === 0) return;
  const clearQueue = home && !guard && reserveForDelivery(k, threats, home);
  if (home && threats.posts.has(current) && !clearQueue) return;
  const moves = getReachableTiles(k.view, u.id);
  if (!moves.length) return;
  const before = nav.get(current);
  const riskBefore = incomingDamage(s, k, threats, u, current);
  const occupiedCity = k.cities.find((c) => c.x === u.x && c.y === u.y && c.owner !== k.player);
  if (occupiedCity) return; // Stay until next-turn capture is possible.
  const definition = UNITS[u.type];
  const dash = profile.coordinated && !u.attacked && definition.skills.includes("dash");
  const scouting = !guard && expanding(s, k);
  // A direct route to an unclaimed village beats one extra strip of fog.
  // When a closer scout is already on the way, continue surveying instead.
  const claiming = scouting && before !== undefined && before <= 2 && k.cities.some(c =>
    c.owner === null && !k.occupants.has(c.y * s.options.size + c.x) &&
    distance(u, c) <= 4 && !k.own.some(other => !other.upkeep && other.capturedTurn === null &&
      distance(other,c) < distance(u,c)));
  const collecting = definition.skills.includes("water") && s.players[k.player].technologies.includes("navigation");
  const patients = definition.skills.includes("heal") ? k.own.filter(ally =>
    ally.id !== u.id && ally.hp < ally.maxHp && distance(ally, u) <= 3) : [];
  const candidateScores: { to: number; score: number; risk: number; opportunity: number }[] = [];
  for (const id of moves) {
    // This evaluator only scores the mover. Avoid spending another unit's
    // move or pulling an ally off a siege or guard assignment in that search.
    if (k.occupants.get(id)?.owner === u.owner) continue;
    const t = s.tiles[id], after = nav.get(id);
    if (t.cityId && t.owner !== null && k.restrained.has(t.owner)) continue;
    if ((u.type === "juggernaut" || (u.type === "giant" && t.building === "port")) && nearPartner(k,t)) continue;
    const risk = incomingDamage(s, k, threats, u, id);
    let score = (before !== undefined && after !== undefined ? (before - after) * (claiming ? 19 : 9) : 0);
    let discoveries = neighbors(s.tiles, s.options.size, t).filter((t) => !k.known.has(t.id)).length;
    if (profile.coordinated && getUnitVision(s, u, t) > 1) {
      const size = s.options.size;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const x = t.x + dx, y = t.y + dy;
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== 2 || x < 0 || x >= size || y < 0 || y >= size) continue;
        if (!k.known.has(y * size + x)) discoveries += .6;
      }
    }
    score += discoveries * (guard ? 0 : claiming ? 1 : 2) + (t.ruin && !guard ? 15 : 0);
    const city = t.cityId ? k.cities.find((c) => c.id === t.cityId) : undefined;
    if (city && city.owner !== k.player && (city.owner === null || !s.players[k.player].peaceWith.includes(city.owner))) {
      score += city.owner === null ? 36 : 28;
      if (isFirstStrike(k, city.owner) && risk < u.hp) score += 32;
      if (scouting && city.owner === null && risk < u.hp) score += 10;
      if (profile.coordinated) score += Math.min(16, extraCaptureIncome(s, k, city) * 4);
    }
    if (scouting && !claiming && !risk && !t.cityId && !t.ruin && discoveries > 0) {
      // Spread along different edges of explored terrain instead of filing
      // behind a nearby scout. Do not read the contents of the unknown cells.
      const nearby = k.own.reduce((d, ally) => ally === u || ally.upkeep ? d : Math.min(d, distance(ally, t)), 3);
      score += (nearby - 2) * 3;
      // Settlements cannot occupy the rim or touch an existing city.
      // Rank unknown coordinates by this public spacing rule only.
      const n = s.options.size;
      const radius = getUnitVision(s, u, t);
      for (let y = Math.max(1, t.y - radius); y <= Math.min(n - 2, t.y + radius); y++)
        for (let x = Math.max(1, t.x - radius); x <= Math.min(n - 2, t.x + radius); x++) {
          if (k.known.has(y * n + x) || k.cities.some(c => distance(c, { x,y }) < 3)) continue;
          score += 2;
        }
      const inland = (p: Unit | typeof t) => Math.min(p.x, p.y, n-1-p.x, n-1-p.y, 3);
      score += (inland(t) - inland(u)) * 3;
    }
    if (guard) {
      score += (distance(u, guard) - distance(t, guard)) * 18;
      if (distance(t, guard) === 0) score += 35;
    }
    if (profile.coordinated) {
      if (!guard && risk < u.hp / 2) {
        if (collecting && k.visible.has(id) && getVisibleResource(s, t, k.player) === "starfish") score += 22;
        // A critically injured unit can warrant one turn away from the
        // front. A minor scratch does not justify reversing the march.
        if (patients.length) score += Math.min(28, patients.reduce((sum, ally) =>
          distance(ally, t) <= 1 ? sum + 9 + Math.min(12, (ally.maxHp - ally.hp) * 2) : sum, 0));
        if (definition.skills.includes("infiltrate") && u.hiddenAtTurnStart && k.cities.some(c =>
          c.owner !== null && c.owner !== k.player && !s.players[k.player].peaceWith.includes(c.owner) &&
          !k.restrained.has(c.owner) && c.infiltratedRound === null && distance(t, c) <= 1)) score += 28;
      }
      if (clearQueue) score += 25;
      if (city?.owner === u.owner && reserveForDelivery(k, threats, city)) score -= 25;
      if (!guard && city?.owner === u.owner && !threats.cityPressure.has(city.id))
        score -= city.training ? 20 : 6;
      score += (riskBefore - risk) * profile.threatWeight;
      if (risk >= u.hp) score -= 20 + UNITS[u.type].cost * 2;
      // Friendly support matters near the frontline, never by inspecting
      // concealed units. Avoid both isolated charges and endless clustering.
      if (risk > 0) score += Math.min(3, k.own.filter((ally) => ally.id !== u.id && distance(ally, t) <= 2).length) * 3;
      if (u.attacked) score += (riskBefore - risk) * 2;
    } else score -= risk * profile.threatWeight;
    score += (hashSeed(`${s.options.seed}:${s.round}:${u.id}:${id}`) % 1000) / 1000 * profile.moveNoise;
    // Do not prune the only firing square just because it leads away
    // from the nearest settlement. This bonus only orders simulations.
    let opportunity = 0;
    if (dash) for (const e of k.enemies) {
      if (k.restrained.has(e.owner)) continue;
      if (distance(t,e) > definition.range) continue;
      opportunity = Math.max(opportunity, 23 + UNITS[e.type].cost +
        (e.hp <= definition.attack * 3 ? 14 : 0) + (e.id === focus ? 8 : 0));
    }
    candidateScores.push({ to: id, score, risk, opportunity });
  }
  candidateScores.sort((a, b) => b.score - a.score || a.to - b.to);
  if (dash && simulations.used < simulations.limit && candidateScores.some(c => c.opportunity)) {
    // Bounded move -> attack rollouts use the same rules as actual play.
    // The leaf penalty estimates the visible opponents' next response.
    const branchState = simulationState(s, k);
    const shortlist = candidateScores.filter(c => c.opportunity)
      .sort((a,b) => (b.score + b.opportunity) - (a.score + a.opportunity));
    for (const candidate of shortlist.slice(0, profile.simulationCandidates)) {
      if (simulations.used >= simulations.limit) break;
      simulations.used++;
      const moved = applyAction(branchState, { type: "MOVE", unitId: u.id, to: candidate.to });
      if (!moved.ok) continue;
      const perceive = (state: GameState) => observe({
        ...state, players: state.players.map((p) => p.id === k.player
          ? { ...p, explored: [...k.known], visible: p.visible.filter(id => k.known.has(id)) } : p),
      });
      let after = moved.state, knowledge = perceive(after);
      const attacker = knowledge.units.get(u.id);
      if (!attacker) continue;
      const attack = chooseAttack(after, knowledge, threats, attacker, true, focus);
      if (attack && simulations.used < simulations.limit) {
        simulations.used++;
        const fought = applyAction(after, attack.action);
        if (fought.ok) { after = fought.state; knowledge = perceive(after); candidate.score += attack.score; }
      }
      const survivor = knowledge.units.get(u.id);
      if (!survivor) candidate.score -= 40 + UNITS[u.type].cost * 4;
      else {
        let nextRisk = incomingDamage(after, knowledge, threats, survivor, survivor.y * s.options.size + survivor.x);
        // A dash can include a retreat. Compare the position after that
        // legal third action, not only the exposed square of the strike.
        if (survivor.attacked && definition.skills.includes("escape") && survivor.capturedTurn === null) {
          for (const id of getReachableTiles(knowledge.view, survivor.id)) {
            if (knowledge.occupants.has(id)) continue;
            nextRisk = Math.min(nextRisk, incomingDamage(after, knowledge, threats, survivor, id));
            if (!nextRisk) break;
          }
        }
        candidate.score += (candidate.risk - nextRisk) * profile.threatWeight;
        if (candidate.risk >= u.hp && nextRisk < survivor.hp)
          candidate.score += 20 + definition.cost * 2;
        if (nextRisk >= survivor.hp) candidate.score -= definition.skills.includes("escape") ? 4 : 16;
      }
    }
    candidateScores.sort((a, b) => b.score - a.score || a.to - b.to);
  }
  const best = candidateScores[0];
  if (!best || (profile.coordinated && best.score <= profile.moveNoise)) return;
  return { to: best.to, score: best.score };
}
