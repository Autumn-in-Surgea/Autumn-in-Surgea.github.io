import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { ChevronRight, Eye, Footprints, Heart, LocateFixed, Sparkles } from "lucide-react";
import { getUnitSightTiles, isUnitVisible } from "../game";
import type { GameState, HeroId } from "../game/types";
import { findHeroUnit, getHeroSkill, getHeroStatus, getUnitRoleName, HEROES, HERO_IDS } from "../game/story/heroes";
import { keepsakes } from "../game/story/dispatches";
import { getNation } from "../nations/registry";
import { NationEmblem } from "./NationEmblem";
import { HeroPortrait } from "./HeroPortrait";
import "./story-heroes.css";

export function HeroFace({ id }: { id: HeroId }) {
  return <img className="story-face" src={`./portraits/${id}-face.webp`} alt="" draggable={false} />;
}

export type Locate = (tileId: number, unitId?: string) => void;

interface HeroTabs {
  game: GameState;
  id: HeroId;
  onChange: (next: HeroId) => void;
}

function HeroRoster({ game, id, onChange }: HeroTabs) {
  const list = useRef<HTMLDivElement>(null);
  const own = game.players[0].civilization;
  const roster = [...HERO_IDS].sort((a, b) => Number(HEROES[b].nation === own) - Number(HEROES[a].nation === own));
  useLayoutEffect(() => {
    const el = list.current!;
    const selected = el.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')!;
    if (el.scrollWidth > el.clientWidth)
      el.scrollLeft = selected.offsetLeft + (selected.offsetWidth - el.clientWidth) / 2;
    el.closest(".menu-page-scroll")?.scrollTo(0, 0);
  }, [id]);

  return (
    <div ref={list} className="story-roster" role="group" aria-label="选择人物"
      onKeyDown={event => {
        const step = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
        if (!step) return;
        event.preventDefault();
        const index = (roster.indexOf(id) + step + roster.length) % roster.length;
        onChange(roster[index]);
        list.current?.querySelectorAll("button")[index]?.focus({ preventScroll: true });
      }}>
      {roster.map(key => {
        const { name, nation } = HEROES[key];
        return (
          <button type="button" key={key} aria-pressed={id === key} aria-label={name} title={name}
            data-absent={nation === own && !findHeroUnit(game, key)}
            onClick={() => onChange(key)}>
            <HeroFace id={key} /><span>{name.split("·")[0]}</span>
          </button>
        );
      })}
    </div>
  );
}

export function StoryHeroes({ game, id, onChange, onLocate, busy }: HeroTabs & {
  onLocate: Locate;
  busy: boolean;
}) {
  const hero = HEROES[id];
  const found = findHeroUnit(game, id);
  const unit = found && isUnitVisible(game, found, 0) ? found : undefined;
  const partner = unit?.companionId && (unit.heroId === id ? unit.companionId : unit.heroId);
  const nation = getNation(hero.nation);
  const own = game.players[0].civilization === hero.nation;
  const skill = getHeroSkill(game, id);
  const current = unit?.owner === 0 ? getHeroStatus(game, unit, id) : "";
  return (
    <section className="hero-album" aria-label="人物册" style={{ "--hero-color": nation?.color } as CSSProperties}>
      <HeroRoster game={game} id={id} onChange={onChange} />
      <article className="story-profile" key={id}>
        <HeroPortrait id={id} number={HERO_IDS.indexOf(id) + 1} />
        <div className="story-profile-bio">
          <header>
            <div className="hero-nation">
              {nation && <NationEmblem nation={nation} />}
              {nation?.name}
              {unit && <span>· {getUnitRoleName(unit)}</span>}
            </div>
            <h3>{hero.name}</h3>
            <p>{hero.role}</p>
          </header>
          {unit && (
            <button className="hero-locate" type="button" disabled={busy}
              onClick={() => onLocate(unit.y * game.options.size + unit.x, unit.id)}>
              <LocateFixed size={18} aria-hidden="true" />定位兵人
            </button>
          )}
          {unit ? (
            <dl className="hero-metrics">
              <div><dt><Heart size={15} />生命</dt><dd>{unit.hp}<small> / {unit.maxHp}</small></dd></div>
              <div><dt><Eye size={16} />视野</dt><dd>{getUnitSightTiles(game, unit).length}<small> 格</small></dd></div>
              {own && <div><dt><Footprints size={15} />行动</dt>
                <dd>{unit.attacked ? "已行动" : unit.moved ? "已移动" : "待命"}</dd></div>}
            </dl>
          ) : <p className="hero-unknown">{own ? "已离场" : "情报未知"}</p>}
          <section className="hero-ability">
            <h4><Sparkles size={20} aria-hidden="true" />{skill.skill}</h4>
            <p>{skill.description}</p>
            {current && <strong>当前 · {current}</strong>}
          </section>
          {partner && <button type="button" className="hero-partner" onClick={() => onChange(partner)}>
            <HeroFace id={partner} />
            <span><strong>与{HEROES[partner].name}同行</strong><small>共享生命与行动</small></span>
            <ChevronRight size={19} aria-hidden="true" />
          </button>}
          <section className="hero-keepsake">
            <h4>{keepsakes[id].item}</h4>
            <p>{keepsakes[id].story}</p>
          </section>
          <p className="hero-perks">独立编制 · 免维护 · 免疫劝降</p>
        </div>
      </article>
    </section>
  );
}
