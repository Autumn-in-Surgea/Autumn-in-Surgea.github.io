import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function OrderRail({ children }: { children: ReactNode }) {
  const rail = useRef<HTMLDivElement>(null);
  // Both arrows share a fixed gutter. It must not change as the user scrolls.
  const [page, setPage] = useState({ back: false, next: false });
  useLayoutEffect(() => {
    const el = rail.current!;
    const measure = () => {
      // Fit complete columns at rest. Buttons containing descriptions keep
      // their natural width when the rail includes a status line or skill.
      const minimum = el.querySelector(".hud-action-upkeep") ? (innerWidth < 720 && innerHeight > 480 ? 96 : 114) : 92;
      const count = Math.max(1, Math.floor((el.clientWidth - 4) / minimum));
      if (el.style.getPropertyValue("--visible-orders") !== String(count))
        el.style.setProperty("--visible-orders", String(count));
      const back = el.scrollLeft > 1;
      const next = el.scrollLeft < el.scrollWidth - el.clientWidth - 1;
      setPage(old => old.back === back && old.next === next ? old : { back, next });
    };
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey || !event.deltaY || event.deltaX ||
          el.scrollWidth <= el.clientWidth) return;
      event.preventDefault();
      const delta = event.deltaY * (event.deltaMode === 1 ? 28 : event.deltaMode === 2 ? el.clientWidth : 1);
      el.scrollBy({ left: delta, behavior: "instant" });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);
    measure();
    el.addEventListener("scroll", measure);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", measure);
      el.removeEventListener("wheel", wheel);
    };
  }, [children]);
  function step(direction: number) {
    const el = rail.current!;
    el.scrollBy({ left: direction * (el.clientWidth - 4) });
  }
  const overflow = page.back || page.next;
  return (
    <div className="hud-order-rail" data-scroll={overflow}>
      {overflow && <button type="button" aria-label="上一组操作" className="hud-rail-arrow" disabled={!page.back}
        onClick={() => step(-1)}><ChevronLeft size={19} aria-hidden="true" /></button>}
      <div ref={rail} className="hud-selection-actions" role="group" aria-label="所选对象操作">
        {children}
      </div>
      {overflow && <button type="button" aria-label="下一组操作" className="hud-rail-arrow" disabled={!page.next}
        onClick={() => step(1)}><ChevronRight size={19} aria-hidden="true" /></button>}
    </div>
  );
}

// Keep the preview in the app layer, out of the scroller. A mouse or keyboard
// leaves on blur. A touch user can release to read without issuing the order.
export function OrderPreview({ button, children, close }: {
  button: HTMLButtonElement;
  children: ReactNode;
  close: () => void;
}) {
  const tip = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const box = tip.current!;
    const anchor = button.getBoundingClientRect();
    const top = button.closest(".hud-selection")?.getBoundingClientRect().top ?? anchor.top;
    const room = anchor.top - 3;
    box.style.maxHeight = Math.max(room - 18, 56) + "px";
    box.style.left = Math.max(8, Math.min(innerWidth - box.offsetWidth - 8, anchor.left + (anchor.width - box.offsetWidth) / 2)) + "px";
    box.style.top = Math.max(10, top - box.offsetHeight - 8) + "px";
    const leave = (e: Event) => {
      if (!(e.target instanceof Node) || !button.contains(e.target)) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    window.addEventListener("keydown", escape, true);
    window.addEventListener("pointerdown", leave, true);
    window.addEventListener("focusin", leave, true);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("keydown", escape, true);
      window.removeEventListener("pointerdown", leave, true);
      window.removeEventListener("focusin", leave, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [button, close]);
  return createPortal(<aside ref={tip} aria-hidden="true" className="hud-order-preview">{children}</aside>,
    button.closest(".app") ?? document.body);
}

export function useOrderPreview(enabled: boolean) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const press = useRef<{ x: number; y: number } | undefined>(undefined);
  const consumed = useRef(false);
  function stop() {
    window.clearTimeout(timer.current);
    press.current = undefined;
  }
  useLayoutEffect(() => {
    if (!enabled) setAnchor(null);
    return stop;
  }, [enabled]);
  const handlers: React.ButtonHTMLAttributes<HTMLButtonElement> = {
    onPointerEnter(e) {
      if (e.pointerType !== "mouse") return;
      const button = e.currentTarget;
      stop();
      timer.current = window.setTimeout(() => setAnchor(button), 240);
    },
    onPointerLeave(e) {
      stop();
      if (e.pointerType === "mouse") setAnchor(null);
    },
    onFocus(e) {
      if (!e.currentTarget.matches(":focus-visible") && document.documentElement.dataset.input !== "pad") return;
      const button = e.currentTarget;
      stop();
      timer.current = window.setTimeout(() => setAnchor(button), 105);
    },
    onBlur() { stop(); setAnchor(null); },
    onPointerDown(e) {
      stop();
      consumed.current = false;
      if (e.pointerType === "mouse") return;
      const button = e.currentTarget;
      press.current = { x: e.clientX, y: e.clientY };
      timer.current = window.setTimeout(() => {
        consumed.current = true;
        setAnchor(button);
      }, 350);
    },
    onPointerMove(e) {
      if (press.current && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 8) stop();
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onClickCapture(e) {
      stop();
      if (consumed.current && e.detail !== 0) {
        e.preventDefault();
        e.stopPropagation();
        consumed.current = false;
      } else setAnchor(null);
    },
    onContextMenu(e) { e.preventDefault(); },
  };
  return { anchor, handlers: enabled ? handlers : undefined, setAnchor };
}
