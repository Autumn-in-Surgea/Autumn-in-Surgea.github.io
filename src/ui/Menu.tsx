import { useRef } from "react";
import {
  ArrowRight, Compass, History, Info, MapPinned, Network, Play, Settings2, Wrench, X,
} from "lucide-react";
import { GAME_EDITION, GAME_ICON_192, GAME_NAME_EN, GAME_NAME_ZH } from "../branding";
import { hasSavedGame, useGameStore } from "../store/gameStore";
import { AutumnMark } from "./AutumnMark";
import { Modal } from "./Common";
import { PwaControls } from "../pwa/PwaControls";
import "../styles/title-screen.css";

export type MenuPage = "setup" | "techEditor" | "mapEditor" | "history" | "settings" | "about";

export function MainMenu({ onOpen, onCancel }: { onOpen: (page: MenuPage) => void; onCancel: () => void }) {
  const tools = useRef<HTMLDialogElement>(null);
  const { game, load, resume, busy, save } = useGameStore();
  return (
    <>
      <main className="menu-shell">
        <div className="falling-leaves" aria-hidden="true"><i/><i/><i/><i/><i/></div>
        <section className="menu-copy" aria-labelledby="game-title">
          <h1 id="game-title">
            {GAME_NAME_ZH}<AutumnMark className="harbour-seal" />
            <span lang="en">{GAME_NAME_EN}</span>
          </h1>
          <nav className="menu-actions" aria-label="主菜单">
            <button
              className="menu-start"
              onClick={() => onOpen("setup")}
            >
              <Compass aria-hidden="true" size={24} />
              <span>开始新游戏</span>
              <ArrowRight aria-hidden="true" size={21} />
            </button>
            <button
              className="menu-resume"
              disabled={!game && !hasSavedGame()}
              onClick={() => {
                onCancel();
                if (game) resume();
                else load();
              }}
            >
              <Play aria-hidden="true" size={21} />
              <span>继续游戏</span>
            </button>
            <button onClick={() => onOpen("history")}>
              <History aria-hidden="true" size={21} />
              <span>对局历史</span>
            </button>
            <button onClick={() => { onCancel(); tools.current?.showModal(); }} aria-haspopup="dialog">
              <Wrench aria-hidden="true" size={21} />
              <span>工具</span>
            </button>
            <button onClick={() => onOpen("settings")}>
              <Settings2 aria-hidden="true" size={21} />
              <span>设置</span>
            </button>
            <button onClick={() => onOpen("about")}>
              <Info aria-hidden="true" size={21} />
              <span>关于</span>
            </button>
          </nav>
        </section>
        <footer className="menu-footer">
          <PwaControls canUpdate={!busy} beforeUpdate={save} />
          <span className="edition">{GAME_EDITION}</span>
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
            <MapPinned size={21} />地图编辑器<ArrowRight size={18} />
          </button>
          <button type="button" onClick={() => { tools.current?.close(); onOpen("techEditor"); }}>
            <Network size={21} />科技树编辑器<ArrowRight size={18} />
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
        <img className="about-mark" src={`${import.meta.env.BASE_URL}${GAME_ICON_192}`} width={82} height={82} alt="" />
        <h3>
          {GAME_NAME_ZH} · <span lang="en">{GAME_NAME_EN}</span>
        </h3>
        <p className="about-genre">单机回合制策略游戏原型 · 支持离线游玩</p>
        <dl className="about-modes" aria-label="游戏模式">
          <div><dt>公平模式</dt><dd>五国任选其一，在标准地图上开局。</dd></div>
          <div><dt>故事模式</dt><dd>接手西陆五国之一，调遣人物、完成任务，应对潮汐事件。</dd></div>
          <div><dt>自由模式</dt><dd>自定阵营、地图参数和出生点。</dd></div>
        </dl>
        <p>
          科技、单位、城建与战斗规则参考 <span lang="en">The Battle of Polytopia</span> 的公开资料。
          本作的代码、界面和模型均为独立制作，非官方作品。
        </p>
        <a
          href="https://wiki.polytopia.com/wiki/technology"
          target="_blank"
          rel="noreferrer"
        >
          规则参考 · Polytopia Wiki
        </a>
      </div>
    </Modal>
  );
}
