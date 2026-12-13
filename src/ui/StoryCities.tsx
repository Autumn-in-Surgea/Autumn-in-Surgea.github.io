import { ChevronRight, Unlink } from "lucide-react";
import { getCityStats, isUnitVisible, unitAt, type City, type GameState } from "../game";
import type { RoadCuts } from "../game/story/roadCuts";
import { ResourceIcon } from "./Common";
import type { Locate } from "./StoryHeroes";

// Only our own towns report army usage and cuts behind the fog.
export function getCityDisplay(game: GameState, city: City, cuts?: RoadCuts) {
  const stats = getCityStats(game, city, cuts);
  return {
    ...stats,
    units: city.owner === 0 ? stats.units : undefined,
    blockaded: city.owner === 0 ? stats.blockaded : stats.roadId !== undefined,
  };
}

export function RoadLocator({ game, blockaded, roadId, onLocate }: {
  game: GameState;
  blockaded: boolean;
  roadId?: number;
  onLocate?: Locate;
}) {
  if (!blockaded) return null;
  const unit = roadId === undefined ? undefined : unitAt(game, game.tiles[roadId]);
  if (roadId === undefined || !unit || !isUnitVisible(game, unit, 0)) {
    return <span className="city-road-locator" role="img" aria-label="断路" title="断路">
      <Unlink size={17} aria-hidden="true" />
    </span>;
  }
  return (
    <button type="button" className="city-road-locator" disabled={!onLocate}
      aria-label="定位断路点" title="定位断路点" onClick={() => onLocate?.(roadId, unit.id)}>
      <Unlink size={17} aria-hidden="true" />
    </button>
  );
}

export function Districts({ game, owner, busy, onLocate, cuts }: {
  game: GameState;
  owner: number;
  busy: boolean;
  onLocate: Locate;
  cuts: RoadCuts;
}) {
  const rows = game.cities
    .filter(city => city.owner === owner)
    .map(city => {
      const stats = getCityDisplay(game, city, cuts);
      const capacity = stats.units === undefined ? stats.capacity : `${stats.units}/${stats.capacity}`;
      return { city, stats, capacity };
    })
    .sort((a, b) => Number(b.stats.blockaded) - Number(a.stats.blockaded));
  const income = rows.reduce((sum, row) => sum + row.stats.retained, 0);
  return (
    <details className="story-districts">
      <summary>
        <ChevronRight size={17} aria-hidden="true" />
        <strong>辖区</strong>
        <b>税收 {income}<ResourceIcon size={13} /></b>
      </summary>
      <div className="district-labels" aria-hidden="true">
        <span>城市</span><span>城市发展度</span><span>人口上限</span><span>税收</span>
      </div>
      {rows.map(({ city, stats, capacity }) => (
        <div key={city.id} className="district-row">
          <button type="button" disabled={busy}
            aria-label={`定位${city.name}，城市发展度 ${stats.population}/${stats.needed}，人口上限 ${capacity}，税收 ${stats.retained} 星`}
            onClick={() => onLocate(city.y * game.options.size + city.x)}>
            <strong>{city.name}</strong>
            <span>{stats.population}/{stats.needed}</span>
            <span>{capacity}</span>
            <span>{stats.retained}<ResourceIcon size={12} /></span>
          </button>
          <RoadLocator game={game} blockaded={stats.blockaded} roadId={stats.roadId} onLocate={busy ? undefined : onLocate} />
        </div>
      ))}
    </details>
  );
}
