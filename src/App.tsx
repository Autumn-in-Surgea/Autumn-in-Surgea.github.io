import { lazy, Suspense, useEffect, useLayoutEffect, useState, useTransition } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { X } from "lucide-react";
import { useGameStore } from "./store/gameStore";
import { MainMenu, About, type MenuPage } from "./ui/Menu";
import { NumberMotionDisabled } from "./ui/AnimatedNumber";
import { playInterfaceClick } from "./ui/interfaceMotion";

const GameScreen = lazy(() => import("./ui/GameScreen"));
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
  const loading = <div className="page-loading" role="status">加载中…</div>;

  return (
    <NumberMotionDisabled value={reducedMotion}>
      <div
        className={`app ${screen === "menu" ? (editorOpen ? "is-editor" : "is-menu") : "is-playing"} ${reducedMotion ? "reduce-motion" : ""}`}
        data-menu-theme={settings.menuTheme}
        onContextMenu={suppressTouchContextMenu}
        onClickCapture={playInterfaceClick}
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
