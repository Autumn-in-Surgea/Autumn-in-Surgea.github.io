import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight, BookOpen, ChevronDown, ChevronRight, Clock3, Flag, History, Landmark, MapPinned, ScrollText, UsersRound, Waves,
} from "lucide-react";
import { getScore, getSpendableStars, diplomaticStatus, validateAction } from "../game";
import { getCampaignView, type CampaignView as Chapter } from "../game/story/campaign";
import { getDossier, worldBulletin, type Dispatch } from "../game/story/dispatches";
import { HEROES, HERO_IDS } from "../game/story/heroes";
import { roadCuts } from "../game/story/roadCuts";
import type { Action, GameState, HeroId } from "../game/types";
import { getNation } from "../nations/registry";
import { Modal, ResourceIcon } from "./Common";
import { NationEmblem } from "./NationEmblem";
import { StoryAtlas } from "./StoryAtlas";
import { Districts } from "./StoryCities";
import { HeroFace, StoryHeroes, type Locate } from "./StoryHeroes";
import "./story.css";
import "./story-sections.css";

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
      aria-label={`西陆纪事 · ${view.headline} · ${status}`}
      title={`西陆纪事 (J) · ${view.objective}`} data-ready={ready}>
      {view.lead ? <HeroFace id={view.lead} /> : <ScrollText aria-hidden="true" />}
      <span className="story-event-label">事件</span>
      <span className="story-tracker-text">
        <small>故事 · {stageName(view.stage)}{view.deadline !== null && ` · 第${view.deadline}回合截止`}</small>
        <strong>{view.headline}</strong>
      </span>
      <b>{status}</b><ChevronRight aria-hidden="true" size={17} />
    </button>
  );
}

function WorldTide({ chapter, currentOnly = false }: { chapter: Chapter; currentOnly?: boolean }) {
  const { phase, phaseEffect, poll } = chapter;
  return (
    <div className="story-tide">
      <Waves size={24} aria-hidden="true" />
      <div>
        <strong>{phase}</strong>
        {phaseEffect && <p>{phaseEffect}</p>}
        {poll && <div className="story-poll">
          <strong>第 {poll.round} 回合结算</strong>
          <p>{poll.status}</p>
          {poll.detail && <p>{poll.detail}</p>}
          {!currentOnly && <p className="story-poll-effect">{poll.effect}</p>}
        </div>}
      </div>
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

function testimony(game: GameState) {
  const nation = getNation(game.players[0].civilization);
  return nation && game.story ? getDossier(game.story, nation.id, 0) : [];
}

function Transcript({ page, showHero }: { page: Dispatch; showHero?: (id: HeroId) => void }) {
  return (
    <div className="story-transcript">
      <p>{page.scene}</p>
      {page.lines.map(([id, line], i) => <div key={i}>
        {showHero ? <button type="button" onClick={() => showHero(id)} aria-label={`查看人物 ${HEROES[id].name}`}>
          <HeroFace id={id} /></button> : <HeroFace id={id} />}
        <p><b>{HEROES[id].name}</b>{line}</p>
      </div>)}
    </div>
  );
}

function CurrentTask({ game, chapter, busy, onCommand, showHero }: Pick<PanelProps, "game" | "busy" | "onCommand"> & {
  chapter: Chapter;
  showHero: (id: HeroId) => void;
}) {
  const { lead, choices, history, progress, target, stage, deadline, task } = chapter;
  const finished = game.status === "finished";
  const page = testimony(game).at(-1);
  const previous = history.find(item => item.playerId === 0);
  return (
    <div className="story-task">
      <article>
        <header>
          <div>
            <span className="story-kicker">{chapter.title === chapter.headline ? game.players[0].name : chapter.title} · {stageName(stage)} · 第 {game.round} 回合{chapter.overdue && " · 前案逾期"}</span>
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
          {task && <dl className="story-facts">
            <div><dt>当前</dt><dd>净增 {task.gain}</dd></div>
            <div><dt>协查</dt><dd>{task.assistance}</dd></div>
            {task.votingRound && <div><dt>表决</dt><dd>第 {task.votingRound} 回合开放</dd></div>}
            {(task.measure === "works" || task.relief?.measure === "works") &&
              <div><dt>设施</dt><dd>按表决时的数量计算。伐木场采完即撤，不再计入。</dd></div>}
          </dl>}
          {task?.relief && <div className="story-relief">
            <strong>应急替代 · {task.relief.objective}</strong>
            <p>{task.relief.description}</p>
            <p>当前净增 {task.relief.gain} / {task.relief.target}</p>
          </div>}
          {target > 0 && <div className="story-progress">
            <progress max={target} value={Math.max(0, Math.min(progress, target))} aria-label="任务进度" />
            {progress} / {target}
          </div>}
        </section>
        {page && <details key={stage} className="dispatch" open>
          <summary><BookOpen size={17} aria-hidden="true" />{page.place}
            <small>白鹭号手记</small><ChevronDown size={15} aria-hidden="true" />
          </summary>
          <Transcript page={page} showHero={showHero} />
        </details>}
      </article>
      <aside>
        {choices.length > 0 && !finished && (
          <section className="story-choices" aria-label="故事抉择">
            <header><strong>议案</strong><span>可支配 <ResourceIcon /> {getSpendableStars(game, 0)}</span></header>
            {choices.map(choice => {
              const action = { type: "STORY_CHOICE", choiceId: choice.id } as const;
              const reason = busy || game.currentPlayer !== 0 ? "等待己方回合" : validateAction(game, action);
              return (
                <button key={choice.id} type="button" disabled={!!reason} onClick={() => onCommand(action)}>
                  <strong>{choice.label}</strong>
                  <span><b>效果</b>{choice.effect}</span>
                  {choice.next && <span><b>下章</b>{choice.next}</span>}
                  {reason ? <em>{reason}</em> : <ArrowRight size={21} aria-hidden="true" />}
                </button>
              );
            })}
          </section>
        )}
        <WorldTide chapter={chapter} />
        <section>
          <h4><Landmark size={18} aria-hidden="true" />{game.players[0].name} · 国情</h4>
          <p>{chapter.trait}</p>
          <strong className="story-status" data-negative={chapter.income < 0}>收入修正 {signed(chapter.income)} 星 / 回合</strong>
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
  const cuts = useMemo(() => roadCuts(game), [game]);
  return (
    <div className="story-world">
      <div>
        <WorldTide chapter={chapter} currentOnly />
        <StoryAtlas game={game} onLocate={busy ? undefined : onLocate} />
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
                  : diplomaticStatus(game, 0, player.id)} · {cities.length} 城</span>
                {capital && <button type="button" disabled={busy} aria-label={`定位${capital.name}`}
                  onClick={() => onLocate(capital.y * game.options.size + capital.x)}>
                  <MapPinned size={16} aria-hidden="true" />{capital.name}
                </button>}
              </header>
              {!player.eliminated && <>
                <p>{stageName(view.stage)} · {view.headline}</p>
                <div className="story-status" data-negative={view.income < 0}>
                  收入修正 {signed(view.income)} 星 / 回合 · {getScore(game, player.id)} 分
                </div>
                <Districts game={game} owner={player.id} cuts={cuts} busy={busy} onLocate={onLocate} />
              </>}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function Timeline({ game, chapter }: { game: GameState; chapter: Chapter }) {
  const pages = testimony(game);
  return (
    <div className="story-archive">
      <section aria-label="白鹭号手记">
        <h3>白鹭号手记</h3>
        {pages.map((page, i) => <details className="dispatch" key={i} open={!chapter.history.length}>
          <summary>{stageName(i + 1)} · {page.place} <ChevronDown size={15} aria-hidden="true" /></summary>
          <Transcript page={page} />
        </details>)}
      </section>
      <ol className="story-history">
      {chapter.history.map(({ playerId, text, round, bulletin }, i) => {
        const player = playerId === null ? null : game.players[playerId];
        const nation = player && getNation(player.civilization);
        return (
          <li key={chapter.history.length - i} data-local={playerId === 0}>
            <span>{chapter.history[i - 1]?.round !== round && `第 ${round} 回合`}</span>
            {nation ? <NationEmblem nation={nation} /> : <Waves aria-hidden="true" />}
            <div><strong>{player?.name ?? "世界潮汐"}</strong><p>{text}</p>
              {bulletin !== undefined && game.story && <p className="history-bulletin">{worldBulletin(game.story, bulletin)}</p>}
            </div>
          </li>
        );
      })}
      </ol>
    </div>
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
      <nav className="story-tabs" ref={nav} aria-label="西陆纪事"
        onKeyDown={event => {
          const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
          if (!step) return;
          event.preventDefault();
          const index = (tabs.findIndex(item => item.key === tab) + step + tabs.length) % tabs.length;
          setTab(tabs[index].key);
          nav.current?.querySelectorAll("button")[index]?.focus({ preventScroll: true });
        }}>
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
