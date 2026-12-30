// WebKit may dispatch selectstart on the text node itself, including a seed
// displayed as code. Keep the native copy and editing menu on those surfaces.
export function allowsTextSelection(target: EventTarget | null) {
  const element = target instanceof Element ? target : target instanceof Node ? target.parentElement : null;
  return !!element?.closest('input, textarea, select, code, pre, [contenteditable]:not([contenteditable="false"])');
}

export function bindIosSelection(root: HTMLElement) {
  if (!document.documentElement.hasAttribute("data-ios")) return;

  function guard(event: Event) {
    if (!allowsTextSelection(event.target)) event.preventDefault();
  }
  root.addEventListener("selectstart", guard, true);
  root.addEventListener("dragstart", guard, true);

  // The board uses Pointer Events for taps, pan and pinch. Bind the fallback
  // only to its live canvas so scrollable menus keep passive touch handling.
  // addEventListener deduplicates the same callback on subsequent contacts.
  function boardMove(event: TouchEvent) {
    if (event.cancelable) event.preventDefault();
  }
  root.addEventListener("touchstart", event => {
    const target = event.target;
    if (target instanceof HTMLCanvasElement && target.closest(".game-scene"))
      target.addEventListener("touchmove", boardMove, { passive: false });
  }, { capture: true, passive: true });
}
