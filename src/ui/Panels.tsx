import { useRef, useState } from "react";
import {
  ArrowRight,
  ChevronRight,
  ChevronDown,
  BookOpen,
  Check,
  LockKeyhole,
  Pause,
  Gem,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  TECHNOLOGIES,
  TECH_BY_ID,
  TECH_FACULTIES,
  techFaculty,
  isResearchConnected,
  getActiveUpkeep,
  getDeferredUpkeep,
  getUpcomingIncome,
  getPendingUpkeep,
  getSpendableStars,
  getTechCost,
  getUnitUpkeep,
  getScore,
  validateAction,
} from "../game";
import type { Action, GameState, TechDefinition } from "../game/types";
import { getHeroDiscount, getUnitRoleName } from "../game/story/heroes";
import { useGameStore } from "../store/gameStore";
import { AnimatedNumber } from "./AnimatedNumber";
import { Modal, Cost, ResourceIcon } from "./Common";
import { TechTreeViewport } from "./TechTreeViewport";
import { technologyLayout } from "./techLayout";
import { TechSeal } from "./TechSeal";
import { getNation } from "../nations/registry";
import { NationEmblem } from "./NationEmblem";
import "./research.css";
import "./accounts.css";

function UpkeepList({ game }: { game: GameState }) {
  const units = new Map<string, { count: number; fee: number }>();
  for (const unit of game.units) {
    if (unit.owner !== 0 || unit.upkeep || unit.deployedRound === game.round) continue;
    const fee = getUnitUpkeep(game, unit);
    if (!fee) continue;
    const name = getUnitRoleName(unit);
    const entry = units.get(name) ?? { count: 0, fee };
    entry.count++;
    units.set(name, entry);
  }
  return (
    <details className="account-forces">
      <summary><ChevronDown size={16} aria-hidden="true"/>部队明细</summary>
      <dl>{Array.from(units, ([name, { count, fee }]) => (
        <div key={name}><dt>{name} × {count}</dt><dd>−{count * fee}</dd></div>
      ))}</dl>
    </details>
  );
}

export function StarBudgetPanel({ game, busy, onClose, onCommand }: {
  game: GameState;
  busy: boolean;
  onClose: () => void;
  onCommand: (action: Action) => void;
}) {
  const player = game.players[0];
  const { total: income, cities, diplomacy, campaign, heroes, logging, forecast, grant, next } = getUpcomingIncome(game, 0);
  const upkeep = getActiveUpkeep(game, 0);
  const deferred = getDeferredUpkeep(game, 0);
  const pending = getPendingUpkeep(game, 0);
  const spendable = getSpendableStars(game, 0);
  const overspending = !!player.allowOverspend;
  const toggle: Action = { type: "SET_OVERSPEND", enabled: !overspending };
  const netIncome = income - upkeep;
  const recurringCampaign = campaign - forecast - grant;
  const projected = netIncome - logging - forecast - grant - pending - deferred;
  return (
    <Modal title="星星" onClose={onClose} menuSurface>
      <section className="account-ledger">
        <dl className="account-totals">
          <div><dt>星星余额</dt><dd><AnimatedNumber value={player.resources} /></dd></div>
          <div><dt>可支配星星</dt><dd><ResourceIcon size={24} /><AnimatedNumber value={spendable} /></dd></div>
          <div><dt>{next ? "预计净收入" : "当前净收入"}</dt><dd data-deficit={netIncome < 0}><AnimatedNumber value={netIncome} prefix={netIncome > 0 ? "+" : undefined} /></dd></div>
        </dl>
        <div className="account-book">
          <div>
            <dl className="star-budget">
              <div className="setting-row"><dt>{logging || next ? "下回合收入" : "每回合收入"}</dt><dd><AnimatedNumber value={income} prefix="+" /></dd></div>
              <div className="setting-row story-budget">
                <dt>税收</dt>
                <dd><AnimatedNumber value={cities} prefix="+" /></dd>
              </div>
              {logging > 0 && <div className="setting-row story-budget">
                <dt>伐木场 · 下回合</dt><dd><AnimatedNumber value={logging} prefix="+" /></dd>
              </div>}
              {diplomacy > 0 && <div className="setting-row story-budget">
                <dt>使馆</dt><dd><AnimatedNumber value={diplomacy} prefix="+" /></dd>
              </div>}
              {forecast > 0 && <div className="setting-row story-budget">
                <dt>听潮命中 · {next ? "下回合" : "本回合"}</dt><dd>+{forecast}</dd>
              </div>}
              {grant > 0 && <div className="setting-row story-budget">
                <dt>{player.civilization === "nosta" ? "换相储备" : player.civilization === "determia" ? "精密排程" : "颁历顺势"} · {next ? "下回合" : "本回合"}</dt><dd>+{grant}</dd>
              </div>}
              {recurringCampaign !== 0 && <div className="setting-row story-budget">
                <dt>{game.story ? "国情与事件" : "灵感浪潮"}</dt>
                <dd data-deficit={recurringCampaign < 0}><AnimatedNumber value={recurringCampaign} prefix={recurringCampaign > 0 ? "+" : undefined} /></dd>
              </div>}
              {heroes !== 0 && <div className="setting-row story-budget">
                <dt>人物</dt><dd><AnimatedNumber value={heroes} prefix={heroes > 0 ? "+" : undefined} /></dd>
              </div>}
            </dl>
            {game.options.quickMode === false && <>
              <dl className="star-budget">
                <div className="setting-row"><dt>本回合维护费</dt><dd><AnimatedNumber value={-upkeep} /></dd></div>
              </dl>
              {upkeep > 0 && <UpkeepList game={game} />}
            </>}
          </div>
          {game.options.quickMode === false && <div>
            <button type="button" className="setting-row" role="switch" aria-checked={overspending}
              aria-labelledby="overspend-label" aria-describedby="overspend-help"
              disabled={busy || game.currentPlayer !== 0 || !!validateAction(game, toggle)}
              onClick={() => onCommand(toggle)}>
              <Gem size={20} aria-hidden="true" />
              <span><strong id="overspend-label">超支</strong></span>
              <small id="overspend-help">允许动用维护费</small>
              <i className={`toggle ${overspending ? "on" : ""}`} aria-hidden="true" />
            </button>
            <section className="upkeep-forecast" aria-label="交付后收支预估">
              <dl className="star-budget">
                {deferred > 0 && <div className="setting-row">
                  <dt>新到部队 · 下回合起</dt><dd><AnimatedNumber value={-deferred} suffix=" 星/回合" /></dd>
                </div>}
                <div className="setting-row">
                  <dt>{pending < 0 ? "交付后节省维护费" : "交付后新增维护费"}</dt>
                  <dd><AnimatedNumber value={-pending} suffix=" 星/回合" /></dd>
                </div>
                <div className="setting-row">
                  <dt><strong>{logging || forecast || grant ? "交付后常态净收入" : "交付后净收入"}</strong></dt>
                  <dd data-deficit={projected < 0}>
                    <AnimatedNumber value={projected} prefix={projected > 0 ? "+" : undefined} suffix=" 星/回合" />
                  </dd>
                </div>
              </dl>
              <p>训练与改装完成的当回合免收维护费，从下回合起计费。{logging > 0 && "常态净收入已扣除临时伐木收入。"}{forecast > 0 && "听潮返款只计一次。"}{grant > 0 && "常态净收入不含潮相补助。"}</p>
              {projected < 0 && (
                <p className="upkeep-warning" role="status">
                  <TriangleAlert size={17} aria-hidden="true" />
                  <span>每回合赤字 <AnimatedNumber value={-projected} /> 星 · 欠费单位停用</span>
                </p>
              )}
            </section>
          </div>}
        </div>
      </section>
    </Modal>
  );
}

const chart = technologyLayout();
const researchNodes = Array.from(chart.points, ([id, point]) => ({
  tech: TECH_BY_ID.get(id)!, ...point,
}));
const facultyGroups = TECH_FACULTIES.map(faculty => ({
  ...faculty,
  members: TECHNOLOGIES.filter(tech => techFaculty(tech) === faculty.name)
    .sort((a, b) => a.tier - b.tier),
}));

export function TechPanel({
  game,
  onClose,
  onCommand,
}: {
  game: GameState;
  onClose: () => void;
  onCommand: (a: Action) => void;
}) {
  const player = game.players[0];
  const busy = useGameStore(state => state.busy || !!state.playbackStep || !!state.eventNotice);
  const nation = getNation(player.civilization);
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const inspected = inspectedId ? TECH_BY_ID.get(inspectedId) : undefined;
  const known = (tech: TechDefinition) => player.technologies.includes(tech.id);
  const researched = !!inspected && known(inspected);
  const discount = inspected && !researched ? getHeroDiscount(game, 0, inspected.tier) : 0;
  const connected = (tech: TechDefinition) => isResearchConnected(player, tech);
  const cannotResearch = !inspected || researched ? null
    : busy || game.currentPlayer !== 0 ? "等待本方行动"
    : validateAction(game, { type: "RESEARCH", techId: inspected.id });
  const parents = inspected?.prerequisites.map(id => TECH_BY_ID.get(id)!) ?? [];
  const prerequisites = parents.filter(t => !known(t)).map(t => t.name).join("＋");
  const locked = !!inspected && !researched && !connected(inspected);
  const hint = locked && prerequisites ? `先研究${prerequisites}` : cannotResearch;
  const canResearch = !!inspected && !researched && !locked && !cannotResearch;

  const route = new Set(inspected ? [inspected.id] : []);
  for (const id of route) {
    for (const parent of TECH_BY_ID.get(id)!.prerequisites) route.add(parent);
  }
  const faculty = inspected && (parents.length > 1
    ? parents.map(techFaculty).join(" × ")
    : techFaculty(inspected));
  const adjacent = inspected && [...parents, ...TECHNOLOGIES.filter(t => t.prerequisites.includes(inspected.id))];
  const jump = (id: string) => {
    const button = buttons.current.get(id);
    if (!button) return;
    button.focus({ preventScroll: true });
    button.scrollIntoView({ block: "nearest", inline: "nearest" });
    setInspectedId(id);
  };

  return (
    <Modal title="科技树" onClose={onClose} wide menuSurface>
      <TechTreeViewport treeSize={chart.size} minInitialScale={.76}
        description="选择科技查看详情，再按「研究」确认。" balance={<>
        <span className="resource-pill research-stars" title="可支配星星">
          <ResourceIcon />
          <AnimatedNumber value={getSpendableStars(game, 0)} />
        </span>
        <span className="research-total" title="已研究科技">
          <small>已研究</small><AnimatedNumber value={player.technologies.length} /> / {TECHNOLOGIES.length}
        </span>
      </>}>
        <svg
          viewBox="0 0 100 100"
          className="tech-connections"
          aria-hidden="true"
        >
          <g className="tech-rings" fill="none" stroke="currentColor">
            {chart.rings.map(radius => <circle key={radius} cx="50" cy="50" r={radius} />)}
            <circle cx="50" cy="50" r="46" strokeDasharray=".14 2.26855" strokeWidth="1.15" />
            <circle cx="50" cy="50" r="47" />
            <circle cx="50" cy="50" r="45" />
            {TECH_FACULTIES.map((_, i) =>
              <path key={i} d="M48.5 45 50 3 51.5 45Z" fill="currentColor" opacity=".24"
                transform={`rotate(${i * 360 / TECH_FACULTIES.length} 50 50)`} />)}
          </g>
          {researchNodes.map(({ tech, x, y }) =>
            (tech.prerequisites.length ? tech.prerequisites : [""]).map(parentId => {
              const from = chart.points.get(parentId) ?? { x: 50, y: 50 };
              return <line key={tech.id + "/" + parentId}
                x1={from.x} y1={from.y} x2={x} y2={y}
                className={known(tech) ? "complete" : undefined}
                data-selected={route.has(tech.id) || undefined} />;
            }))}
        </svg>
        <div className="tech-center research-center" style={{ borderColor: player.color }}>
          {nation && <NationEmblem nation={nation} />}
          <strong>{player.name}</strong>
          {!nation && <span>科技</span>}
        </div>
        {researchNodes.map(({ tech, x, y }) => {
          const done = known(tech);
          const ready = !done && connected(tech);
          const cost = ready ? getTechCost(game, 0, tech.id) : 0;
          const selected = inspectedId === tech.id;
          return (
            <button
              type="button"
              key={tech.id}
              data-tier={tech.tier}
              data-inactive={tech.inactive}
              ref={button => {
                if (button) buttons.current.set(tech.id, button);
                else buttons.current.delete(tech.id);
              }}
              className={`radial-tech research-node ${done ? "researched" : ready ? "researchable" : "locked"}`}
              style={{ left: `${x}%`, top: `${y}%` }}
              aria-pressed={selected}
              aria-controls={selected ? "tech-details" : undefined}
              aria-label={tech.name + (tech.tier === 1 ? "，" + techFaculty(tech) : "") +
                (tech.inactive ? "，暂不生效" : "") + (done ? "，已研究" : !ready ? "，未解锁" : `，${cost} 星`)}
              title={tech.inactive ? tech.name + " · 暂不生效" : undefined}
              onClick={() => jump(tech.id)}
            >
              <span className="research-medallion">
                <TechSeal id={tech.id}/>
                {tech.tier === 1 && <b>{techFaculty(tech)}</b>}
              </span>
              <strong>{tech.name}</strong>
              {tech.inactive && <span className="research-inactive" aria-hidden="true"><Pause size={12} fill="currentColor"/></span>}
              <span className="research-state">
                {done ? (
                  <Check size={15} />
                ) : !ready ? (
                  <LockKeyhole size={14} />
                ) : (
                  <Cost value={cost} />
                )}
              </span>
            </button>
          );
        })}
      </TechTreeViewport>
      <div className="tech-information research-information">
        <div className="research-index" hidden={!!inspected}>
          <h3>研究方向</h3>
          <div className="research-branches">
            {facultyGroups.map(({ name, root, members }) => {
              const next = members.find(t => !known(t) && connected(t)) ?? TECH_BY_ID.get(root)!;
              return <button type="button" key={root} onClick={() => jump(next.id)} title={next.name}>
                <TechSeal id={root} /><strong>{name}</strong>
                <small>{members.filter(known).length} / {members.length}</small>
                <ChevronRight size={16} aria-hidden="true" />
              </button>;
            })}
          </div>
          <div className="tech-legend">
            <span><i className="researched-dot" />已研究</span>
            <span><i className="researchable-dot" />可研究</span>
            <span><LockKeyhole size={12} />未解锁</span>
            <span><Pause size={12} fill="currentColor" />暂不生效</span>
          </div>
        </div>
        {inspected && (
          <section className="tech-details" id="tech-details" aria-labelledby="tech-details-title" aria-live="polite" aria-atomic="true">
            <div className="tech-details-copy" id="tech-details-copy" key={inspected.id}>
              <div className="research-symbol"><TechSeal id={inspected.id}/><span>{faculty} · 第{"一二三"[inspected.tier - 1]}级</span></div>
              <header>
                <h3 id="tech-details-title">{inspected.name}</h3>
                {inspected.inactive && <span className="research-preview">暂不生效</span>}
                {!researched && <Cost value={getTechCost(game, 0, inspected.id)} />}
              </header>
              <p className="tech-details-description">{inspected.description}</p>
              {(!!discount || hint) && <p className="tech-details-hint">
                {!!discount && <span>人物减免 {discount} 星</span>}
                {hint && <span>{hint}</span>}
              </p>}
            </div>
            <div className="research-links">
              {adjacent?.map(tech =>
                <button type="button" key={tech.id} onClick={() => jump(tech.id)}>
                  <TechSeal id={tech.id} />
                  <small>{tech.tier < inspected.tier ? "前置" : "后续"}</small>
                  <strong>{tech.name}</strong>
                  {known(tech) ? <Check size={15}/> : <ChevronRight size={16}/>}
                </button>)}
            </div>
            <button type="button" className="primary tech-research" aria-describedby="tech-details-copy"
              disabled={!canResearch}
              onKeyDown={event => {
                if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
              }}
              onClick={() => {
                if (!canResearch) return;
                // Keep keyboard focus inside the dialog as this button becomes disabled.
                buttons.current.get(inspected.id)?.focus({ preventScroll: true });
                onCommand({ type: "RESEARCH", techId: inspected.id });
              }}>
              {researched ? <><Check size={18} aria-hidden="true" />已研究</>
                : locked ? <><LockKeyhole size={16} aria-hidden="true" />未解锁</>
                : <><BookOpen size={18} aria-hidden="true" />研究</>}
            </button>
            <button type="button" className="tech-details-close" aria-label="关闭科技简介" onClick={() => {
              setInspectedId(null);
              buttons.current.get(inspected.id)?.focus({ preventScroll: true });
            }}><X size={18} aria-hidden="true" /></button>
          </section>
        )}
      </div>
    </Modal>
  );
}

export { DiplomacyPanel } from "./DiplomacyPanel";

export function ResultsPanel({
  game,
  onClose,
}: {
  game: GameState;
  onClose: () => void;
}) {
  const menu = useGameStore((s) => s.menu),
    win = game.winner === 0;
  const winner = game.winner === null ? null : game.players[game.winner];
  const crest = winner && getNation(winner.civilization);
  const ranking = game.players.map(player => ({ player, score: getScore(game, player.id) }))
    .sort((a, b) => b.score - a.score);
  return (
    <Modal
      title={win ? "胜利" : game.winner === null ? "对局结束" : "失败"}
      onClose={onClose}
      menuSurface
    >
      <div className="results-content">
        <header className="victor">
          {crest && <NationEmblem nation={crest}/>}
          <div>
            <small>{game.options.mode === "score" ? "计分模式" : "统治模式"}</small>
            <h3>{winner ? `${winner.name} 获胜` : "对局结算"}</h3>
          </div>
        </header>
        <div className="result-stats">
          <div>
            <strong><AnimatedNumber value={game.round} /></strong>
            <span>回合</span>
          </div>
          <div>
            <strong><AnimatedNumber value={getScore(game, 0)} /></strong>
            <span>分数</span>
          </div>
          <div>
            <strong><AnimatedNumber value={game.players[0].stats.kills} /></strong>
            <span>击败单位</span>
          </div>
        </div>
        <div className="ranking" aria-label="按分数排名">
          {ranking.map(({player: p, score}, i) => {
            const nation = getNation(p.civilization);
            return (
              <div key={p.id} data-own={p.id === 0}>
                <span><AnimatedNumber value={i + 1} /></span>
                {nation ? <NationEmblem nation={nation}/> : <i style={{ background: p.color }} />}
                <strong>
                  {p.name}
                  {p.id === 0 ? " · 你" : ""}
                </strong>
                <div className="rank-scale" aria-hidden="true">
                  <span style={{backgroundColor: p.color, width: `${100 * score / Math.max(ranking[0].score, 1)}%`}}/>
                </div>
                <span><AnimatedNumber value={score} /></span>
              </div>
            );
          })}
        </div>
        <footer>
          <button className="primary" onClick={menu}>
            返回主菜单
            <ArrowRight size={18} />
          </button>
          <button className="text-action" onClick={onClose}>
            返回棋盘
          </button>
        </footer>
      </div>
    </Modal>
  );
}
