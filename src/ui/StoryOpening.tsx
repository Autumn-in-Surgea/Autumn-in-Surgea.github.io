import { useState } from "react";
import { ChevronDown, MapPinned } from "lucide-react";
import { TECHNOLOGIES } from "../game";
import type { GameState } from "../game/types";
import { getCampaignView } from "../game/story/campaign";
import { HEROES, HERO_IDS } from "../game/story/heroes";
import { getDistricts } from "./StoryControl";
import { HeroFace } from "./StoryHeroes";
import { StoryAtlas } from "./StoryAtlas";

export function StoryOpening({ game }: { game: GameState }) {
  const [expanded, setExpanded] = useState(false);
  const campaign = getCampaignView(game, 0);
  if (!campaign) return null;
  const player = game.players[0];
  const cities = game.cities.filter(city => city.owner === 0);
  const { summary, transport } = getDistricts(game, 0);
  const capital = cities.find(city => city.capitalOf === 0);
  const roster = HERO_IDS.filter(id => HEROES[id].nation === player.civilization);
  return (
    <section className="story-opening" aria-label="开局配置">
      <div>
        <header>
          <h3>{campaign.title}</h3>
          <span className="story-faces">
            {roster.map(id => <HeroFace id={id} key={id} />)}
          </span>
        </header>
        <div className="story-opening-columns">
          <div>
            <p>{campaign.intro}</p>
            <p className="story-status">{campaign.trait}</p>
          </div>
          <dl className="story-facts">
            <div><dt>首都</dt><dd>{capital?.name} · {capital?.level} 级</dd></div>
            <div><dt>辖区</dt><dd>{cities.length} 城 · {summary}</dd></div>
            <div><dt>交通</dt><dd>{transport}</dd></div>
            <div><dt>国库</dt><dd>{player.resources} 星</dd></div>
            <div><dt>和约</dt><dd>{player.peaceWith.map(id => game.players[id].name).join("、") || "无"}</dd></div>
            {game.options.mode === "score" && <div><dt>计分</dt><dd>五国同分开局</dd></div>}
          </dl>
        </div>
        <dl>
          <div><dt>人物</dt><dd>{roster.map(id => HEROES[id].name).join("、")}</dd></div>
          <div><dt>科技</dt><dd>{player.technologies.map(id => TECHNOLOGIES.find(tech => tech.id === id)?.name ?? id).join("、") || "无"}</dd></div>
        </dl>
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          <MapPinned size={16} aria-hidden="true" />地图预览 · {game.options.size} × {game.options.size} · {game.cities.length} 城
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      </div>
      <div data-expanded={expanded}>
        <StoryAtlas game={game} />
        <p>{game.options.size} × {game.options.size} · {game.cities.length} 城 · 全图视野</p>
      </div>
    </section>
  );
}
