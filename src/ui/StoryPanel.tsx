import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight, ChevronRight, Clock3, Flag, History, Landmark, MapPinned, ScrollText, UsersRound, Waves,
} from "lucide-react";
import { getScore, getSpendableStars, isAtPeace, validateAction } from "../game";
import { getCampaignView, type CampaignView as Chapter } from "../game/story/campaign";
import { HEROES, HERO_IDS } from "../game/story/heroes";
import type { Action, GameState, HeroId } from "../game/types";
import { getNation } from "../nations/registry";
import { Modal, ResourceIcon } from "./Common";
import { NationEmblem } from "./NationEmblem";
import { StoryAtlas } from "./StoryAtlas";
import { Districts } from "./StoryControl";
import { HeroFace, StoryHeroes, type Locate } from "./StoryHeroes";
import "./story.css";

const tabs = [
  { key: "task", label: "任务", Icon: ScrollText },
  { key: "world", label: "局势", Icon: MapPinned },
  { key: "heroes", label: "人物", Icon: UsersRound },
  { key: "history", label: "年表", Icon: History },
] as const;
type Tab = (typeof tabs)[number]["key"];
const stageName = (stage: number) => stage > 3 ? "终章已结" : `第${"一二三"[stage - 1]}章`;
const signed = (n: number) => n < 0 ? `−${-n}` : `+${n}`;

export function StoryTracker({ game, open }: { game: GameState; open: () => void }) {
  const view = useMemo(() => getCampaignView(game, 0), [game]);
  if (!view) return null;
  const ready = game.status === "playing" && view.choices.length > 0;
  const status = game.status === "finished" ? "已结束" : view.stage > 3 ? "已完结"
    : ready ? "待抉择" : view.target ? `${view.progress} / ${view.target}` : view.phase;
  return (
    <button className="story-tracker" type="button" onClick={open} aria-haspopup="dialog"
      title={`西陆纪事 (J) · ${view.objective}`} data-ready={ready}>
      {view.lead ? <HeroFace id={view.lead} /> : <ScrollText aria-hidden="true" />}
      <span>
        <small>故事 · {stageName(view.stage)}{view.deadline !== null && ` · 第${view.deadline}回合截止`}</small>
        <strong>{view.headline}</strong>
      </span>
      <b>{status}</b><ChevronRight aria-hidden="true" size={17} />
    </button>
  );
}

function WorldTide({ chapter }: { chapter: Chapter }) {
  return (
    <div className="story-tide">
      <Waves size={24} aria-hidden="true" />
      <div><strong>{chapter.phase}</strong><p>{chapter.world}</p></div>
    </div>
  );
}

interface PanelProps {
  game: GameState;
  busy: boolean;
  initialHero?: HeroId;
  onLocate: Locate;
  onCommand: (action: Action) => void;
  onClose: () => void;
}

function CurrentTask({ game, chapter, busy, onCommand, showHero }: Pick<PanelProps, "game" | "busy" | "onCommand"> & {
  chapter: Chapter;
  showHero: (id: HeroId) => void;
}) {
  const { lead, choices, history, progress, target, stage, deadline } = chapter;
  const finished = game.status === "finished";
  const previous = history.find(item => item.playerId === 0);
  return (
    <div className="story-task">
      <article>
        <header>
          <div>
            <span className="story-kicker">{chapter.title === chapter.headline ? game.players[0].name : chapter.title} · {stageName(stage)} · 第 {game.round} 回合</span>
            <h3>{chapter.headline}</h3>
          </div>
          {lead && (
            <button className="story-lead" type="button" onClick={() => showHero(lead)} title="查看人物">
              <HeroFace id={lead} /><span>{HEROES[lead].name}</span>
            </button>
          )}
        </header>
        <p className="story-description">{chapter.description}</p>
        <section className="story-objective">
          <header><Flag size={18} aria-hidden="true" /><strong>{stage > 3 ? "结局" : "本章目标"}</strong>
            {deadline !== null && !finished && <span data-due={deadline <= game.round}>
              <Clock3 size={15} aria-hidden="true" />{deadline <= game.round ? "本回合截止" : `第 ${deadline} 回合截止`}
            </span>}
          </header>
          <p>{chapter.objective}</p>
          {target > 0 && <div className="story-progress">
            <progress max={target} value={Math.max(0, Math.min(progress, target))} aria-label="任务进度" />
            {progress} / {target}
          </div>}
        </section>
        {choices.length > 0 && !finished && (
          <section className="story-choices" aria-label="故事抉择">
            <header><strong>做出抉择</strong><span>可支配 <ResourceIcon /> {getSpendableStars(game, 0)}</span></header>
            {choices.map(choice => {
              const action = { type: "STORY_CHOICE", choiceId: choice.id } as const;
              const reason = busy || game.currentPlayer !== 0 ? "等待己方回合" : validateAction(game, action);
              return (
                <button key={choice.id} type="button" disabled={!!reason} onClick={() => onCommand(action)}>
                  <strong>{choice.label}</strong>
                  <span>{choice.effect}</span>
                  {reason ? <em>{reason}</em> : <ArrowRight size={21} aria-hidden="true" />}
                </button>
              );
            })}
          </section>
        )}
      </article>
      <aside>
        <WorldTide chapter={chapter} />
        <section>
          <h4><Landmark size={18} aria-hidden="true" />{game.players[0].name} · 国情</h4>
          <p>{chapter.trait}</p>
          <strong className="story-status" data-negative={chapter.income < 0}>
            当前收入修正 {signed(chapter.income)} 星 / 回合
          </strong>
          {chapter.breakdown.length > 1 && <small>{chapter.breakdown.join(" · ")}</small>}
        </section>
        {previous && <section role="status">
          <h4><History size={18} aria-hidden="true" />第 {previous.round} 回合 · 本国纪要</h4>
          <p>{previous.text}</p>
        </section>}
      </aside>
    </div>
  );
}

function World({ game, chapter, busy, onLocate }: Pick<PanelProps, "game" | "busy" | "onLocate"> & { chapter: Chapter }) {
  return (
    <div className="story-world">
      <div>
        <WorldTide chapter={chapter} />
        <StoryAtlas game={game} />
        <p className="story-score">控制度 30 至 59 时税收减半，低于 30 时城主无法收税。敌军深入辖区可能截走税款，棋盘上城名旁的小旗标明受益国。</p>
        <p className="story-score">每轮结束时更新控制度。修路连通首都、驻军守城、驱逐入境部队有助于恢复控制。</p>
        <p className="story-score">五国以相同分数开局。当前分差来自开局后的行动与事件。</p>
      </div>
      <div>
        {game.players.map(player => {
          const nation = getNation(player.civilization);
          const view = getCampaignView(game, player.id);
          const capital = game.cities.find(city => city.capitalOf === player.id);
          const cities = game.cities.filter(city => city.owner === player.id);
          if (!nation || !view) return null;
          return (
            <section key={player.id} className="story-nation">
              <header>
                <NationEmblem nation={nation} />
                <h3>{player.name}</h3>
                <span>{player.eliminated ? "已出局" : player.id === 0 ? "本国"
                  : isAtPeace(game, 0, player.id) ? "和平" : "无和约"} · {cities.length} 城</span>
                {capital && <button type="button" disabled={busy} aria-label={`定位${capital.name}`}
                  onClick={() => onLocate(capital.y * game.options.size + capital.x)}>
                  <MapPinned size={16} aria-hidden="true" />{capital.name}
                </button>}
              </header>
              {!player.eliminated && <>
                <p>{stageName(view.stage)} · {view.headline}</p>
                <span>{view.trait}</span>
                <div className="story-status" data-negative={view.income < 0}>
                  收入修正 {signed(view.income)} 星 / 回合 · {getScore(game, player.id)} 分
                </div>
                <Districts game={game} owner={player.id} busy={busy} onLocate={onLocate} />
              </>}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function Timeline({ game, chapter }: { game: GameState; chapter: Chapter }) {
  if (!chapter.history.length) return <p>五国的抉择与潮汐变动将在这里记录。</p>;
  return (
    <ol className="story-history">
      {chapter.history.map(({ playerId, text, round }, i) => {
        const player = playerId === null ? null : game.players[playerId];
        const nation = player && getNation(player.civilization);
        return (
          <li key={chapter.history.length - i} data-local={playerId === 0}>
            <span>{chapter.history[i - 1]?.round !== round && `第 ${round} 回合`}</span>
            {nation ? <NationEmblem nation={nation} /> : <Waves aria-hidden="true" />}
            <div><strong>{player?.name ?? "世界潮汐"}</strong><p>{text}</p></div>
          </li>
        );
      })}
    </ol>
  );
}

export function StoryPanel(props: PanelProps) {
  const { game, initialHero, onClose } = props;
  const [tab, setTab] = useState<Tab>(initialHero ? "heroes" : "task");
  const [hero, setHero] = useState<HeroId>(() => initialHero ??
    HERO_IDS.find(id => HEROES[id].nation === game.players[0].civilization) ?? HERO_IDS[0]);
  const chapter = useMemo(() => getCampaignView(game, 0), [game]);
  const nav = useRef<HTMLElement>(null);
  const stage = tab === "task" ? chapter?.stage : null;
  useLayoutEffect(() => {
    nav.current?.closest(".menu-page-scroll")?.scrollTo(0, 0);
    // A choice removes its own button. Keep Escape and Tab inside the page.
    if (document.activeElement === document.body)
      nav.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus({ preventScroll: true });
  }, [tab, stage]);
  if (!chapter) return null;
  return (
    <Modal title="西陆纪事" wide menuSurface onClose={onClose}>
      <nav className="story-tabs" ref={nav} aria-label="西陆纪事">
        {tabs.map(({ key, label, Icon }) => (
          <button type="button" key={key} aria-pressed={key === tab} onClick={() => setTab(key)}>
            <Icon size={19} aria-hidden="true" />{label}
          </button>
        ))}
      </nav>
      <div className="story-content">
        {tab === "task" && <CurrentTask {...props} chapter={chapter}
          showHero={id => { setHero(id); setTab("heroes"); }} />}
        {tab === "world" && <World {...props} chapter={chapter} />}
        {tab === "heroes" && <StoryHeroes {...props} id={hero} onChange={setHero} />}
        {tab === "history" && <Timeline game={game} chapter={chapter} />}
      </div>
    </Modal>
  );
}
