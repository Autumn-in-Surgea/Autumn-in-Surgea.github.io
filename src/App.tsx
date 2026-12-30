import { lazy, Suspense, useEffect, useLayoutEffect, useState, useTransition } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { X } from "lucide-react";
import { Rose } from "./ui/HarbourArt";
import { useNavigation } from "./ui/navigation";
import { bindTheme } from "./ui/theme";
import { client } from "./client/native";
import { useGameStore } from "./store/gameStore";
import { MainMenu, About, type MenuPage } from "./ui/Menu";
import { NumberMotionDisabled } from "./ui/AnimatedNumber";
import { configureSound, playSound, warmSound } from "./ui/sound";
import { playInterfaceClick } from "./ui/interfaceMotion";

const loadGameScreen = () => import("./ui/GameScreen");
const GameScreen = lazy(loadGameScreen);
const MapEditor = lazy(() => import("./ui/MapEditor"));
const menuPanels = {
  about: About,
  settings: lazy(() => import("./ui/SettingsPanel")),
  history: lazy(() => import("./ui/MatchHistoryPanel")),
  techEditor: lazy(() => import("./ui/TechEditor")),
  setup: lazy(() => import("./ui/NewGame")),
};

function suppressTouchContextMenu(event: ReactMouseEvent<HTMLDivElement>) {
  if (!(event.target instanceof Element) ||
    event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;

  const nativeEvent = event.nativeEvent;
  const pointerType = "pointerType" in nativeEvent ? nativeEvent.pointerType : "";
  if (pointerType === "touch" ||
    (!pointerType && window.matchMedia("(hover: none) and (pointer: coarse)").matches)) {
    event.preventDefault();
  }
}

export default function App() {
  useNavigation();
  const screen = useGameStore(s => s.screen);
  const game = useGameStore(s => s.game);
  const sessionId = useGameStore(s => s.sessionId);
  const settings = useGameStore(s => s.settings);
  const notice = useGameStore(s => s.notice);
  const setNotice = useGameStore(s => s.setNotice);
  const attachPlayback = useGameStore(s => s.attachPlayback);
  const [page, setPage] = useState<MenuPage | null>(null);
  const [opening, startTransition] = useTransition();
  const [dismissedResult, setDismissedResult] = useState<string | null>(null);
  const editorOpen = page === "mapEditor";
  const Panel = page && !editorOpen ? menuPanels[page] : null;
  const close = () => setPage(null);
  useEffect(() => {
    if (page === "setup" || page === "history") void loadGameScreen().catch(() => {});
  }, [page]);
  // Keep the menu interactive until the chosen page is ready. A newer
  // choice supersedes a pending import, including a return to the board.
  const open = (next: MenuPage) => startTransition(() => setPage(next));
  useEffect(() => {
    if (!opening) return;
    const cancel = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPage(null);
    };
    window.addEventListener("keydown", cancel);
    return () => window.removeEventListener("keydown", cancel);
  }, [opening]);

  useLayoutEffect(() => bindTheme(settings.theme), [settings.theme]);
  useLayoutEffect(() => { configureSound(settings); }, [settings]);
  useEffect(() => {
    window.addEventListener("keydown", warmSound, true);
    return () => window.removeEventListener("keydown", warmSound, true);
  }, []);
  useEffect(() => {
    const unsubscribe = client?.onNotice?.(setNotice);
    const close = client?.onClose?.(() => useGameStore.getState().saveAndFlush());
    const keyboard = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyS" && screen === "game") {
        e.preventDefault();
        if (!e.repeat) void useGameStore.getState().saveAndFlush();
      }
    };
    window.addEventListener("keydown", keyboard, true);
    return () => {
      unsubscribe?.();
      close?.();
      window.removeEventListener("keydown", keyboard, true);
    };
  }, [screen, setNotice]);

  // When restoring an AI turn, queue the first visible action even if the
  // WebGL module is still loading. The scene acknowledges it once rendered.
  useLayoutEffect(() => screen === "game" ? attachPlayback() : undefined, [screen, attachPlayback]);

  const [systemReducedMotion, setSystemReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setSystemReducedMotion(preference.matches);
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  const reducedMotion = settings.reducedMotion || systemReducedMotion;
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5500);
    return () => clearTimeout(timer);
  }, [notice, setNotice]);
  const loading = <div className="page-loading" role="status">
    <Rose className="loading-rose" />{game && screen === "game" ? "正在铺开地图…" : "加载中…"}
  </div>;

  return (
    <NumberMotionDisabled value={reducedMotion}>
      <div
        className={`app ${screen === "menu" ? (editorOpen ? "is-editor" : "is-menu") : "is-playing"} ${reducedMotion ? "reduce-motion" : ""}`}
        onContextMenu={suppressTouchContextMenu}
        onClickCapture={playInterfaceClick}
        onPointerDownCapture={warmSound}
        onClick={event => {
          if (event.defaultPrevented || !(event.target instanceof Element)) return;
          const button = event.target.closest("button:not(:disabled), summary");
          if (!button || button.closest("[inert]")) return;
          const cue = button.matches(".menu-page-back, [aria-label^='关闭'], .map-editor-back") ? "close" :
            button.matches("[role='switch']") ? "switch" :
            button.matches(".menu-actions button, .civ-card, summary, [aria-haspopup='dialog']") ? "open" : "click";
          playSound(cue, false, 0, event.clientX ? (event.clientX / innerWidth - .5) * .48 : 0);
        }}
      >
        <Suspense fallback={loading}>
          {screen === "game" ? game && (
            <GameScreen key={sessionId} game={game} reducedMotion={reducedMotion}
              dismissedResult={dismissedResult} onDismissResult={setDismissedResult} />
          ) : editorOpen ? (
            <MapEditor onClose={close} />
          ) : (
            <>
              <MainMenu onOpen={open} onCancel={close} />
              {opening && <div className="menu-pending" role="status">加载中…</div>}
              {Panel && <Panel onClose={close} />}
              {page !== "history" && notice && (
                <div className="toast" role="status">
                  <span>{notice}</span>
                  <button onClick={() => setNotice("")} aria-label="关闭通知">
                    <X size={15} />
                  </button>
                </div>
              )}
            </>
          )}
        </Suspense>
      </div>
    </NumberMotionDisabled>
  );
}
