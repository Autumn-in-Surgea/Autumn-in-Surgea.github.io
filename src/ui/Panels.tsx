import { useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  LockKeyhole,
  Gem,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  TECHNOLOGIES,
  getActiveUpkeep,
  getDeferredUpkeep,
  getIncomeBreakdown,
  getPendingUpkeep,
  getSpendableStars,
  getTechCost,
  getScore,
  validateAction,
} from "../game";
import type { Action, GameState, TechDefinition } from "../game/types";
import { getHeroDiscount } from "../game/story/heroes";
import { useGameStore } from "../store/gameStore";
import { AnimatedNumber } from "./AnimatedNumber";
import { Modal, Cost, ResourceIcon } from "./Common";
import { TechTreeViewport } from "./TechTreeViewport";
import { getNation } from "../nations/registry";
import { NationEmblem } from "./NationEmblem";

export function StarBudgetPanel({ game, busy, onClose, onCommand }: {
  game: GameState;
  busy: boolean;
  onClose: () => void;
  onCommand: (action: Action) => void;
}) {
  const player = game.players[0];
  const { total: income, cities, diplomacy, campaign, heroes } = getIncomeBreakdown(game, 0);
  const upkeep = getActiveUpkeep(game, 0);
  const deferred = getDeferredUpkeep(game, 0);
  const pending = getPendingUpkeep(game, 0);
  const spendable = getSpendableStars(game, 0);
  const overspending = !!player.allowOverspend;
  const toggle: Action = { type: "SET_OVERSPEND", enabled: !overspending };
  const netIncome = income - upkeep;
  const projected = netIncome - pending - deferred;
  return (
    <Modal title="星星" onClose={onClose} menuSurface>
      <dl className="star-budget">
        <div className="setting-row"><dt>星星余额</dt><dd><AnimatedNumber value={player.resources} /></dd></div>
        <div className="setting-row"><dt>每回合收入</dt><dd><AnimatedNumber value={income} prefix="+" /></dd></div>
        <div className="setting-row story-budget">
          <dt>税收</dt>
          <dd><AnimatedNumber value={cities} prefix="+" /></dd>
        </div>
        {diplomacy > 0 && <div className="setting-row story-budget">
          <dt>使馆</dt><dd><AnimatedNumber value={diplomacy} prefix="+" /></dd>
        </div>}
        {campaign !== 0 && <div className="setting-row story-budget">
          <dt>国情与事件</dt>
          <dd data-deficit={campaign < 0}><AnimatedNumber value={campaign} prefix={campaign > 0 ? "+" : undefined} /></dd>
        </div>}
        {heroes !== 0 && <div className="setting-row story-budget">
          <dt>人物</dt><dd><AnimatedNumber value={heroes} prefix={heroes > 0 ? "+" : undefined} /></dd>
        </div>}
        {game.options.quickMode === false && (
          <div className="setting-row"><dt>本回合维护费</dt><dd><AnimatedNumber value={-upkeep} /></dd></div>
        )}
        <div className="setting-row"><dt>当前净收入</dt><dd data-deficit={netIncome < 0}><AnimatedNumber value={netIncome} prefix={netIncome > 0 ? "+" : undefined} /></dd></div>
        <div className="setting-row"><dt><strong>可支配星星</strong></dt><dd><strong><AnimatedNumber value={spendable} /></strong></dd></div>
      </dl>
      {game.options.quickMode === false && <>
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
              <dt><strong>交付后净收入</strong></dt>
              <dd data-deficit={projected < 0}>
                <AnimatedNumber value={projected} prefix={projected > 0 ? "+" : undefined} suffix=" 星/回合" />
              </dd>
            </div>
          </dl>
          <p>训练与改装完成的当回合免收维护费，从下回合起计费。</p>
          {projected < 0 && (
            <p className="upkeep-warning" role="status">
              <TriangleAlert size={17} aria-hidden="true" />
              <span>每回合赤字 <AnimatedNumber value={-projected} /> 星 · 欠费单位停用</span>
            </p>
          )}
        </section>
      </>}
    </Modal>
  );
}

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
  const inspectedButton = useRef<HTMLButtonElement>(null);
  const roots = TECHNOLOGIES.filter((t) => !t.prerequisites.length);
  const nodes: {
    tech: TechDefinition;
    x: number;
    y: number;
    parent?: string;
  }[] = [];
  const point = (angle: number, r: number) => ({
    x: 50 + Math.cos(angle) * r,
    y: 50 + Math.sin(angle) * r,
  });
  roots.forEach((root, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    nodes.push({ tech: root, ...point(angle, 16) });
    const branches = TECHNOLOGIES
      .filter(tech => tech.prerequisites.includes(root.id))
      .map((tech, index) => ({ tech, angle: angle + (index === 0 ? -0.29 : 0.29) }));
    for (const branch of branches)
      nodes.push({ tech: branch.tech, ...point(branch.angle, 30), parent: root.id });
    for (const branch of branches) {
      for (const leaf of TECHNOLOGIES.filter(tech => tech.prerequisites.includes(branch.tech.id))) {
        nodes.push({ tech: leaf, ...point(branch.angle, 43), parent: branch.tech.id });
      }
    }
  });
  const inspected = TECHNOLOGIES.find(tech => tech.id === inspectedId);
  const researched = !!inspected && player.technologies.includes(inspected.id);
  const discount = inspected && !researched ? getHeroDiscount(game, 0, inspected.tier) : 0;
  const connected = (tech: TechDefinition) => tech.tier === 1 ||
    tech.prerequisites.some(id => player.technologies.includes(id)) ||
    TECHNOLOGIES.some(child => child.prerequisites.includes(tech.id) && player.technologies.includes(child.id));
  const cannotResearch = !inspected || researched ? null
    : busy || game.currentPlayer !== 0 ? "等待本方行动"
    : validateAction(game, { type: "RESEARCH", techId: inspected.id });
  const prerequisites = inspected?.prerequisites
    .map(id => TECHNOLOGIES.find(tech => tech.id === id)?.name)
    .filter(Boolean)
    .join("、");
  const locked = !!inspected && !researched && !connected(inspected);
  const hint = locked && prerequisites ? `先研究${prerequisites}` : cannotResearch;
  const canResearch = !!inspected && !researched && !locked && !cannotResearch;

  return (
    <Modal title="科技树" onClose={onClose} wide menuSurface>
      <TechTreeViewport balance={<>
        <span className="resource-pill">
          <ResourceIcon />
          <AnimatedNumber value={getSpendableStars(game, 0)} />
        </span>
        <span>
          <AnimatedNumber value={player.technologies.length} /> / {TECHNOLOGIES.length}
        </span>
      </>}>
        <svg
          viewBox="0 0 100 100"
          className="tech-connections"
          aria-hidden="true"
        >
          <g className="tech-rings" fill="none" stroke="currentColor">
            {[16, 30, 43].map(radius => <circle key={radius} cx="50" cy="50" r={radius} />)}
            <circle cx="50" cy="50" r="46" strokeDasharray=".14 2.26855" strokeWidth="1.15" />
            <circle cx="50" cy="50" r="47" />
          </g>
          {nodes.map((n) => {
            const p = n.parent
              ? nodes.find((a) => a.tech.id === n.parent)
              : { x: 50, y: 50 };
            return (
              p && (
                <line
                  key={n.tech.id}
                  x1={p.x}
                  y1={p.y}
                  x2={n.x}
                  y2={n.y}
                  className={player.technologies.includes(n.tech.id) ? "complete" : undefined}
                  data-selected={inspectedId === n.tech.id || undefined}
                />
              )
            );
          })}
        </svg>
        <div className="tech-center" style={{ borderColor: player.color }}>
          {nation && <NationEmblem nation={nation} />}
          <strong>{player.name}</strong>
          {!nation && <span>科技</span>}
        </div>
        {nodes.map(({ tech, x, y }) => {
          const done = player.technologies.includes(tech.id);
          const ready = connected(tech);
          const selected = inspectedId === tech.id;
          return (
            <button
              type="button"
              key={tech.id}
              data-tier={tech.tier}
              className={`radial-tech ${done ? "researched" : ready ? "researchable" : "locked"}`}
              style={{ left: `${x}%`, top: `${y}%` }}
              aria-pressed={selected}
              aria-controls={selected ? "tech-details" : undefined}
              onClick={event => {
                inspectedButton.current = event.currentTarget;
                setInspectedId(tech.id);
              }}
            >
              <strong>{tech.name}</strong>
              <span>
                {done ? (
                  <Check size={15} />
                ) : !ready ? (
                  <LockKeyhole size={14} />
                ) : (
                  <Cost value={getTechCost(game, 0, tech.id)} />
                )}
              </span>
            </button>
          );
        })}
      </TechTreeViewport>
      <div className="tech-information">
        {inspected ? (
          <section className="tech-details" id="tech-details" aria-labelledby="tech-details-title" aria-live="polite" aria-atomic="true">
            <div className="tech-details-copy" id="tech-details-copy" key={inspected.id}>
              <header>
                <h3 id="tech-details-title">{inspected.name}</h3>
                {!researched && <Cost value={getTechCost(game, 0, inspected.id)} />}
              </header>
              <p className="tech-details-description">{inspected.description}</p>
              {(!!discount || hint) && <p className="tech-details-hint">
                {!!discount && <span>人物减免 {discount} 星</span>}
                {hint && <span>{hint}</span>}
              </p>}
            </div>
            <button type="button" className="primary tech-research" aria-describedby="tech-details-copy"
              disabled={!canResearch}
              onKeyDown={event => {
                if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
              }}
              onClick={() => {
                if (!canResearch) return;
                // Keep keyboard focus inside the dialog as this button becomes disabled.
                inspectedButton.current?.focus({ preventScroll: true });
                onCommand({ type: "RESEARCH", techId: inspected.id });
              }}>
              {researched ? <><Check size={18} aria-hidden="true" />已研究</>
                : locked ? <><LockKeyhole size={16} aria-hidden="true" />未解锁</>
                : <><BookOpen size={18} aria-hidden="true" />研究</>}
            </button>
            <button type="button" className="tech-details-close" aria-label="关闭科技简介" onClick={() => {
              setInspectedId(null);
              inspectedButton.current?.focus({ preventScroll: true });
            }}><X size={18} aria-hidden="true" /></button>
          </section>
        ) : (
          <div className="tech-legend">
            <span><i className="researched-dot" />已研究</span>
            <span><i className="researchable-dot" />可研究</span>
            <span><LockKeyhole size={12} />未解锁</span>
          </div>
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
  return (
    <Modal
      title={win ? "胜利" : game.winner === null ? "对局结束" : "失败"}
      onClose={onClose}
      menuSurface
    >
      <div className="results-content">
        <p>
          {game.winner !== null
            ? `${game.players[game.winner]?.name} 获胜`
            : ""}
        </p>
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
        <div className="ranking">
          {[...game.players]
            .sort((a, b) => getScore(game, b.id) - getScore(game, a.id))
            .map((p, i) => (
              <div key={p.id}>
                <span><AnimatedNumber value={i + 1} /></span>
                <i style={{ background: p.color }} />
                <strong>
                  {p.name}
                  {p.id === 0 ? " · 你" : ""}
                </strong>
                <span><AnimatedNumber value={getScore(game, p.id)} /></span>
              </div>
            ))}
        </div>
        <button className="primary full" onClick={menu}>
          返回主菜单
          <ArrowRight size={18} />
        </button>
        <button className="text-action" onClick={onClose}>
          返回棋盘
        </button>
      </div>
    </Modal>
  );
}
