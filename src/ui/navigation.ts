import { useEffect } from "react";

type Direction = "Up" | "Down" | "Left" | "Right";
interface Box { left:number; right:number; top:number; bottom:number }
export type BoardInput = {dx:number;dy:number} | "confirm" | "cancel" | "release";
export const navigationEvent = "surgea-board-input";
function boardAction(detail: BoardInput) {
  window.dispatchEvent(new CustomEvent(navigationEvent, { detail }));
}

// Score the near edges, so a wide button can be reached from either end of a row.
export function travelScore(a:Box,b:Box,direction:Direction):number {
  const row = direction==="Left" || direction==="Right";
  const sign = direction==="Left" || direction==="Up" ? -1 : 1;
  const x = (b.left+b.right-a.left-a.right)/2;
  const y = (b.top+b.bottom-a.top-a.bottom)/2;
  const forward = sign*(row ? x : y);
  if (forward<3) return Infinity;
  const gap = row ? Math.max(0,b.top-a.bottom,a.top-b.bottom) : Math.max(0,b.left-a.right,a.left-b.right);
  const side = Math.abs(row ? y : x);
  return forward + 3*gap + .4*side + gap*gap / forward;
}

// Eight directions in screen space. On this board +X points up and right.
export function stickStep(x:number,y:number): {dx:number;dy:number}|null {
  if (Math.hypot(x,y)<.56) return null;
  const angle = Math.round(Math.atan2(y,x)*4/Math.PI)*Math.PI/4;
  return {dx:Math.sign(Math.round(Math.cos(angle)-Math.sin(angle))),
          dy:Math.sign(Math.round(Math.cos(angle)+Math.sin(angle)))};
}

const modal = '[role="dialog"][aria-modal="true"]:not([inert])';
const controls = 'button:enabled,summary,a[href],input:enabled:not([type=hidden]),select:enabled,textarea:enabled,[tabindex="0"]';
function activeSurface() {
  return document.querySelector("dialog[open]") ?? Array.from(document.querySelectorAll(modal)).at(-1) ?? document.querySelector(".app");
}
function moveFocus(dir:Direction) {
  const surface = activeSurface();
  if (!surface) return false;
  const list = Array.from(surface.querySelectorAll<HTMLElement>(controls)).filter(el=>
    el.tabIndex>=0 && !el.closest("[inert], [hidden], [aria-hidden=true], .interface-window-exit") &&
    el.getClientRects().length && getComputedStyle(el).visibility==="visible");
  const active = list.find(el=>el===document.activeElement);
  let next: HTMLElement|undefined;
  if (active) {
    const a = active.getBoundingClientRect();
    let best = Infinity;
    for (const el of list) {
      if (el===active) continue;
      const score = travelScore(a,el.getBoundingClientRect(),dir);
      if (score<best) { best=score; next=el; }
    }
  } else {
    next = list.find(el=>el.matches(".menu-major,.hud-selection-actions button,.desk-settings nav [aria-pressed=true],.event-notice .primary")) ??
      list.find(el=>el.closest(".menu-page-content,.hud-command-inner")) ?? list[0];
  }
  if(!next) return false;
  next.focus({preventScroll:true});
  next.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
  return true;
}

export function arrowFocus(event: KeyboardEvent) {
  if((event.target instanceof HTMLElement && event.target.matches(".tech-viewport")) || event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey ||
    !(event.target instanceof HTMLElement) || event.target.closest('textarea,select,input,[contenteditable=true]')) return;
  const dir = /^Arrow(Up|Down|Left|Right)$/.exec(event.key)?.[1] as Direction|undefined;
  if(dir && moveFocus(dir)) event.preventDefault();
}

function goBack() {
  const surface = activeSurface();
  if (surface instanceof HTMLDialogElement) {
    if (surface.matches(".event-notice")) surface.querySelector<HTMLButtonElement>(".primary")?.click();
    else if (surface.dispatchEvent(new Event("cancel",{cancelable:true}))) surface.close();
  } else if (surface?.matches(modal)) {
    surface.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true,cancelable:true}));
  } else if (surface?.matches(".is-editor")) surface.querySelector<HTMLButtonElement>(".map-editor-back")?.click();
  else boardAction("cancel");
}

function adjust(el:HTMLElement,direction:Direction) {
  const row=el.closest<HTMLElement>("[data-step-row]");
  const horizontal = direction==="Right" || direction==="Left";
  if (row && (row.dataset.stepRow!=="column")===horizontal) {
    return !el.dispatchEvent(new KeyboardEvent("keydown",{key:"Arrow"+direction,bubbles:true,cancelable:true}));
  }
  if (!horizontal) return false;
  const step = direction==="Right" ? 1 : -1;
  if (el instanceof HTMLInputElement && el.type==="range") {
    step>0 ? el.stepUp(5) : el.stepDown(5);
    el.dispatchEvent(new Event("input",{bubbles:true}));
  } else if(el instanceof HTMLSelectElement) {
    let i=el.selectedIndex+step;
    while (el.options[i]?.disabled) i+=step;
    if (el.options[i]) {
      el.selectedIndex=i;
      el.dispatchEvent(new Event("change",{bubbles:true}));
    }
  } else return false;
  return true;
}

// Only run a polling loop with an attached standard-layout gamepad and a focused window.
export function useNavigation() {
  useEffect(()=>{
    let frame = 0, held = "", nextAt = 0, previous = new Set<number>();
    const root = document.documentElement;
    const reset = () => {
      cancelAnimationFrame(frame);
      frame=0; held=""; previous=new Set();
      if (root.dataset.input==="pad") boardAction("release");
      delete root.dataset.input;
    };
    const tick = (now:number) => {
      let pad: Gamepad|null|undefined;
      try { pad = Array.from(navigator.getGamepads()).find(p=>p?.connected && p.mapping==="standard"); }
      catch { reset(); return; }
      if (!pad || document.hidden) { reset(); return; }
      frame=requestAnimationFrame(tick);
      if (!held && !previous.size && !pad.buttons.some(b=>b.pressed) &&
          Math.hypot(pad.axes[0]??0,pad.axes[1]??0)<.56) return;
      const keys = new Set(pad.buttons.flatMap((b,i)=>b.pressed ? [i] : []));
      const pressed = (id:number)=>keys.has(id) && !previous.has(id);
      const stick = stickStep(pad.axes[0]??0,pad.axes[1]??0);
      const dir = (["Up","Down","Left","Right"] as const).find((_,i)=>keys.has(i+12));
      if (!stick && !keys.size) {held=""; previous=keys; return;}
      if (root.dataset.input!=="pad") root.dataset.input="pad";
      const surface = activeSurface();
      const board = surface?.matches(".is-playing");
      const el = document.activeElement;
      const action = dir || (stick && (board ? `${stick.dx},${stick.dy}` :
        (Math.abs(pad.axes[0])>Math.abs(pad.axes[1]) ? pad.axes[0]>0?"Right":"Left" : pad.axes[1]>0?"Down":"Up"))) ||
          (keys.has(4)?"out":keys.has(5)?"in":"");
      if (pressed(1)) goBack();
      else if (pressed(9) && board) document.querySelector<HTMLButtonElement>(".hud-settings,.view-exit")?.click();
      else if (pressed(3) && board) document.querySelector<HTMLButtonElement>(".hud-units")?.click();
      else if (pressed(2) && board) document.querySelector<HTMLButtonElement>('[aria-keyshortcuts="T"]')?.click();
      else if (pressed(0)) {
        if (el instanceof HTMLElement && el.matches(controls) && surface?.contains(el)) el.click();
        else if (board) boardAction("confirm");
        else moveFocus("Down");
      } else if (action && (action!==held || now>=nextAt)) {
        nextAt=now+(action===held ? 112 : 300);
        if (action==="in" || action==="out") {
          const area=surface?.querySelector<HTMLElement>(board?".game-scene canvas":".tech-viewport");
          if (area) {
            const r=area.getBoundingClientRect();
            area.dispatchEvent(new WheelEvent("wheel",{deltaY:action==="in"?-92:92,clientX:r.left+r.width/2,clientY:r.top+r.height/2,bubbles:true,cancelable:true}));
          }
        } else if (board && stick && !dir) {
          if (el instanceof HTMLElement) el.blur();
          boardAction(stick);
        } else {
          if(board) boardAction("release");
          if (!(el instanceof HTMLElement && adjust(el,action as Direction)))
            moveFocus(action as Direction);
        }
      }
      held=action;
      previous=keys;
    };
    const wake=()=>{
      if (!frame && !document.hidden && document.hasFocus() && typeof navigator.getGamepads === "function")
        frame=requestAnimationFrame(tick);
    };
    const point=()=>{
      if(root.dataset.input==="pad") boardAction("release");
      delete root.dataset.input;
    };
    const key=(event:KeyboardEvent)=>{ if (event.isTrusted) point(); arrowFocus(event); };
    window.addEventListener("keydown",key);
    window.addEventListener("pointerdown",point,true);
    window.addEventListener("gamepadconnected",wake);
    window.addEventListener("blur",reset);
    window.addEventListener("focus",wake);
    wake();
    return ()=>{
      reset();
      window.removeEventListener("keydown",key);
      window.removeEventListener("pointerdown",point,true);
      window.removeEventListener("gamepadconnected",wake);
      window.removeEventListener("blur",reset);
      window.removeEventListener("focus",wake);
    };
  },[]);
}
