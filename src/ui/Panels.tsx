import { useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  LockKeyhole,
  Volume2,
  Activity,
  FastForward,
  HelpCircle,
  Home,
  ScanLine,
  Building2,
  Gem,
  Palette,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  TECHNOLOGIES,
  getActiveUpkeep,
  getIncome,
  getPendingUpkeep,
  getSpendableStars,
  getTechCost,
  getScore,
  validateAction,
  getEmbassyCost,
} from "../game";
import type { Action, GameState, TechDefinition } from "../game/types";
import { getCampaignView } from "../game/story/campaign";
import { getCityControl, getDivertedIncome } from "../game/story/control";
import { getDistricts } from "./StoryControl";
import { getHeroDiscount, getHeroIncome } from "../game/story/heroes";
import { useGameStore } from "../store/gameStore";
import { AnimatedNumber } from "./AnimatedNumber";
import { Modal, Cost, ResourceIcon } from "./Common";
import { TechTreeViewport } from "./TechTreeViewport";
import { scenarioLabels } from "./Menu";
import { getNation } from "../nations/registry";
import { NationEmblem } from "./NationEmblem";
import { PwaControls } from "../pwa/PwaControls";

export function StarBudgetPanel({ game, busy, onClose, onCommand }: {
  game: GameState;
  busy: boolean;
  onClose: () => void;
  onCommand: (action: Action) => void;
}) {
  const player = game.players[0];
  const income = getIncome(game, 0);
  const campaign = getCampaignView(game, 0);
  const districts = campaign && getDistricts(game, 0);
  const diverted = campaign ? getDivertedIncome(game, 0) : 0;
  const sources = diverted > 0 ? game.cities.flatMap(city => {
    const control = getCityControl(game, city);
    return control?.recipient === 0 && control.tax > 0 ? [`${city.name} +${control.tax}`] : [];
  }) : [];
  const heroIncome = getHeroIncome(game, 0);
  const upkeep = getActiveUpkeep(game, 0);
  const pending = getPendingUpkeep(game, 0);
  const spendable = getSpendableStars(game, 0);
  const overspending = !!player.allowOverspend;
  const toggle: Action = { type: "SET_OVERSPEND", enabled: !overspending };
  const netIncome = income - upkeep;
  const projected = netIncome - pending;
  return (
    <Modal title="星星" onClose={onClose} menuSurface>
      <dl className="star-budget">
        <div className="setting-row"><dt>星星余额</dt><dd><AnimatedNumber value={player.resources} /></dd></div>
        <div className="setting-row"><dt>每回合收入</dt><dd><AnimatedNumber value={income} prefix="+" /></dd></div>
        {campaign && districts && <>
          <div className="setting-row story-budget">
            <dt>其中 · 城市实收
              <small>{districts.isolated + districts.unsettled === 0 ? "全境稳固。" :
                  `${districts.isolated} 城失联，${districts.unsettled} 城动摇。`}
                {districts.loss > 0 && `少收 ${districts.loss} 星${districts.seized > 0 ? `，其中敌国截走 ${districts.seized} 星` : ""}。`}
              </small>
            </dt>
            <dd><AnimatedNumber value={districts.income} prefix="+" /></dd>
          </div>
          <div className="setting-row story-budget">
            <dt>其中 · 截取敌国税款{sources.length > 0 && <small>{sources.join("、")}</small>}</dt>
            <dd><AnimatedNumber value={diverted} prefix={diverted ? "+" : undefined} /></dd>
          </div>
          <div className="setting-row story-budget">
            <dt>其中 · 国情与事件<small>{campaign.breakdown.join("、")}</small></dt>
            <dd data-deficit={campaign.income < 0}><AnimatedNumber value={campaign.income} prefix={campaign.income > 0 ? "+" : undefined} /></dd>
          </div>
          <div className="setting-row story-budget">
            <dt>其中 · 人物能力</dt>
            <dd><AnimatedNumber value={heroIncome} prefix={heroIncome ? "+" : undefined} /></dd>
          </div>
        </>}
        {game.options.quickMode === false && (
          <div className="setting-row"><dt>现役维护费</dt><dd><AnimatedNumber value={-upkeep} /></dd></div>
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
            <div className="setting-row">
              <dt>训练与改装新增维护费</dt>
              <dd><AnimatedNumber value={-pending} suffix=" 星/回合" /></dd>
            </div>
            <div className="setting-row">
              <dt><strong>全部交付后预计净收入</strong></dt>
              <dd data-deficit={projected < 0}>
                <AnimatedNumber value={projected} prefix={projected > 0 ? "+" : undefined} suffix=" 星/回合" />
              </dd>
            </div>
          </dl>
          <p>按当前收入估算。交付前不扣新增维护费。</p>
          {projected < 0 && (
            <p className="upkeep-warning" role="status">
              <TriangleAlert size={17} aria-hidden="true" />
              <span>预计每回合赤字 <AnimatedNumber value={-projected} /> 星。回合结束时，付不起维护费的单位将停用。</span>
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

export function DiplomacyPanel({
  game,
  onClose,
  onCommand,
}: {
  game: GameState;
  onClose: () => void;
  onCommand: (a: Action) => void;
}) {
  const player = game.players[0];
  const others = game.players.filter(
    (p) => p.id !== 0 && player.metPlayers.includes(p.id),
  );
  const button = (action: Action, label: string, cost?: number) => {
    const reason = validateAction(game, action);
    return (
      <button
        className="secondary"
        disabled={!!reason || game.currentPlayer !== 0}
        title={reason || label}
        onClick={() => onCommand(action)}
      >
        {label}
        {cost !== undefined && <Cost value={cost} />}
      </button>
    );
  };
  return (
    <Modal title="外交" onClose={onClose} menuSurface>
      <div className="diplomacy-body">
        {others.length ? (
          others.map((p) => {
            const nation = getNation(p.civilization);
            return (
              <article className="diplomacy-row" key={p.id}>
                <header>
                  {nation ? <NationEmblem nation={nation} /> : <i style={{ background: p.color }} />}
                  <h3 className="nation-name">
                    {p.name}
                    {nation && <small lang="en">{nation.english}</small>}
                  </h3>
                  <span>
                    {p.eliminated
                      ? "已消灭"
                      : player.peaceWith.includes(p.id)
                        ? "和平"
                        : "战争"}
                  </span>
                </header>
                {!p.eliminated && (
                  <div>
                    {player.peaceWith.includes(p.id)
                      ? button(
                          { type: "BREAK_PEACE", targetPlayer: p.id },
                          "解除和平",
                        )
                      : button(
                          { type: "PEACE", targetPlayer: p.id },
                          player.peaceOffers.includes(p.id)
                            ? "接受和平"
                            : p.peaceOffers.includes(0)
                              ? "已提议和平"
                              : "提议和平",
                        )}
                    {player.embassies.includes(p.id) ? (
                      <span className="embassy-label">
                        <Building2 size={15} />
                        已建大使馆
                      </span>
                    ) : (
                      button(
                        { type: "EMBASSY", targetPlayer: p.id },
                        "大使馆",
                        getEmbassyCost(game, 0),
                      )
                    )}
                  </div>
                )}
              </article>
            );
          })
        ) : (
          <p>尚未发现其他阵营。</p>
        )}
      </div>
    </Modal>
  );
}

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const { game, screen, settings, updateSettings, save, menu, busy, playbackStep, eventNotice, resetCamera } =
    useGameStore();
  return (
    <Modal title="设置" onClose={onClose} menuSurface>
      <div className="settings-body">
        <PwaControls canUpdate={!busy && !playbackStep && !eventNotice} beforeUpdate={save} />
        <div className="setting-row menu-theme-setting">
          <Palette size={20} aria-hidden="true" />
          <span><strong id="menu-theme-label">界面主题</strong></span>
          <div className="menu-theme-options" role="group" aria-labelledby="menu-theme-label">
            {([
              ["system", "跟随系统"],
              ["light", "浅色"],
              ["dark", "深色"],
            ] as const).map(([menuTheme, label]) => (
              <button type="button" key={menuTheme}
                aria-pressed={settings.menuTheme === menuTheme}
                onClick={() => updateSettings({ menuTheme })}
              >{label}</button>
            ))}
          </div>
        </div>
        {(
          [
            { key: "showResources", icon: Gem, title: "资源显示" },
            { key: "sound", icon: Volume2, title: "音效" },
            { key: "reducedMotion", icon: Activity, title: "减少动画" },
            { key: "storyBriefing", icon: FastForward, title: "精简对手回放" },
            { key: "showHints", icon: HelpCircle, title: "操作提示" },
          ] as const
        ).map(({ key, icon: Icon, title }) => (
          <button
            key={key}
            className="setting-row"
            role="switch"
            aria-label={title}
            aria-describedby={key === "storyBriefing" ? "story-briefing-help" : undefined}
            aria-checked={settings[key]}
            onClick={() => updateSettings({ [key]: !settings[key] })}
          >
            <Icon size={20} aria-hidden="true" />
            <span>
              <strong>{title}</strong>
              {key === "storyBriefing" && (
                <small id="story-briefing-help">仅在故事模式中生效。只回放影响我方的对手行动。</small>
              )}
            </span>
            <i className={`toggle ${settings[key] ? "on" : ""}`} aria-hidden="true" />
          </button>
        ))}
        <label className="setting-row">
          <Building2 size={20} aria-hidden="true" />
          <span><strong id="city-details-label">详细信息</strong></span>
          <select
            aria-labelledby="city-details-label"
            value={settings.cityDetails}
            onChange={(e) => updateSettings({ cityDetails: e.target.value === "panel" ? "panel" : "map" })}
          >
            <option value="map">地图标签</option>
            <option value="panel">选择面板</option>
          </select>
        </label>
        {game && (
          <>
            <div className="settings-game">
              <span>{scenarioLabels[game.options.scenario]}</span>
              <code>{game.options.seed}</code>
              <span>
                {game.options.size} × {game.options.size} ·{" "}
                {game.options.mode === "conquest" ? "统治" : "完美"}
              </span>
            </div>
            <button
              className="secondary full"
              onClick={() => {
                menu();
                onClose();
              }}
            >
              <Home size={17} />
              返回主菜单
            </button>
            {screen === "game" && (
              <button
                className="text-action"
                onClick={() => {
                  resetCamera();
                  onClose();
                }}
              >
                <ScanLine size={16} />
                重置视角
              </button>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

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
