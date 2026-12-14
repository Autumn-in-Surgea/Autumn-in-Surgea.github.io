import { UNITS } from "../data/config";
import { DEFAULT_TERRAIN_VARIANT } from "../../nations/registry";
import { distance, isWater, neighbors } from "../map/generate";
import { combatDamage, getBuildingLevel, getMovement, getReachableTiles, getTerrainDefense, isUnitVisible } from "../rules/engine";
import { quietRounds, relationValue } from "../rules/relations";
import type { City, GameState, Position, Tile, Unit } from "../types";

export interface Knowledge {
  player: number;
  known: Set<number>;
  visible: Set<number>;
  own: Unit[];
  enemies: Unit[];
  /** Keep watching potential partners while directing attacks elsewhere. */
  restrained: Set<number>;
  cities: City[];
  ownCities: City[];
  occupants: Map<number, Unit>;
  units: Map<string, Unit>;
  view: GameState;
}
export function observe(s: GameState): Knowledge {
  const p = s.players[s.currentPlayer];
  const known = new Set(p.explored), visible = new Set(p.visible);
  const units = s.units.filter((u) => isUnitVisible(s, u, p.id, visible));
  const rivals = p.metPlayers.filter(id => !p.peaceWith.includes(id) && !s.players[id].eliminated);
  const restrained = new Set(rivals.filter(id => {
    const letter = s.players[id].peaceOffers.includes(p.id) || p.peaceOffers.includes(id);
    const preferPeace = rivals.length > 1 && relationValue(p, id) >= 60 &&
      rivals.some(other => relationValue(p, other) + 10 < relationValue(p, id)) &&
      quietRounds(s, p.id, id) >= 3;
    // An invitation is not a ceasefire. Never let the recipient shelter
    // behind pending mail to walk into the sender's city.
    return (letter || preferPeace) && !units.some(u => u.owner === id &&
      (s.tiles[u.y * s.options.size + u.x].owner === p.id ||
        s.cities.some(c => c.owner === p.id && distance(c,u) <= 1)));
  }));
  return {
    player: p.id, known, visible,
    restrained,
    own: units.filter((u) => u.owner === p.id),
    enemies: units.filter((u) => u.owner !== p.id && !p.peaceWith.includes(u.owner)),
    cities: s.cities.filter((c) => c.owner === p.id || known.has(c.y * s.options.size + c.x)),
    ownCities: s.cities.filter((c) => c.owner === p.id),
    occupants: new Map(units.map((u) => [u.y * s.options.size + u.x, u])),
    units: new Map(units.map((u) => [u.id, u])),
    // Combat previews check both terrain technologies and the defender's
    // sight. Assume the opponent can defend its ground and see our attacker.
    // Never read a private tech tree or the opponent's exploration record.
    view: {
      ...s, units,
      players: s.players.map(other => other.id === p.id ? p : {
        ...other, visible: p.visible, explored: p.explored,
        technologies: ["archery", "aquatism", "climbing"],
      }),
    },
  };
}

/** Avoid starting a second war with splash damage or a landing impact. */
export function nearPartner(k: Knowledge, at: Position) {
  return k.restrained.size > 0 && k.enemies.some(u => k.restrained.has(u.owner) && distance(u, at) <= 1);
}

/** Forecast a present or proposed market from fully observable supply lines. */
export function observableMarketIncome(s: GameState, k: Knowledge, market: Tile): number {
  const suppliers = neighbors(s.tiles, s.options.size, market).filter((tile) =>
    k.known.has(tile.id) && tile.owner === market.owner &&
    (tile.building === "windmill" || tile.building === "sawmill" || tile.building === "forge"));
  // Computing a supplier level reads its own neighbours. An unseen input
  // cannot tell the AI how productive another faction's market is.
  const income = suppliers.reduce((stars, supplier) =>
    neighbors(s.tiles, s.options.size, supplier).every((t) => k.known.has(t.id))
      ? stars + getBuildingLevel(s, supplier) : stars, 0);
  return Math.min(8, income);
}

/** Rollouts cannot discover actual concealed terrain or units as a side effect. */
export function simulationState(s: GameState, k: Knowledge): GameState {
  return {
    ...k.view,
    tiles: s.tiles.map((t): Tile => k.known.has(t.id) ? t : {
      id: t.id, x: t.x, y: t.y, terrain: "plain", resource: null,
      terrainVariant: DEFAULT_TERRAIN_VARIANT,
      owner: null, cityId: null, building: null, road: false, ruin: false,
    }),
    // Keep city bookkeeping for the rules victory check; removing unknown
    // cities would incorrectly eliminate unseen opponents during a rollout.
    // Targets and evaluation still use the original observer knowledge.
    cities: s.cities,
  };
}

export interface ThreatMap {
  byTile: Map<number, string[]>;
  /** Opponents that could march into an unguarded centre before delivery. */
  canOccupy: Map<number, string[]>;
  cityPressure: Map<string, number>;
}
export function buildThreatMap(s: GameState, k: Knowledge, detailed: boolean): ThreatMap {
  const byTile = new Map<number, string[]>(), canOccupy = new Map<number, string[]>();
  const n = s.options.size;
  const centres = new Set(k.ownCities.map(c => c.y * n + c.x));
  for (const enemy of k.enemies) {
    // A suspended enemy cannot respond on its upcoming turn. A unit due for
    // reactivation might be paid before it acts, so keep it in the estimate.
    if (enemy.upkeep === "suspended") continue;
    const def = UNITS[enemy.type];
    if (def.skills.includes("infiltrate")) continue;
    const origin = enemy.y * n + enemy.x;
    const positions = [origin];
    const dash = detailed && def.skills.includes("dash") && def.attack > 0;
    const reach = getMovement(k.view, enemy) * (def.skills.includes("water") ? 1 : 2);
    const nearby = k.ownCities.some(c => distance(enemy, c) <= reach);
    if (dash || nearby) {
      // Assume access to all terrain. Do not consult foreign research or fog.
      const nextTurn = {
        ...k.view, currentPlayer: enemy.owner,
        players: k.view.players.map(p => p.id === enemy.owner ? {
          ...p, explored: s.players[k.player].explored, technologies: ["climbing", "fishing", "sailing"],
        } : p),
        units: k.view.units.map(u => u.id === enemy.id
          ? { ...u, moved: false, attacked: false, escapeUsed: false, upkeep: undefined } : u),
      };
      const moves = getReachableTiles(nextTurn, enemy.id);
      if (dash) for (const id of moves) {
        const to = s.tiles[id];
        // Embarking and landing consume the shot even for a dash unit.
        if (def.skills.includes("water") ? isWater(to) : !isWater(to) || to.building === "bridge")
          positions.push(id);
      }
      if (nearby) {
        const vacated = nextTurn.units.filter(u => u.owner !== k.player || !centres.has(u.y * n + u.x));
        const vacantMoves = vacated.length === nextTurn.units.length ? moves :
          getReachableTiles({ ...nextTurn, units: vacated }, enemy.id);
        for (const id of vacantMoves) if (centres.has(id)) {
          const list = canOccupy.get(id) ?? [];
          list.push(enemy.id);
          canOccupy.set(id, list);
        }
      }
    }
    if (!def.attack && !def.skills.includes("convert")) continue;
    const attacked = new Set<number>();
    for (const pos of positions) {
      const at = s.tiles[pos], range = def.skills.includes("convert") ? 1 : def.range;
      for (let y = Math.max(0, at.y - range); y <= Math.min(n - 1, at.y + range); y++)
        for (let x = Math.max(0, at.x - range); x <= Math.min(n - 1, at.x + range); x++) {
          const id = y * n + x;
          if (id !== pos && k.known.has(id)) attacked.add(id);
        }
    }
    for (const id of attacked) {
      const list = byTile.get(id) ?? [];
      list.push(enemy.id); byTile.set(id, list);
    }
  }
  const cityPressure = new Map<string, number>();
  for (const c of k.ownCities) {
    let pressure = 0;
    for (const e of k.enemies) {
      if (e.upkeep === "suspended") continue;
      const def = UNITS[e.type];
      const d = distance(e, c);
      if (d <= def.movement + def.range + 1)
        pressure += (def.attack + e.hp / 8) * (d <= def.range + 1 ? 1 : 0.55);
    }
    if (pressure) cityPressure.set(c.id, pressure);
  }
  return { byTile, canOccupy, cityPressure };
}

type Defender = Pick<Unit, "owner" | "type" | "hp" | "maxHp" | "heroId">;

/** Up to three replies, recalculating defense after each hit. Use the wounded
 * opponent (or omit a defeated one) when projecting an exchange. */
export function incomingDamage(s: GameState, k: Knowledge, threats: ThreatMap, u: Defender, tileId: number,
  struck?: Unit): number {
  const sources = threats.byTile.get(tileId);
  if (!sources?.length) return 0;
  const tile = s.tiles[tileId];
  const defender = { ...u, x: tile.x, y: tile.y };
  const multiplier = getTerrainDefense(k.view, defender);
  const attackers: { enemy: Unit; damage: number }[] = [];
  for (const id of sources) {
    const enemy = struck?.id === id ? struck : k.units.get(id);
    if (!enemy || enemy.hp <= 0) continue;
    if (UNITS[enemy.type].skills.includes("convert")) {
      if (!u.heroId) return u.hp;
      continue;
    }
    attackers.push({ enemy, damage: combatDamage(enemy, defender, multiplier).damage });
  }
  attackers.sort((a, b) => b.damage - a.damage);
  for (let i = 0; i < Math.min(3, attackers.length) && defender.hp > 0; i++) {
    const { enemy, damage } = attackers[i];
    defender.hp -= i ? combatDamage(enemy, defender, multiplier).damage : damage;
  }
  return u.hp - defender.hp;
}

export function frontierTiles(s: GameState, k: Knowledge): number[] {
  if (k.known.size === s.tiles.length) return [];
  return [...k.known].filter((id) => neighbors(s.tiles, s.options.size, s.tiles[id])
    .some((t) => !k.known.has(t.id)));
}

/** Story starts with settled borders. On a random map the race ends when
 * the surrounding land is surveyed and the free villages are accounted for. */
export function expanding(s: GameState, k: Knowledge) {
  return !s.story && s.round <= Math.min(14, Math.max(8, Math.ceil(s.options.size / 2))) &&
    (s.options.mode !== "score" || s.options.maxRounds - s.round > 3) &&
    (k.known.size < s.tiles.length * .55 || k.cities.some(c =>
      c.owner === null && !k.occupants.has(c.y * s.options.size + c.x)));
}
