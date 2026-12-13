import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { Maximize2, Minus, Plus, X } from "lucide-react";
import { HEROES } from "../game/story/heroes";
import type { HeroId } from "../game";

interface Point { x: number; y: number }
interface View extends Point { scale: number }
const initial: View = { scale: 1, x: 0, y: 0 };
const origin = { x: 0, y: 0 };

function gesture(points: Map<number, Point>) {
  const [a, b] = points.values();
  return b
    ? { center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, distance: Math.hypot(b.x - a.x, b.y - a.y) }
    : { center: a, distance: 0 };
}

function PortraitViewer({ src, name, close }: { src: string; name: string; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const [view, setView] = useState(initial);
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    const reset = () => setView(initial);
    window.addEventListener("resize", reset);
    return () => {
      window.removeEventListener("resize", reset);
      node.close();
    };
  }, []);

  // The image fits inside the pane at 1×. Anchor each zoom to the point under
  // the pointer and clamp panning using the fitted image, not the window.
  function transform(factor: number, from: Point = origin, to: Point = from) {
    const { clientWidth: width, clientHeight: height } = pane.current!;
    const fit = Math.min(width / 2, height / 3);
    setView(previous => {
      const scale = Math.max(1, Math.min(5, previous.scale * factor));
      const project = (axis: "x" | "y", extent: number) => {
        const limit = Math.max(0, (extent * scale - (axis === "x" ? width : height)) / 2);
        const position = to[axis] + (previous[axis] - from[axis]) * scale / previous.scale;
        return Math.max(-limit, Math.min(limit, position));
      };
      return { scale, x: project("x", 2 * fit), y: project("y", 3 * fit) };
    });
  }

  function point(e: { clientX: number; clientY: number }): Point {
    const bounds = pane.current!.getBoundingClientRect();
    return { x: e.clientX - bounds.left - bounds.width / 2, y: e.clientY - bounds.top - bounds.height / 2 };
  }

  function move(e: PointerEvent) {
    const points = pointers.current;
    if (!points.has(e.pointerId)) return;
    const before = gesture(points);
    points.set(e.pointerId, point(e));
    const after = gesture(points);
    transform(before.distance ? after.distance / before.distance : 1, before.center, after.center);
  }

  return (
    <dialog ref={dialog} className="portrait-viewer" aria-label={`${name}立绘`} data-window-motion=""
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key === "+" || event.key === "=") transform(1.5);
        if (event.key === "-") transform(1 / 1.5);
        if (event.key === "0") setView(initial);
      }}
      onCancel={event => { event.preventDefault(); close(); }}>
      <header>
        <strong>{name}</strong>
        <button type="button" aria-label="缩小" disabled={view.scale <= 1} onClick={() => transform(1 / 1.5)}><Minus /></button>
        <button type="button" aria-label="还原大小" title="还原大小" onClick={() => setView(initial)}>
          {Number(view.scale.toFixed(1))}×
        </button>
        <button type="button" aria-label="放大" disabled={view.scale >= 5} onClick={() => transform(1.5)}><Plus /></button>
        <button type="button" aria-label="关闭立绘" autoFocus onClick={close}><X /></button>
      </header>
      <div ref={pane} className="portrait-stage" data-zoomed={view.scale > 1}
        onWheel={e => transform(Math.exp(-e.deltaY * .0025), point(e))}
        onDoubleClick={e => view.scale > 1 ? setView(initial) : transform(2, point(e))}
        onPointerDown={e => {
          if (e.button !== 0 || pointers.current.size >= 2) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, point(e));
        }}
        onPointerMove={move}
        onLostPointerCapture={e => pointers.current.delete(e.pointerId)}>
        <img src={src} alt={`${name}立绘`} draggable={false}
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }} />
      </div>
    </dialog>
  );
}

export function HeroPortrait({ id, number }: { id: HeroId; number: number }) {
  const [viewing, setViewing] = useState(false);
  const name = HEROES[id].name;
  const src = `./portraits/${id}.webp`;
  return (
    <>
      <button className="hero-portrait" type="button" aria-haspopup="dialog"
        aria-label={`查看${name}立绘`} onClick={() => setViewing(true)}>
        <span className="portrait-orbit" aria-hidden="true" />
        <span className="portrait-index" aria-hidden="true">№ {String(number).padStart(2, "0")}</span>
        <img src={src} alt={`${name}立绘`} draggable={false} />
        <span className="portrait-expand" aria-hidden="true"><Maximize2 size={17} /></span>
      </button>
      {viewing && <PortraitViewer src={src} name={name} close={() => setViewing(false)} />}
    </>
  );
}
