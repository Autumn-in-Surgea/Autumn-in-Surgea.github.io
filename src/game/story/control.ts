import { distance, isWater } from "../map/generate";
import { getCityBaseIncome, isCityUnderSiege } from "../rules/cityEconomy";
import { capitalNetwork } from "../rules/waterConnections";
import type { City, GameState } from "../types";

export const controlBand = (value: number) => value < 30 ? "失联" : value < 60 ? "动摇" : "稳固";

export function isWeakFrontier(s: GameState, city: City) {
  return !!s.story && city.owner !== null && (city.control?.value ?? 100) < 30;
}

export function retainedTax(base: number, value: number) {
  return value < 30 ? 0 : value < 60 ? Math.floor(base / 2) : base;
}

// A temporary blockade affects dispatches, not the permanent population
// bonus. Reroute through any remaining roads, bridges or navigable waters.
function supply(s: GameState, city: City, capital: City) {
  if (capital === city) return true;
  if (!city.connected) return false;
  const owner = s.players[city.owner!];
  const blocked = new Set<number>();
  for (const u of s.units) {
    if (u.hidden || u.upkeep || u.owner === owner.id || owner.peaceWith.includes(u.owner)) continue;
    const t = s.tiles[u.y * s.options.size + u.x];
    if (t.road || t.cityId || t.building === "bridge" || isWater(t)) blocked.add(t.id);
  }
  return !blocked.size || capitalNetwork(s, owner, capital, blocked).has(city.y * s.options.size + city.x);
}

function presence(s: GameState, city: City) {
  const p = s.players[city.owner!];
  const forces = new Map<number, number>();
  let defense = 0, garrison = false;
  for (const u of s.units) {
    if (u.hidden || u.upkeep || !city.territory.includes(u.y * s.options.size + u.x)) continue;
    if (u.owner === p.id) {
      const centre = u.x === city.x && u.y === city.y;
      garrison ||= centre;
      defense += centre ? 2 : 1;
    } else if (!p.peaceWith.includes(u.owner)) {
      forces.set(u.owner, (forces.get(u.owner) ?? 0) + 1);
    }
  }
  const leaders = [...forces].sort((a,b) => b[1] - a[1]);
  const excess = (leaders[0]?.[1] ?? 0) - defense;
  const pressure = excess > 0 && leaders[0][1] !== leaders[1]?.[1] ? leaders[0][0] : null;
  return { pressure, excess, garrison, contested: forces.size > 0 };
}

function projection(s: GameState, city: City) {
  const { pressure, excess, garrison, contested } = presence(s, city);
  const capital = s.cities.find(c => c.owner === city.owner && c.capitalOf === city.owner);
  const connected = !!capital && supply(s, city, capital);
  const blockaded = !!capital && city.connected && !connected;
  const link = blockaded ? "首都交通被敌军截断" : connected ? "首都交通畅通" : "未接入首都路网";
  if (isCityUnderSiege(s, city))
    return { change: -35, pressure: null, reason: "敌军占据城中心，税款停征。", advice: "先解围，再派部队驻守城中心。" };
  if (excess > 0) {
    const occupier = pressure === null ? "多国争夺，暂无一方能截税" : s.players[pressure].name + "在辖区占优";
    const loss = (connected ? 16 : 30) + 5 * (excess - 1);
    return { change: -loss, pressure, reason: `${occupier}，${link}。`,
      advice: "城中心的守军抵两支，周边每支抵一支。抵消优势、使敌军撤离或缔结和约可立即中止截税。" };
  }
  if (garrison)
    return { change: connected ? 25 : 15, pressure, reason: `城中心有守军，${link}。`,
      advice: "驻军正在巩固当地控制。守军欠费停用时会失去作用。" };
  if (connected)
    return { change: 15, pressure, reason: contested ? "敌军未占优势，首都交通畅通。" :
      capital === city ? "首都仍能直接发号施令。" : "道路或港口与首都相通。",
      advice: "保持沿途交通畅通。增派一支部队驻守城中心可加快恢复。" };
  if (blockaded || !capital)
    return { change: -12, pressure, reason: blockaded ? "往来首都的道路或航线被敌军截断。" : "原首都已经失守。",
      advice: blockaded ? "打通被封锁的路段、另辟通路或驻守城中心。" : "夺回首都，或派部队进驻城中心维持秩序。" };
  const remote = distance(city, capital) > 9 && city.level < 3 &&
    !city.territory.some(i => s.tiles[i].building === "port");
  return { change: remote ? -4 : 0, pressure,
    reason: remote ? "远离首都，缺少港口和驻军，地方控制逐渐减弱。" : "尚未与首都通路，地方机构能维持现状。",
    advice: "派部队驻守城中心可逐轮恢复。没有敌军占优时，首次接入首都路网即可恢复稳固。" };
}

/** Read-only forecast. Only the round boundary grants a new tax claim. */
export function getCityControl(s: GameState, city: City) {
  if (!s.story || city.owner === null || !city.control) return null;
  const { value, recipient: claim } = city.control;
  const { change, pressure, reason, advice } = projection(s, city);
  const recipient = value < 60 && claim === pressure ? claim : null;
  const base = recipient === null ? 0 : getCityBaseIncome(s, city.id);
  const delta = Math.max(0, Math.min(100, value + change)) - value;
  return { value, label: controlBand(value) + " " + value, reason, advice, delta,
    recipient, pressure, tax: base - retainedTax(base, value) };
}

export function getDivertedIncome(s: GameState, id: number) {
  if (!s.story) return 0;
  let sum = 0;
  for (const city of s.cities) {
    if (city.control?.recipient === id) sum += getCityControl(s, city)?.tax ?? 0;
  }
  return sum;
}

function record(s: GameState, city: City, value: number, recipient: number | null) {
  const old = city.control!;
  if (controlBand(old.value) !== controlBand(value) || old.recipient !== recipient) {
    const log = s.story!.controlLog ??= [];
    log.push({ round: s.round, cityId: city.id, owner: city.owner!, value, recipient });
    if (log.length > 60) log.shift();
  }
  city.control = { value, recipient };
}

// All nations use the same board position, once per full round, before
// evaluating the ports and the next event. No player earns tax in transit.
export function advanceControl(s: GameState) {
  for (const c of s.cities) {
    const current = getCityControl(s, c);
    if (!current) continue;
    const value = current.value + current.delta;
    record(s, c, value, value < 60 ? current.pressure : null);
  }
}

export function reconnectCity(s: GameState, city: City) {
  if (!city.control || city.control.value >= 60 || isCityUnderSiege(s, city) || presence(s, city).excess > 0) return;
  const capital = s.cities.find(c => c.owner === city.owner && c.capitalOf === city.owner);
  if (capital && supply(s, city, capital)) record(s, city, 60, null);
}

export function clearWithdrawnClaims(s: GameState) {
  for (const city of s.cities) {
    if (city.control?.recipient == null) continue;
    if (isCityUnderSiege(s, city) || presence(s, city).pressure !== city.control.recipient)
      record(s, city, city.control.value, null);
  }
}
