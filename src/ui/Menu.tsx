import { useEffect, useRef, useState } from "react";
import {
  ChevronRight, MapPinned, Network, Power, Volume2, VolumeX, X,
} from "lucide-react";
import { GAME_EDITION, GAME_NAME_EN, GAME_NAME_ZH } from "../branding";
import { useGameStore } from "../store/gameStore";
import { getNation } from "../nations/registry";
import { client } from "../client/native";
import { FullscreenButton } from "./DisplayControls";
import { HarbourIcon } from "./HarbourArt";
import { AutumnMark } from "./AutumnMark";
import { Modal } from "./Common";
import { PwaControls } from "../pwa/PwaControls";
import "../styles/title-screen.css";

export type MenuPage = "setup" | "techEditor" | "mapEditor" | "history" | "settings" | "about";

export function MainMenu({ onOpen, onCancel }: { onOpen: (page: MenuPage) => void; onCancel: () => void }) {
  const tools = useRef<HTMLDialogElement>(null);
  const { game, activeMatchId, savedMatches, refreshMatches, restoreMatch, resume, busy, saveAndFlush, settings, updateSettings } = useGameStore();
  const [loading, setLoading] = useState(false);
  const last = savedMatches.find(match => match.outcome === "playing");
  const nation = last && getNation(last.options.civilization);
  const mute = settings.sound ? "静音" : "打开音效";
  useEffect(() => {
    const refresh = () => { void refreshMatches(); };
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refreshMatches]);
  return (
    <>
      <main className="menu-shell">
        <div className="falling-leaves" aria-hidden="true"><i/><i/><i/><i/><i/></div>
        <div className="harbour-controls">
          <button className="harbour-display" onClick={() => updateSettings({sound: !settings.sound})}
            title={mute} aria-label={mute}>{settings.sound ? <Volume2 size={21}/> : <VolumeX size={21}/>}</button>
          <FullscreenButton />
          {client?.quit && <button className="harbour-display" onClick={() => void client?.quit?.()} title="退出游戏" aria-label="退出游戏"><Power size={20}/></button>}
        </div>
        <section className="menu-copy" aria-labelledby="game-title">
          <h1 id="game-title">
            {GAME_NAME_ZH}<AutumnMark className="harbour-seal" />
            <span lang="en">{GAME_NAME_EN}</span>
          </h1>
          <nav className="menu-actions" aria-label="主菜单">
            {last && <button
              className="menu-major menu-resume"
              aria-label="继续游戏" disabled={loading} aria-busy={loading}
              onClick={async () => {
                onCancel();
                if (game && last.id === activeMatchId && game.status === "playing") return resume();
                setLoading(true);
                try { await restoreMatch(last); }
                finally { setLoading(false); }
              }}>
              {nation ? <img src={nation.images.emblem} alt="" /> : <HarbourIcon name="resume" />}
              <span>继续游戏<small>{last.name} · 第 {last.round} 回合</small></span>
              <ChevronRight aria-hidden="true"/>
            </button>}
            <button className="menu-major menu-start" onClick={() => onOpen("setup")}>
              <HarbourIcon name="start" /><span>开始新游戏</span><ChevronRight aria-hidden="true"/>
            </button>
            <button className="menu-major" onClick={() => onOpen("history")}>
              <HarbourIcon name="history"/><span>对局历史</span><ChevronRight aria-hidden="true" />
            </button>
            <button className="menu-minor" onClick={() => { onCancel(); tools.current?.showModal(); }} aria-haspopup="dialog">
              <HarbourIcon name="tools" /><span>工具</span>
            </button>
            <button className="menu-minor" onClick={() => onOpen("settings")}>
              <HarbourIcon name="settings"/><span>设置</span>
            </button>
            <button className="menu-minor" onClick={() => onOpen("about")}>
              <HarbourIcon name="about" /><span>关于</span>
            </button>
          </nav>
        </section>
        <footer className="menu-footer">
          {!window.surgea && <PwaControls canUpdate={!busy} beforeUpdate={saveAndFlush} />}
          <span className="harbour-pad" aria-hidden="true"><kbd>A</kbd>确认 <kbd>B</kbd>返回</span>
          <span className="edition">{client?.platform === "desktop" ? "桌面版 · " : client ? "移动版 · " : ""}{GAME_EDITION}</span>
        </footer>
      </main>
      <dialog className="menu-tools" ref={tools} aria-label="工具"
        onClick={event => { if (event.target === event.currentTarget) tools.current?.close(); }}>
        <div>
          <header>
            <h2>工具</h2>
            <button type="button" aria-label="关闭工具" onClick={() => tools.current?.close()}><X size={20} /></button>
          </header>
          <button type="button" onClick={() => { tools.current?.close(); onOpen("mapEditor"); }}>
            <MapPinned size={21} />地图编辑器<ChevronRight size={18} />
          </button>
          <button type="button" onClick={() => { tools.current?.close(); onOpen("techEditor"); }}>
            <Network size={21} />科技树编辑器<ChevronRight size={18} />
          </button>
        </div>
      </dialog>
    </>
  );
}

export function About({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="关于" onClose={onClose} menuSurface>
      <div className="about-body">
        <div className="about-scene"><AutumnMark className="about-mark" /></div>
        <h3>
          {GAME_NAME_ZH} · <span lang="en">{GAME_NAME_EN}</span>
        </h3>
        <p className="about-genre">单机回合制策略游戏 · {GAME_EDITION}</p>
        <dl className="about-modes" aria-label="游戏模式">
          <div><dt>公平模式</dt><dd>五国任选其一，在标准地图上开局。</dd></div>
          <div><dt>故事模式</dt><dd>接手西陆五国之一，调遣人物、完成任务，应对潮汐事件。</dd></div>
          <div><dt>自由模式</dt><dd>自定阵营、地图参数和出生点。</dd></div>
        </dl>
        <p>
          科技、单位、城建与战斗规则参考 <span lang="en">The Battle of Polytopia</span> 的公开资料。
          本作的代码、界面和模型均为独立制作，非官方作品。
        </p>
        {!client && <a
          href="https://wiki.polytopia.com/wiki/technology"
          target="_blank"
          rel="noreferrer"
        >
          规则参考 · Polytopia Wiki
        </a>}
      </div>
    </Modal>
  );
}
