import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { getSpendableStars, validateAction, type Action, type GameState } from "../game";
import {
  forecastPayout, tideEffects, tideForecast, tideMotion, tideNames, tidePhases, tideRadii, tideWarThresholds, worldTide, type TidePhase,
} from "../game/rules/tides";
import { getNation } from "../nations/registry";
import { Modal, ResourceIcon } from "./Common";
import { NationEmblem } from "./NationEmblem";
import { TideDial, TideSeal } from "./TideDial";
import { TideGlass } from "./BoardInsignia";
import "./tides.css";

const preference = "four-shades-of-autumn.tide-filter.v1";

// The filter follows this device across campaigns and never enters a save or undo snapshot.
export function useTideFilter() {
  const [enabled, setEnabled] = useState(() => {
    try { return localStorage.getItem(preference) !== "off"; }
    catch { return true; }
  });
  return [enabled, () => {
    setEnabled(!enabled);
    try { localStorage.setItem(preference, enabled ? "off" : "on"); }
    catch { /* With storage disabled the switch still works for this session. */ }
  }] as const;
}

export function TideSwitch({ enabled, toggle }: { enabled: boolean; toggle?: () => void }) {
  return <button type="button" role="switch" className="hud-action tide-switch"
    aria-label="潮汐滤镜" aria-checked={enabled} aria-description="只切换棋盘光效，潮汐规则仍然生效"
    title={`${enabled ? "关闭" : "开启"}潮汐滤镜 · 仅改变画面`} onClick={toggle}>
    <TideGlass />
    <span className="hud-action-label">潮汐</span>
  </button>;
}

const rounds = ["本轮", "已定", "推演"];
const caption = (phase: TidePhase, strong: boolean) =>
  phase === "cradle" ? tideNames.cradle : tideNames[phase] + (strong ? " Ⅱ" : " Ⅰ");

export function TideTracker({ game, open }: { game: GameState; open?: () => void }) {
  const [now, next, later] = rounds.map((_, i) => worldTide(game, i));
  const name = caption(now.phase, now.strong);
  const changing = next.phase !== now.phase || later.phase !== now.phase;
  const description = `下轮已定${caption(next.phase, next.strong)}，后轮推演${caption(later.phase, later.strong)}`;
  return <button type="button" className="hud-tide" onClick={open} aria-haspopup="dialog"
    aria-label={`世界潮汐 · 本轮${name}`} aria-description={description} title={`世界潮汐 · ${description}`}>
    <TideSeal phase={now.phase} />
    <strong>{name}</strong>
    {changing && <span><TideSeal phase={next.phase} /><TideSeal phase={later.phase} /></span>}
    <ChevronRight size={15} aria-hidden="true" />
  </button>;
}

interface Props {
  game: GameState;
  busy: boolean;
  onClose: () => void;
  onCommand: (action: Action) => void;
}

function TideOrder({ game, busy, onCommand }: Omit<Props, "onClose">) {
  const [pick, setPick] = useState<TidePhase>();
  const nation = game.players[0].civilization;
  if (!game.tides || (nation !== "determia" && nation !== "rina")) return null;
  const own = game.tides.players[0];
  const forecast = nation === "rina";
  const target = game.round + 2;
  const waiting = own.forecasts.some(item => item.round > game.round);
  if (forecast ? waiting : own.isolated === game.round) return null;
  const action: Action = forecast ? { type: "TIDE_FORECAST", phase: pick ?? "wilds" } : { type: "TIDE_INSULATE" };
  const reason = game.status !== "playing" ? "对局已结束" :
    busy || game.currentPlayer !== 0 ? "等待己方回合" : validateAction(game, action);
  return <div className="tide-order">
    {forecast && !reason && <>
      <div className="tide-order-heading">
        <strong>预报第 {target} 轮</strong><span>可支配 <ResourceIcon /> {getSpendableStars(game, 0)}</span>
      </div>
      <div className="tide-picks" role="group" aria-label={`选择第 ${target} 轮潮相`}>
        {tidePhases.map(phase => <button type="button" key={phase} aria-pressed={pick === phase}
          onClick={() => setPick(phase)}><TideSeal phase={phase} />{tideNames[phase]}</button>)}
      </div>
    </>}
    <button type="button" className="primary" disabled={!!reason || (forecast && !pick)}
      aria-label={forecast
        ? `提交预报${pick ? " · " + tideNames[pick] : ""}，花费 ${tideForecast.stake} 星，命中返还 ${forecastPayout(game)} 星`
        : "本轮隔潮，取消本轮增减益"}
      onClick={() => onCommand(action)}>
      {forecast ? <>提交预报<small>−{tideForecast.stake} 星</small></> : "本轮隔潮 · 取消增减益"}
    </button>
    {reason && <p className="tide-reason">{reason}</p>}
  </div>;
}

function TideRules({ game }: { game: GameState }) {
  const war = tideWarThresholds(game);
  const story = !!game.story;
  return <details className="tide-rules">
    <summary>潮相与事件规则</summary>
    <h4>落点与等级</h4>
    <p>首轮在圆心。此后从上轮位置（○）回落 {Math.round((1 - tideMotion.retain) * 100)}%，沿蓝针移动 {tideMotion.force} 格，再加余波和事件推力。蓝针每 {tideMotion.period} 轮随机换向。</p>
    <p>落点（◉）距圆心不超过 {tideRadii.cradle} 格为温床。其余按象限定相，虚线内为 Ⅰ 级，达到 {tideRadii.strong} 格为 Ⅱ 级，最远 {tideRadii.limit} 格。压线沿用上轮方向，连续压线看蓝针。</p>
    <h4>事件推力</h4>
    <p>同轮同向取最强，反向相抵。两轮后生效（实线），再下一轮留下标准推力一半的余波（虚线）。</p>
    <p>主推力按叠加余波后的位置分轴计算。偏移至少 0.5 格时，向内推力翻倍。偏移至少 1 格时，向外推力减半。</p>
    <ul>
      <li><b>← 理性</b> 互设使馆{story && "、共用时标、联合预警"}</li>
      <li><b>→ 感性</b> 奇观揭幕{story ? "、各自校时、地方历法" : "、开拓村庄"}</li>
      <li><b>↑ 麻木</b> 缔结和约、战事降温{story && "、沿岸公约"}</li>
      <li><b>↓ 激情</b> 首都易手、撕毁和约、战火蔓延{story && "、航路失序"}</li>
    </ul>
    <p>以上各推 2 格。互设使馆只计首次，每对国家缔约、毁约及每座首都易手每 {tideMotion.period} 轮各计一次。奇观每 3 轮最多一次。{!story && "占领中立村庄，全局每 4 轮最多一次。"}</p>
    <p>全球主动攻击比上轮增加至少 {war.rise} 次，战火蔓延。减少至少 {war.fall} 次，战事降温。</p>
    {game.players.length >= 3 && <p>同轮至少 3 国研究生效科技，触发多国研讨，向理性推 1.5 格，每 4 轮最多一次。</p>}
    <h4>增减益</h4>
    <p>Ⅰ 级有 2 次增益、1 次减益，Ⅱ 级有 3 次增益、2 次减益。各国能力可调整次数，每轮重置。</p>
    <p>费用五折向下取整，最低 1 星，加价 30% 向上取整。本土休整多恢复 3 点或少恢复 2 点生命。实际数值不变时不消耗次数。</p>
    <p>建设含港桥，不含道路与免费奇观。训练与改装分开计算。研究仅计生效科技。</p>
    {game.players[0].civilization === "rina" && <p>预报结算后可再次听潮。</p>}
  </details>;
}

export function TidePanel({ game, busy, onClose, onCommand }: Props) {
  const [ahead, setAhead] = useState(0);
  const [country, setCountry] = useState(0);
  const reports = rounds.map((_, i) => worldTide(game, i));
  const tide = reports[ahead];
  // Opponents' remaining uses and decisions are private, even in a fully explored story world.
  const own = country === 0;
  const effects = tideEffects(game, country, ahead, !own);
  const current = own && ahead === 0;
  const local = effects.local !== tide.phase || effects.strong !== tide.strong;
  const scope = [local && caption(effects.local, effects.strong), !own && "公开"].filter(Boolean).join(" · ");
  return <Modal title="世界潮汐" onClose={onClose}>
    <div className="tide-panel">
      <div className="tide-forecast" role="group" aria-label="查看轮次">
        {reports.map(({ round, phase, strong }, i) =>
          <button type="button" key={i} aria-pressed={ahead === i} onClick={() => setAhead(i)}>
            <small>{rounds[i]} · {round}</small>
            <strong>{caption(phase, strong)}</strong>
          </button>)}
      </div>
      <TideDial tide={tide} />
      {ahead === 2 && <div className="tide-status" role="status">推演未计入本轮事件</div>}
      <div className="tide-nations" role="group" aria-label="查看国别效果">
        {game.players.map(({ id, civilization, name }) => {
          const nation = getNation(civilization);
          return <button key={id} type="button" onClick={() => setCountry(id)} aria-pressed={id === country}
            aria-label={id === 0 ? name + "，本国" : name}>
            {nation && <NationEmblem nation={nation} />}<span>{name}</span>
          </button>;
        })}
      </div>
      <section className="tide-effects" aria-live="polite">
        <h3><span>{own ? "本国" : game.players[country].name} · {effects.ability}</span>
          {scope && <span>{scope}</span>}
        </h3>
        {effects.local === "cradle" ? <p>温床期间，行动按常规数值结算。</p> : <div className="tide-adjustments">
          <div><b>增益</b><strong>{effects.benefit}</strong><span>{current && "剩 "}{effects.positive} 次</span></div>
          <div><b>减益</b><strong>{effects.penalty}</strong><span>{current && "剩 "}{effects.negative} 次</span></div>
        </div>}
        <p>{effects.detail}</p>
      </section>
      {current && <TideOrder key={game.round} game={game} busy={busy} onCommand={onCommand} />}
      <TideRules game={game} />
    </div>
  </Modal>;
}
