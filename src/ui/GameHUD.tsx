import { useLayoutEffect, useMemo, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { ArrowUp, Compass, FastForward, Settings, X } from "lucide-react";
import { getActiveUpkeep, getUpcomingIncome, getScore, getSpendableStars } from "../game";
import type { Action, GameState, HeroId, Unit } from "../game/types";
import { getNation } from "../nations/registry";
import { NationEmblem } from "./NationEmblem";
import { useGameStore } from "../store/gameStore";
import { Cap, Citadel, CompassDial, Cup, Dispatch, FieldBook, ReturnArrow, Telescope, TurnCheck } from "./BoardInsignia";
import { AnimatedNumber } from "./AnimatedNumber";
import { ResourceIcon } from "./Common";
import { HudAction, SelectionControls } from "./SelectionControls";
import { StoryTracker } from "./StoryPanel";
import { TideSwitch, TideTracker } from "./Tides";
import "../styles/game-hud.css";

interface Props {
  fastReplay?: boolean;
  onToggleReplay?: () => void;
  selectionRequest: number;
  openTraining?: boolean;
  selectedUnit?: Unit;
  upgradePending: boolean;
  game: GameState;
  onCommand: (action: Action) => void;
  onTech: () => void;
  onDiplomacy: () => void;
  onSettings: () => void;
  onStars: () => void;
  onTides?: () => void;
  tideFilter?: boolean;
  onToggleTideFilter?: () => void;
  onStory: (hero?: HeroId) => void;
  onNextUnit: () => void;
  hasDestinations: boolean;
  target: string | null;
}

export function GameHUD({
  selectionRequest, openTraining, selectedUnit, upgradePending, game, onCommand, onTech, onDiplomacy,
  onSettings, onStars, onStory, onNextUnit, hasDestinations, target, fastReplay, onToggleReplay,
  onTides, tideFilter = true, onToggleTideFilter,
}: Props) {
  const {
    selectedTile, busy, playbackStep, eventNotice, aiError,
    advanceAI, select, showHints, showVision, updateSettings, notice, setNotice, canUndo, undo,
  } = useGameStore(useShallow(state => ({
    selectedTile: state.selectedTile,
    busy: state.busy,
    playbackStep: state.playbackStep,
    eventNotice: state.eventNotice,
    aiError: state.aiError,
    advanceAI: state.advanceAI,
    select: state.select,
    showHints: state.settings.showHints,
    showVision: state.settings.showVision,
    canUndo: state.canUndo,
    undo: state.undo,
    updateSettings: state.updateSettings,
    notice: state.notice,
    setNotice: state.setNotice,
  })));

  const nation = getNation(game.players[0].civilization);
  const resetCamera = useGameStore(state => state.resetCamera);
  const currentSelection = useMemo(() => {
    if (selectedTile === null) return null;
    const cityId = game.tiles[selectedTile]?.cityId;
    return {
      game, tileId: selectedTile, request: selectionRequest,
      unit: selectedUnit,
      city: cityId ? game.cities.find(city => city.id === cityId) : undefined,
      target: target === null ? undefined : game.units.find(unit => unit.id === target),
    };
  }, [game, selectedTile, selectedUnit, selectionRequest, target]);
  // Keep the outgoing snapshot through the CSS exit, with native input disabled immediately.
  const lastSelection = useRef(currentSelection);
  useLayoutEffect(() => {
    if (currentSelection) lastSelection.current = currentSelection;
  }, [currentSelection]);
  const selection = currentSelection ?? (lastSelection.current?.game === game ? lastSelection.current : null);
  const active = currentSelection !== null;
  const { netIncome, spendable, cities, units, score } = useMemo(() => ({
    netIncome: getUpcomingIncome(game, 0).total - getActiveUpkeep(game, 0),
    spendable: getSpendableStars(game, 0),
    cities: game.cities.filter(city => city.owner === 0).length,
    units: game.units.filter(unit => unit.owner === 0).length,
    score: getScore(game, 0),
  }), [game]);
  const locked = busy || !!playbackStep || !!eventNotice;
  const canEndTurn = !locked && game.status === "playing" && game.currentPlayer === 0;
  const hint = showHints && !active && !notice && !aiError;
  const offers = game.players[0].peaceOffers.length;
  const feedback = aiError || notice || (hint ? "选中单位，点高亮地块移动。" : "");
  const turnHint = busy ? "等待对手" : playbackStep ? "正在播放行动" : upgradePending ? "选择升级奖励" : undefined;
  const netLabel = netIncome < 0 ? `−${-netIncome}` : `+${netIncome}`;
  const starsLabel = `可支配 ${spendable} 星，净收入 ${netLabel}`;
  const stars = <>
    <ResourceIcon size={18} />
    <span className="hud-stat-label">星星</span>
    <strong data-wide-count={spendable >= 10000}><AnimatedNumber value={spendable} /></strong>
    <span className="hud-yield" data-negative={netIncome < 0}><AnimatedNumber value={netIncome} prefix={netIncome >= 0 ? "+" : undefined} /></span>
  </>;

  return (
    <>
      <header className="hud-statbar" data-story={!!game.story} aria-label="对局统计">
        <div className="hud-statbar-inner">
          <button type="button" className="hud-stat hud-round" onClick={resetCamera} disabled={locked}
            aria-label={`第 ${game.round} 回合，重置视角`} title="重置视角 (Home)" aria-keyshortcuts="Home">
            {nation ? <NationEmblem nation={nation} className="hud-crest" /> : <Compass aria-hidden="true" />}
            <span className="hud-country">{game.players[0].name}</span>
            <span className="hud-round-label">回合</span>
            <div className="hud-round-value">
              <strong><AnimatedNumber value={game.round} /></strong>
              {game.options.mode === "score" && <span>/{game.options.maxRounds}</span>}
            </div>
          </button>
          <button className="hud-stat hud-stars" type="button" aria-haspopup="dialog"
            aria-label={`星星明细，${starsLabel}`} title="星星明细 (B)" aria-keyshortcuts="B" data-overspend={!!game.players[0].allowOverspend}
            onClick={onStars}>{stars}</button>
          <div className="hud-stat" aria-label={`${cities} 座城市`}>
            <Citadel size={17} aria-hidden="true" /><span className="hud-stat-label">城市</span>
            <strong data-wide-count={cities >= 100}><AnimatedNumber value={cities} /></strong>
          </div>
          <button className="hud-stat hud-units" type="button" aria-label={`${units} 个单位，下一个待行动单位`}
            title="下一个待行动单位 (N)" aria-keyshortcuts="N" disabled={locked} onClick={onNextUnit}>
            <Cap size={17} aria-hidden="true" /><span className="hud-stat-label">单位</span>
            <strong data-wide-count={units >= 100}><AnimatedNumber value={units} /></strong>
          </button>
          <div className="hud-stat" aria-label={`分数 ${score}`}>
            <Cup size={17} aria-hidden="true" /><span className="hud-stat-label">分数</span>
            <strong data-wide-count={score >= 10000}><AnimatedNumber value={score} /></strong>
          </div>
        </div>
        {game.tides && <TideTracker game={game} open={onTides} />}
        {game.story && <StoryTracker game={game} open={() => onStory()} />}
        <button type="button" className="hud-settings" aria-label="设置" title="设置 (Esc)" onClick={onSettings}>
          <Settings size={20} aria-hidden="true" />
        </button>
      </header>
      <footer className="hud-command-bar" aria-label="对局操作">
        <div className="hud-drawer-stack">
          {feedback && (
            <div className="hud-feedback" role={aiError ? "alert" : "status"}>
              <span>{feedback}</span>
              {aiError
                ? <button type="button" onClick={advanceAI}>重试 AI 回合</button>
                : <button type="button" aria-label={hint ? "隐藏提示" : "关闭通知"}
                    onClick={() => hint ? updateSettings({ showHints: false }) : setNotice("")}
                  ><X size={16} /></button>}
            </div>
          )}
          <section className="hud-selection" aria-label="所选对象" data-open={active} inert={!active}>
            <div className="hud-selection-inner">
              {selection && (
                <SelectionControls key={`${selection.tileId}-${selection.unit?.id}-${selection.request}`}
                  openTraining={openTraining}
                  game={selection.game}
                  tileId={selection.tileId}
                  unit={selection.unit}
                  city={selection.city}
                  target={selection.target}
                  hasDestinations={hasDestinations}
                  onSelectCity={() => select(selection.tileId)}
                  onLocate={select}
                  onHero={onStory}
                  busy={locked || !active}
                  onCommand={onCommand}
                />
              )}
              <button type="button" className="hud-selection-close" aria-label="取消选择" onClick={() => select(null)}>
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>
        <nav className="hud-command-inner" aria-label="对局菜单">
          <div className="hud-orders" data-tides={!!game.tides}>
            <HudAction icon={Telescope} label="视野" ariaLabel="单位视野" title="压暗视野外的地块 (V)" shortcut="V"
              pressed={showVision} onClick={() => updateSettings({ showVision: !showVision })} />
            {game.tides && <TideSwitch enabled={tideFilter} toggle={onToggleTideFilter} />}
            <HudAction icon={Dispatch} label="外交" shortcut="D" onClick={onDiplomacy}
              badge={offers || undefined} className={offers ? "hud-mail" : undefined}
              title={offers ? `${offers} 份和平提议待答复 (D)` : "外交 (D)"} />
            <HudAction icon={FieldBook} label="科技" shortcut="T" title="科技树 (T)" onClick={onTech} />
            <HudAction icon={ReturnArrow} label="撤回" shortcut="Control+Z Meta+Z" title="撤回上一步 · 每回合一次 (Ctrl+Z)" onClick={undo}
              disabled={locked || !canUndo || game.currentPlayer !== 0} />
          </div>
          {busy && onToggleReplay ? (
            <button key="replay" type="button" className="hud-end-turn hud-fast-replay"
              aria-label="加速对手回放" aria-pressed={!!fastReplay} disabled={!!eventNotice}
              title={fastReplay ? "恢复常速" : "本轮对手回放加速至两倍"} onClick={onToggleReplay}>
              <CompassDial />
              <FastForward aria-hidden="true" size={21} />
              <strong>{fastReplay ? "2× 回放" : "快进"}</strong>
            </button>
          ) : <button key="end" type="button" className="hud-end-turn" data-upgrade={upgradePending}
            title={turnHint ?? "结束回合 (Enter)"} aria-keyshortcuts="Enter" aria-description={turnHint} disabled={!canEndTurn}
            onClick={() => onCommand({ type: "END_TURN" })}
          >
            <CompassDial />
            {busy || playbackStep
              ? <span className="spinner" aria-hidden="true" />
              : upgradePending ? <ArrowUp size={21} aria-hidden="true" /> : <TurnCheck />}
            <strong>{busy ? "等待对手" : upgradePending ? "选择奖励" : "结束回合"}</strong>
          </button>}
        </nav>
      </footer>
    </>
  );
}
