import { UNITS } from "../data/config";
import { isWater } from "../map/generate";
import type { GameState, Position, Tile, Unit } from "../types";
import { friendlyRoadClaims, getMovement, roadTile, searchMovement } from "./movement";
import { sharesVisionWith } from "./relations";
export { isUnitVisible } from "./unitVisibility";

/** The exploration radius also covers impassable coast and mountain tiles. */
export function getUnitVision(s: GameState, unit: Unit, destination?: Tile): number {
  const tile = destination ?? s.tiles[unit.y * s.options.size + unit.x];
  if (unit.companionId === "oriha") {
    const sailing = destination ? isWater(tile) && (tile.building !== "bridge" || !!unit.carried) : !!unit.carried;
    return sailing ? UNITS[unit.carried ? unit.type : "raft"].vision : 2;
  }
  return Math.max(UNITS[unit.type].vision, tile.terrain === "mountain" ? 2 : 1);
}

function addSquare(cells: Set<number>, size: number, at: Position, radius: number) {
  for (let y = Math.max(0, at.y - radius); y <= Math.min(size - 1, at.y + radius); y++)
    for (let x = Math.max(0, at.x - radius); x <= Math.min(size - 1, at.x + radius); x++)
      cells.add(y * size + x);
}

/** Only actual observation can expand the permanent chart. Keep the one-hop
 * exchange limited to the source's own units, before adding fixed lookouts. */
export function surveyByPlayer(s: GameState): Set<number>[] {
  const size = s.options.size;
  const survey = s.players.map(() => new Set<number>());
  for (const unit of s.units)
    addSquare(survey[unit.owner], size, unit, getUnitVision(s, unit));
  shareUnitSight(s, survey, survey);
  for (const city of s.cities) {
    if (city.owner === null) continue;
    addSquare(survey[city.owner], size, city, 1);
    if (city.capitalOf === city.owner)
      for (const p of s.players)
        if (p.embassies.includes(city.owner)) addSquare(survey[p.id], size, city, 1);
  }
  return survey;
}

function shareUnitSight(s: GameState, sources: Set<number>[], recipients: Set<number>[],
  charts?: (ReadonlySet<number> | undefined)[]) {
  const shares = s.players.flatMap(p => p.peaceWith
    .filter(to => sharesVisionWith(s, p.id, to)).map(to => [p.id, to]));
  if (!shares.length) return;
  const snapshot = sources === recipients ? sources.map(cells => new Set(cells)) : sources;
  for (const [from, to] of shares) {
    const chart = charts?.[to];
    for (const id of snapshot[from]) if (!chart || chart.has(id)) recipients[to].add(id);
  }
}

function knownTerrain(s: GameState, owner: number, direct: Set<number>) {
  const chart = s.players[owner].explored;
  if (chart.length === s.tiles.length) return undefined;
  const known = new Set(chart);
  for (const id of direct) known.add(id);
  return known;
}

// Only a road-to-road step can cost half a point. A one-step foot unit
// on open ground is already fully covered by its direct survey. Its search
// can be omitted, including when the result would be shared with an ally.
function canSeePastSurvey(s: GameState, unit: Unit) {
  const speed = getMovement(s, unit);
  const skills = UNITS[unit.type].skills;
  const origin = s.tiles[unit.y * s.options.size + unit.x];
  const reach = skills.includes("water") || skills.includes("creep") ? speed :
    2 * speed - Number(!roadTile(origin));
  if (reach <= getUnitVision(s, unit)) return false;
  // A foot unit on a city or road needs a second road tile to get
  // beyond its own square of sight. All neighbours are directly visible.
  if (speed === 1) {
    const size = s.options.size;
    for (let y = Math.max(0, unit.y - 1); y <= Math.min(size - 1, unit.y + 1); y++)
      for (let x = Math.max(0, unit.x - 1); x <= Math.min(size - 1, unit.x + 1); x++)
        if ((x !== unit.x || y !== unit.y) && roadTile(s.tiles[y * size + x])) return true;
    return false;
  }
  return true;
}

export function getUnitSightTiles(s: GameState, unit: Unit): number[] {
  const cells = new Set<number>();
  addSquare(cells, s.options.size, unit, getUnitVision(s, unit));
  if (!canSeePastSurvey(s, unit)) return [...cells];
  const known = knownTerrain(s, unit.owner, cells);
  const occupancy = friendlyRoadClaims(s, unit.owner);
  const projection = searchMovement(s, unit, false, false, { occupancy, known, sight: true });
  for (const id of projection.reachable) cells.add(id);
  return [...cells];
}

/** Intersect the movement search itself with the chart. Filtering only the
 * destination would let unknown roads and terrain disclose a route through fog. */
export function sightByPlayer(s: GameState, direct = surveyByPlayer(s),
  charts = s.players.map(p => knownTerrain(s, p.id, direct[p.id]))): number[][] {
  const projected = s.players.map(() => new Set<number>());
  const claims: Map<number, Unit>[] = [];
  for (const unit of s.units) {
    if (!canSeePastSurvey(s, unit)) continue;
    const owner = unit.owner;
    const occupancy = claims[owner] ??= friendlyRoadClaims(s, owner);
    const projection = searchMovement(s, unit, false, false,
      { occupancy, known: charts[owner], sight: true });
    for (const id of projection.reachable) projected[owner].add(id);
  }
  shareUnitSight(s, projected, projected, charts);
  // After sharing, merge fixed and moving sight in tile order. Dense maps
  // can use one scratch byte per tile instead of sorting each country's
  // union separately. Keep sparse surveys proportional to their own size.
  let marks: Uint8Array | undefined;
  return projected.map((cells, owner) => {
    if ((cells.size + direct[owner].size) * 12 >= s.tiles.length) {
      const seen = marks ??= new Uint8Array(s.tiles.length);
      const stamp = owner + 1;
      for (const id of direct[owner]) seen[id] = stamp;
      for (const id of cells) seen[id] = stamp;
      const visible: number[] = [];
      for (let id = 0; id < seen.length; id++) if (seen[id] === stamp) visible.push(id);
      return visible;
    }
    for (const id of direct[owner]) cells.add(id);
    return [...cells].sort((a, b) => a - b);
  });
}
