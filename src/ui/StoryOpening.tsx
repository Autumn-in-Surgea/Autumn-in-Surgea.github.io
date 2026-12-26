import { useState } from "react";
import { ChevronDown, MapPinned } from "lucide-react";
import { getSpendableStars, TECHNOLOGIES } from "../game";
import type { GameState } from "../game/types";
import { getCampaignView } from "../game/story/campaign";
import { getHeroUnitName, HEROES, HERO_IDS } from "../game/story/heroes";
import { HeroFace } from "./StoryHeroes";
import { StoryAtlas } from "./StoryAtlas";
import "./story.css";
import "./story-sections.css";

export function StoryOpening({ game }: { game: GameState }) {
  const [expanded, setExpanded] = useState(false);
  const campaign = getCampaignView(game, 0);
  if (!campaign) return null;
  const player = game.players[0];
  const cities = game.cities.filter(city => city.owner === 0);
  const capital = cities.find(city => city.capitalOf === 0);
  const roster = HERO_IDS.filter(id => HEROES[id].nation === player.civilization);
  const units = game.units.filter(unit => unit.owner === 0 && unit.heroId);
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
            <div><dt>辖区</dt><dd>{cities.length} 城</dd></div>
            <div><dt>国库</dt><dd>{player.resources} 星
              {getSpendableStars(game, 0) < player.resources && <span className="opening-spendable">可用 {getSpendableStars(game, 0)}</span>}
            </dd></div>
            {player.peaceWith.length > 0 && <div><dt>和约</dt><dd>{player.peaceWith.map(id => game.players[id].name).join("、")}</dd></div>}
            {game.options.mode === "score" && <div><dt>计分</dt><dd>五国同分开局</dd></div>}
          </dl>
        </div>
        <dl>
          <div><dt>建议</dt><dd>{campaign.advice}</dd></div>
          <div><dt>人物</dt><dd>{units.map(getHeroUnitName).join("、")}</dd></div>
          {player.technologies.length > 0 && <div><dt>科技</dt><dd>{player.technologies.map(id => TECHNOLOGIES.find(tech => tech.id === id)?.name ?? id).join("、")}</dd></div>}
        </dl>
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          <MapPinned size={16} aria-hidden="true" />地图预览 · {game.options.size} × {game.options.size} · {game.cities.length} 城
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      </div>
      <div data-expanded={expanded}>
        <StoryAtlas game={game} />
        <p>地图全开 · 军情随视野更新</p>
      </div>
    </section>
  );
}
