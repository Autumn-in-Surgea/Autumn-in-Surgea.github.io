import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { createGame, DEFAULT_OPTIONS } from "../../src/game";
import { closeTideRound, createTides, tideEffects, tideMotion, tideNames, worldTide } from "../../src/game/rules/tides";
import GameScene from "../../src/scene/GameScene";
import { TideDial, TideSeal } from "../../src/ui/TideDial";
import "../../src/ui/tides.css";

const board = createGame({ ...DEFAULT_OPTIONS, scenario: "story", civilization: "imperia", seed:"江风194" });
const events = [
  [1, "互设使馆 ← 理性"], [2, "奇观揭幕 → 感性"], [4, "缔结和约 ↑ 麻木"],
  [8, "首都易手 ↓ 激情"], [1 << 10, "撕毁和约 ↓ 激情"], [1 << 11, "多国研讨 ← 理性"],
] as const;
const initialEvents: Record<number, number> = { 2: 4, 4: 1, 6: 1 << 10, 9: 2 };

// Replay public pushes on a fixed opening board. No player actions or saves.
function calendar(until: number, history: Record<number, number>) {
  const game = { ...board, tides: createTides(board) };
  while (game.round < until) {
    const selected = history[game.round] ?? 0;
    game.tides.pending = selected & ~(1 << 11);
    if (selected & (1 << 11)) game.tides.researchers = 7;
    closeTideRound(game);
    game.round++;
  }
  return game;
}

function Atlas() {
  const [round, setRound] = useState(1);
  const [end, setEnd] = useState(0);
  const [history, setHistory] = useState(initialEvents);
  const [filter, setFilter] = useState(true);
  const game = useMemo(() => calendar(round, history), [round, history]);
  const tide = worldTide(game);
  const source = round;
  const withEvent = worldTide(calendar(round+2,history));
  const without = worldTide(calendar(round+2,{...history,[source]:0}));
  const name = (q: typeof tide) => tideNames[q.phase] + (q.phase === "cradle" ? "" : q.strong ? " Ⅱ" : " Ⅰ") + " (" + q.x + ", " + q.y + ")";
  const mask = history[source] ?? 0;
  const running = end > round;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => setRound(round + 1), 2300);
    return () => clearTimeout(timer);
  }, [running, round]);

  function jump(target: number) {
    setEnd(0);
    setRound(target);
  }

  return <div className="app">
    <main>
      <GameScene game={game} selectedTile={null} selectedUnit={null} reachable={[]} attackTargets={[]}
        onTileClick={() => {}} resetKey={0} observing showResourceHints={false}
        reducedMotion={reduced} tideFilter={filter} />
      <header id="status" className="hud-tide">
        <TideSeal phase={tide.phase} />
        <h1>{tideNames[tide.phase]}{tide.phase !== "cradle" && (tide.strong ? " Ⅱ" : " Ⅰ")}</h1>
        第 {round} 轮
      </header>
    </main>
    <aside className="tide-panel">
      <h2>世界潮汐推演<span>每 {tideMotion.period} 轮随机换向</span></h2>
      <nav>
        <button onClick={() => jump(round-1)} disabled={round===1}>上一轮</button>
        <button className="start" onClick={() => setEnd(running ? 0 : round+tideMotion.period)}>{running ? "暂停" : "连续推演"}</button>
        <button onClick={() => jump(round+1)}>下一轮</button>
        <button aria-pressed={filter} onClick={() => setFilter(!filter)}>滤镜{filter ? "开" : "关"}</button>
      </nav>
      <TideDial tide={tide} />
      <section>
        <h2>本轮模拟事件
          <span><button onClick={() => { jump(1); setHistory(initialEvents); }}>重看示例</button>
          <button onClick={() => { jump(1); setHistory({}); }}>清空事件</button></span>
        </h2>
        <div className="choices">{events.map(([bit, label]) =>
          <button key={label} aria-pressed={!!(mask & bit)}
            onClick={() => {setEnd(0);setHistory({...history, [source]:mask ^ bit});}}>
            {label}
          </button>)}
        </div>
        <p className="sub">第 {round+2} 轮对照 · 同一趋势，保留先前事件</p>
        <p>本轮无事　{name(without)}</p>
        <p>加入所选　{name(withEvent)}</p>
        <p className="sub">预览使用独立棋盘。可改写本轮事件，再点两次「下一轮」查看影响。奇观和研讨仍有冷却。</p>
      </section>
      <section>
        <h2>五国响应<span>每项按本地潮相结算</span></h2>
        <table>
          <thead><tr><th>国家</th><th>当地</th><th>增益</th><th>减益</th></tr></thead>
          <tbody>{game.players.map(p => {
            const effects = tideEffects(game,p.id);
            return <tr key={p.id}>
              <td>{p.name}</td><td>{tideNames[effects.local]}</td>
              <td>{effects.positive ? effects.benefit.replace("设施建设","建设").replace("港口与桥梁","港桥") : "—"}</td>
              <td>{effects.negative ? effects.penalty.replace("设施建设","建设").replace("港口与桥梁","港桥") : "—"}</td>
            </tr>;
          })}</tbody>
        </table>
      </section>
    </aside>
  </div>;
}
createRoot(document.getElementById("root")!).render(<Atlas />);
