import { useLayoutEffect, useRef } from "react";
import type { PointerEvent, ReactNode } from "react";
import { Maximize, Minus, Plus } from "lucide-react";

type Point = { x: number; y: number };

interface TechTreeViewportProps {
  balance: ReactNode;
  children: ReactNode;
  treeSize?: number;
  description?: string;
  minInitialScale?: number;
  /** Node position as percentages of the square canvas. */
  focusPoint?: Point;
}

function midpoint(points: Point[]): Point {
  if (points.length === 1) return points[0];
  return { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
}

function span([a, b]: Point[]) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function fitScale(view: HTMLElement, treeSize: number) {
  return Math.min(1, view.clientWidth / treeSize, view.clientHeight / treeSize);
}

function setScale(view: HTMLElement, treeSize: number, scale: number) {
  view.style.setProperty("--tech-scale", String(scale));
  view.style.setProperty("--tech-extent", `${treeSize * scale}px`);
}

function showCentered(view: HTMLElement, treeSize: number, scale: number) {
  setScale(view, treeSize, scale);
  view.scrollLeft = (view.scrollWidth - view.clientWidth) / 2;
  view.scrollTop = (view.scrollHeight - view.clientHeight) / 2;
}

function center(view: HTMLElement) {
  return { x: view.clientWidth / 2, y: view.clientHeight / 2 };
}

// Keep the same point on the tree under the moving pinch midpoint (or cursor).
function zoomAt(view: HTMLElement, treeSize: number, factor: number, from: Point, to: Point) {
  const oldScale = Number(view.style.getPropertyValue("--tech-scale")) || 1;
  const width = view.clientWidth, height = view.clientHeight;
  const fit = fitScale(view, treeSize);
  const scale = Math.min(2.4, Math.max(fit, oldScale * factor));
  const ratio = scale / oldScale;
  const oldExtent = treeSize * oldScale, extent = treeSize * scale;
  const x = view.scrollLeft + from.x - Math.max(oldExtent, width) / 2;
  const y = view.scrollTop + from.y - Math.max(oldExtent, height) / 2;
  if (scale !== oldScale) setScale(view, treeSize, scale);
  view.scrollLeft = Math.max(extent, width) / 2 + x * ratio - to.x;
  view.scrollTop = Math.max(extent, height) / 2 + y * ratio - to.y;
}

export function TechTreeViewport({
  balance, children, treeSize = 720, minInitialScale = .88, focusPoint,
  description = "选中节点查看详情，点底栏「研究」确认。",
}: TechTreeViewportProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const dragged = useRef(false);
  const lastScale = useRef<number | null>(null);
  const manualZoom = useRef(false);

  useLayoutEffect(() => {
    const view = viewport.current!;
    let previousFit = fitScale(view, treeSize);
    // Prefer a complete chart while the 16px labels still render at 10px or more.
    // On smaller screens, start with a readable view of the inner ring.
    const initialScale = (fit: number) => fit >= 10 / 16 ? fit : minInitialScale;
    showCentered(view, treeSize, Math.max(previousFit, lastScale.current ?? initialScale(previousFit)));
    const resize = new ResizeObserver(() => {
      const fit = fitScale(view, treeSize);
      if (fit === previousFit) return;
      const current = Number(view.style.getPropertyValue("--tech-scale"));
      // A desktop chart can fit without zooming out. Switching to portrait
      // should keep it legible unless the player explicitly asked to fit it.
      const scale = manualZoom.current ? (current <= previousFit ? fit : current) : initialScale(fit);
      showCentered(view, treeSize, Math.max(fit, scale));
      view.querySelector<HTMLElement>(".research-node[aria-pressed=true]")?.scrollIntoView({
        block: "nearest", inline: "nearest",
      });
      previousFit = fit;
    });
    resize.observe(view);
    function wheel(event: WheelEvent) {
      event.preventDefault();
      manualZoom.current = true;
      const rect = view.getBoundingClientRect();
      const anchor = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? view.clientHeight : 1;
      zoomAt(view, treeSize, Math.exp(-event.deltaY * unit * 0.00245), anchor, anchor);
    }
    view.addEventListener("wheel", wheel, { passive: false });
    return () => {
      const current = Number(view.style.getPropertyValue("--tech-scale"));
      // Keep full-tree mode after an edit that adds or removes a ring.
      lastScale.current = current <= previousFit ? 0 : current;
      view.removeEventListener("wheel", wheel);
      resize.disconnect();
    };
  }, [treeSize, minInitialScale]);

  useLayoutEffect(() => {
    if (!focusPoint) return;
    const view = viewport.current!;
    const scale = Number(view.style.getPropertyValue("--tech-scale"));
    const extent = treeSize * scale;
    // The tree is centered even when one dimension fits without scrolling.
    const x = Math.max(view.clientWidth, extent) / 2 + (focusPoint.x / 100 - .5) * extent;
    const y = Math.max(view.clientHeight, extent) / 2 + (focusPoint.y / 100 - .5) * extent;
    const margin = 52 * scale;
    if (x - margin >= view.scrollLeft && x + margin <= view.scrollLeft + view.clientWidth &&
        y - margin >= view.scrollTop && y + margin <= view.scrollTop + view.clientHeight) return;
    view.scrollLeft = x - view.clientWidth / 2;
    view.scrollTop = y - view.clientHeight / 2;
  }, [focusPoint, treeSize]);

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    const active = pointers.current;
    if (!active.size) dragged.current = false;
    if (active.size >= 2) return;
    active.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (active.size > 1) dragged.current = true;
    // Capture on the button itself so a stationary tap keeps its normal click.
    const target = (event.target as Element).closest("button") ?? event.currentTarget;
    target.setPointerCapture(event.pointerId);
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const active = pointers.current;
    const previous = active.get(event.pointerId);
    if (!previous) return;
    const view = event.currentTarget;
    const point = { x: event.clientX, y: event.clientY };
    const dx = point.x - previous.x, dy = point.y - previous.y;
    if (!dragged.current && dx * dx + dy * dy < 25) return;
    dragged.current = true;
    if (active.size === 1) {
      active.set(event.pointerId, point);
      view.scrollLeft -= dx;
      view.scrollTop -= dy;
      return;
    }
    const before = [...active.values()];
    active.set(event.pointerId, point);
    const after = [...active.values()];
    const rect = view.getBoundingClientRect();
    const localMidpoint = (points: Point[]) => {
      const point = midpoint(points);
      return { x: point.x - rect.left, y: point.y - rect.top };
    };
    manualZoom.current = true;
    zoomAt(view, treeSize, span(after) / Math.max(1, span(before)), localMidpoint(before), localMidpoint(after));
  }

  function release(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
  }

  function changeZoom(factor?: number) {
    manualZoom.current = true;
    const view = viewport.current!;
    if (factor) zoomAt(view, treeSize, factor, center(view), center(view));
    else showCentered(view, treeSize, fitScale(view, treeSize));
  }

  return <>
    <div className="tech-balance">
      {balance}
      <div className="tech-zoom-controls" role="group" aria-label="科技树视图">
        <button type="button" onClick={() => changeZoom(1 / 1.25)} aria-label="缩小科技树" title="缩小"><Minus size={17} /></button>
        <button type="button" onClick={() => changeZoom()} aria-label="显示完整科技树" title="显示完整科技树"><Maximize size={16} /></button>
        <button type="button" onClick={() => changeZoom(1.25)} aria-label="放大科技树" title="放大"><Plus size={17} /></button>
      </div>
    </div>
    <div ref={viewport} className="tech-viewport" tabIndex={0} role="region" aria-label="可平移缩放的科技树"
      aria-description={description}
      onPointerDownCapture={pointerDown} onPointerMove={pointerMove}
      onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
      onClickCapture={event => {
        if (dragged.current && event.detail > 0) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}>
      <div className="tech-stage">
        <div className="radial-tech-tree" style={{ width: treeSize, height: treeSize }}>{children}</div>
      </div>
    </div>
  </>;
}
