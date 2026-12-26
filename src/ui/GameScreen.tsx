import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  getAttackTargets,
  getPendingUpgradeCity,
  getUnitsWithAvailableActions,
  isUnitVisible,
  UNITS,
  validateAction,
  getReachableTiles,
} from "../game";
import type { Action, GameState, HeroId } from "../game/types";
import GameScene from "../scene/GameScene";
import type { BadgeAction } from "../scene/ActionBadges";
import { useGameStore } from "../store/gameStore";
import { GameHUD } from "./GameHUD";
import { StoryPanel } from "./StoryPanel";
import { EventNotice } from "./EventNotice";
import {
  ResultsPanel,
  StarBudgetPanel,
  TechPanel,
  DiplomacyPanel,
} from "./Panels";
import { actionCue, observedCue, playSound } from "./sound";
import { freshPlaybackEvents } from "../workers/combatEvents";
import SettingsPanel from "./SettingsPanel";

type Panel = "tech" | "diplomacy" | "settings" | "stars" | { story: HeroId | undefined } | null;
type TargetOrder = {
  action: Extract<Action, { type: "ATTACK" | "CONVERT" | "MOVE" }>;
  targetId: string;
  tileId: number;
};

const BoardScene = memo(GameScene);

interface Props {
  game: GameState;
  reducedMotion: boolean;
  dismissedResult: string | null;
  onDismissResult: (key: string) => void;
}

export default function GameScreen({ game, reducedMotion, dismissedResult, onDismissResult }: Props) {
  const {
    selectedTile, selectedUnit: requestedUnit, select, command, busy: aiBusy,
    playbackStep, completePlayback, eventNotice, acknowledgeEvent,
    setNotice, resetKey, sessionId, settings,
  } = useGameStore(useShallow(state => ({
    selectedTile: state.selectedTile,
    selectedUnit: state.selectedUnit,
    select: state.select,
    command: state.command,
    busy: state.busy,
    playbackStep: state.playbackStep,
    completePlayback: state.completePlayback,
    eventNotice: state.eventNotice,
    acknowledgeEvent: state.acknowledgeEvent,
    setNotice: state.setNotice,
    resetKey: state.resetKey,
    sessionId: state.sessionId,
    settings: state.settings,
  })));
  const busy = aiBusy || !!playbackStep || !!eventNotice;
  const [panel, setPanel] = useState<Panel>(null),
    [aimedOrder, setAimedOrder] = useState<TargetOrder | null>(null);
  const [fastReplay, setFastReplay] = useState(false);
  useEffect(() => { if (!aiBusy) setFastReplay(false); }, [aiBusy]);
  const [presentedResult, setPresentedResult] = useState<string | null>(null);
  const [selectionRequest, setSelectionRequest] = useState(0);
  // A replay can move a previously selected opponent away from the selected tile.
  const selection = useMemo(() => requestedUnit && selectedTile !== null
    ? game.units.find(unit => unit.id === requestedUnit &&
      unit.y * game.options.size + unit.x === selectedTile && isUnitVisible(game, unit, 0))
    : undefined, [game, requestedUnit, selectedTile]);
  const selectedUnit = selection?.id ?? null;
  const reachable = useMemo(
    () =>
      selection?.owner === 0 && !busy
        ? getReachableTiles(game, selection.id)
        : [],
    [game, selection, busy],
  );
  const targetOrders = useMemo<TargetOrder[]>(() => {
    if (game.currentPlayer !== 0 || game.status !== "playing" || busy)
      return [];
    const actor = selection;
    if (!actor || actor.owner !== 0) return [];
    const type = UNITS[actor.type].skills.includes("convert") ? "CONVERT" : "ATTACK";
    const targets = type === "CONVERT"
      ? game.units.filter((unit) => isUnitVisible(game, unit, 0) &&
          !validateAction(game, { type, unitId: actor.id, targetId: unit.id }),
        )
      : getAttackTargets(game, actor.id);
    const orders: TargetOrder[] = targets.map((unit) => ({
      action: { type, unitId: actor.id, targetId: unit.id },
      targetId: unit.id,
      tileId: unit.y * game.options.size + unit.x,
    }));
    if (!reachable.length) return orders;
    const legalMoves = new Set(reachable);
    for (const ally of game.units) {
      if (ally.owner !== actor.owner) continue;
      const tileId = ally.y * game.options.size + ally.x;
      if (!legalMoves.has(tileId)) continue;
      orders.push({ action: { type: "MOVE", unitId: actor.id, to: tileId }, targetId: ally.id, tileId });
    }
    return orders;
  }, [game, selection, busy, reachable]);
  const attackTargets = useMemo(
    () => targetOrders.filter(({ action }) => action.type !== "MOVE").map(({ targetId }) => targetId),
    [targetOrders],
  );
  const previewedOrder = aimedOrder && targetOrders.find(({ action, tileId, targetId }) =>
    tileId === aimedOrder.tileId &&
    action.unitId === aimedOrder.action.unitId &&
    targetId === aimedOrder.targetId &&
    action.type === aimedOrder.action.type,
  );
  useEffect(() => {
    if (aimedOrder && !previewedOrder) setAimedOrder(null);
  }, [aimedOrder, previewedOrder]);
  const target = previewedOrder?.targetId ?? null;
  const swapTargetTile = previewedOrder?.action.type === "MOVE" ? previewedOrder.tileId : null;
  const pendingUpgrade = game.status === "playing" && game.currentPlayer === 0 && !busy
    ? getPendingUpgradeCity(game)
    : undefined;
  const openActionTile = useCallback((
    tileId: number,
    kind: BadgeAction,
    unitId?: string,
  ) => {
    if (busy) return;
    if (unitId && !game.units.some(unit => unit.id === unitId && unit.owner === 0 &&
      unit.y * game.options.size + unit.x === tileId)) return;
    select(tileId, kind === "upgrade" ? null : unitId);
    setAimedOrder(null);
    setSelectionRequest((request) => request + 1);
  }, [busy, game, select]);
  const perform = useCallback((action: Action) => {
    if (action.type === "END_TURN" && pendingUpgrade) {
      openActionTile(pendingUpgrade.y * game.options.size + pendingUpgrade.x, "upgrade");
      return;
    }
    if (!command(action)) { playSound("deny"); return; }
    const after = useGameStore.getState().game!;
    const effects = freshPlaybackEvents(game, after);
    playSound(actionCue(action, game));
    if (effects.some(e => e.type === "death")) playSound("loss", false, .21);
    else if (effects.some(e => e.type === "upgrade") && action.type !== "CITY_REWARD")
      playSound("level", false, .23);
  }, [command, game, openActionTile, pendingUpgrade]);
  function nextUnit() {
    if (busy || game.currentPlayer !== 0) return;
    const available = getUnitsWithAvailableActions(game);
    const units = game.units.filter((unit) => unit.owner === 0 && available.has(unit.id));
    if (!units.length) {
      setNotice("没有待行动的单位。");
      return;
    }
    const next =
      units[(units.findIndex((u) => u.id === selectedUnit) + 1) % units.length];
    select(next.y * game.options.size + next.x, next.id);
    setAimedOrder(null);
  }
  const clickTile = useCallback((id: number) => {
    if (busy) return;
    const tile = game.tiles[id];
    const unit = game.units.find(
      (u) => u.x === tile.x && u.y === tile.y && isUnitVisible(game, u, 0),
    );
    const order = targetOrders.find(({ tileId }) => tileId === id);
    if (order) {
      if (order === previewedOrder) {
        setAimedOrder(null);
        perform(order.action);
      } else {
        setAimedOrder(order);
        playSound("select");
      }
      return;
    }
    if (
      selectedUnit &&
      reachable.includes(id) &&
      id !== selectedTile &&
      !unit
    ) {
      perform({ type: "MOVE", unitId: selectedUnit, to: id });
      setAimedOrder(null);
      return;
    }
    const selectingGround = id === selectedTile && unit?.id === selectedUnit;
    select(id, selectingGround ? null : unit?.id ?? null);
    setAimedOrder(null);
    playSound("select");
  }, [busy, game, perform, previewedOrder, reachable, select, selectedTile, selectedUnit, targetOrders]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        (e.target as HTMLElement)?.matches("input,select,textarea") ||
        eventNotice || panel || document.querySelector('[role="dialog"][aria-modal="true"]')
      )
        return;
      if (e.key === "Escape") {
        setAimedOrder(null);
        if (!previewedOrder) select(null);
      }
      if (e.key.toLowerCase() === "t") setPanel("tech");
      if (e.key.toLowerCase() === "j" && game.story && !e.ctrlKey && !e.metaKey) setPanel({ story: undefined });
      if (e.key.toLowerCase() === "n") nextUnit();
      if (
        e.key === "Enter" &&
        !e.repeat &&
        !previewedOrder &&
        !(e.target as HTMLElement)?.closest("button")
      ) {
        e.preventDefault();
        document.querySelector<HTMLButtonElement>(".hud-end-turn")?.click();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const heard = useRef(0);
  const turn = useRef(game.round);
  useEffect(() => {
    if (game.status === "playing" && game.currentPlayer === 0 && turn.current !== game.round) {
      turn.current = game.round;
      playSound("ready", false, .045);
    }
    if (!playbackStep || playbackStep.focusTile === null || heard.current === playbackStep.id) return;
    heard.current = playbackStep.id;
    const cue = observedCue(playbackStep, game);
    if (cue) playSound(cue, true);
  }, [game, playbackStep]);
  useEffect(() => {
    if (presentedResult && game.status === "finished") playSound(game.winner === 0 ? "victory" : "defeat");
  }, [presentedResult, game.status, game.winner]);
  const resultKey = `${sessionId}-${game.options.seed}-${game.round}-${game.winner}`;
  const onResultReady = useCallback(() => setPresentedResult(resultKey), [resultKey]);

  return (
    <>
      <div className="game-scene">
        <BoardScene
          game={game}
          selectedTile={selectedTile}
          selectedUnit={selectedUnit}
          reachable={reachable}
          attackTargets={attackTargets}
          focusedTarget={target}
          swapTargetTile={swapTargetTile}
          onTileClick={clickTile}
          onActionBadge={openActionTile}
          onResultReady={onResultReady}
          resetKey={resetKey}
          reducedMotion={reducedMotion}
          replayRate={aiBusy && fastReplay && !reducedMotion ? 2 : 1}
          showCityDetails={settings.cityDetails === "map"}
          showResourceHints={settings.showResources}
          showVision={settings.showVision}
          playbackStep={playbackStep}
          onPlaybackDone={completePlayback}
        />
      </div>
      <GameHUD
        fastReplay={fastReplay}
        onToggleReplay={reducedMotion ? undefined : () => setFastReplay(fast => !fast)}
        selectedUnit={selection}
        selectionRequest={selectionRequest}
        upgradePending={!!pendingUpgrade}
        game={game}
        onCommand={perform}
        onTech={() => setPanel("tech")}
        onDiplomacy={() => setPanel("diplomacy")}
        onSettings={() => setPanel("settings")}
        onStars={() => setPanel("stars")}
        onStory={hero => setPanel({ story: hero })}
        onNextUnit={nextUnit}
        hasDestinations={reachable.length > 0 || attackTargets.length > 0}
        target={target}
      />
      {panel === "settings" && <SettingsPanel onClose={() => setPanel(null)} />}
      {panel === "stars" && (
        <StarBudgetPanel game={game} busy={busy} onClose={() => setPanel(null)} onCommand={perform} />
      )}
      {panel && typeof panel === "object" && game.story && (
        <StoryPanel
          game={game}
          busy={busy}
          initialHero={panel.story}
          onClose={() => setPanel(null)}
          onCommand={perform}
          onLocate={(tileId, unitId) => {
            if (busy) return;
            if (unitId && !game.units.some(unit => unit.id === unitId &&
              unit.y * game.options.size + unit.x === tileId && isUnitVisible(game, unit, 0))) return;
            setPanel(null);
            setAimedOrder(null);
            select(tileId, unitId);
            setSelectionRequest(request => request + 1);
          }}
        />
      )}
      {panel === "tech" && (
        <TechPanel
          game={game}
          onClose={() => setPanel(null)}
          onCommand={perform}
        />
      )}
      {panel === "diplomacy" && (
        <DiplomacyPanel
          game={game}
          onClose={() => setPanel(null)}
          onCommand={perform}
        />
      )}
      {game.status === "finished" &&
        presentedResult === resultKey &&
        dismissedResult !== resultKey &&
        !busy &&
        !panel && (
          <ResultsPanel
            game={game}
            onClose={() => onDismissResult(resultKey)}
          />
        )}
      {eventNotice && (
        <EventNotice
          notice={eventNotice}
          onAcknowledge={acknowledgeEvent}
        />
      )}
    </>
  );
}
