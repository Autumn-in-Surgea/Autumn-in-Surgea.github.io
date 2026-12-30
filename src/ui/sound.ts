import type { Action, GameState, UnitType } from "../game/types";
import type { Strike } from "../scene/combatMotion";
import type { PlaybackStep } from "../store/actionPlayback";
import { freshCombatEvents, freshPlaybackEvents, witnessedMoves } from "../workers/combatEvents";
import { client } from "../client/native";
import clips from "../assets/audio/tabletop.json";

const sheet = new URL("../assets/audio/tabletop.wav", import.meta.url).href;
type Sample = keyof typeof clips;
type Layer = [sample: Sample, volume: number, speed?: number, delayMs?: number];
// Variants share the same materials: glazed tokens, wooden bases, paper,
// metal fittings and the sounds of the actual surface underneath a piece.
const layers = {
  click: [["tap", .24, 1.12]],
  select: [["pop", .32, 1.18], ["key", .12, 1.3, 16]],
  open: [["paper", .32, 1.75], ["knock", .26, 1.12]],
  close: [["leaf", .28, 1.88], ["tap", .2, .95]],
  switch: [["key", .27, 1.32], ["pop", .21, 1.25, 32]],
  cancel: [["latch", .3, .89], ["tap", .18, .8, 68]],
  deny: [["wood", .18, .7], ["tap", .22, .75, 47]],
  move: [["step", .31, 1.35], ["grit", .53, 1.48, 61], ["pop", .24, .88, 134]],
  ride: [["knock", .26, .79], ["tap", .27, .83, 44], ["grit", .46, 1.5, 95], ["tap", .3, .76, 121]],
  sail: [["water", .17, .88], ["splash", .48, 1.35, 52]],
  attack: [["leaf", .47, 2.6], ["knock", .52, .72, 54], ["grit", .5, .97, 68]],
  volley: [["latch", .26, .68], ["grit", .6, .71, 54], ["knock", .46, .56, 102]],
  cannon: [["cannon", .53], ["latch", .12, .82, 104]],
  loss: [["pop", .29, .88], ["beads", .16, 1.51, 38]],
  harvest: [["leaf", .31, 1.64], ["pop", .31, 1.18], ["pin", .34, 1.14, 85]],
  build: [["knock", .3, .92], ["key", .32, .88, 72], ["wood", .19, 1.22, 153]],
  road: [["grit", .44, 1.3], ["knock", .34, 1.17, 76]],
  forest: [["leaf", .52, 1.15], ["pop", .28, 1.11, 109]],
  recruit: [["latch", .35, 1.18], ["knock", .36, 1.07, 56], ["pin", .28, .94, 114]],
  capture: [["paper", .34, 1.12], ["wood", .3, 1.11, 52], ["bell", .48, .89, 136]],
  level: [["beads", .14, 1.8], ["pop", .3, 1.26, 67], ["bell", .38, 1.26, 139]],
  heal: [["water", .16, 1.33], ["bell", .27, 1.42, 83]],
  research: [["paper", .29, 1.23], ["pin", .3, .89, 48], ["bell", .46, 1.12, 144]],
  treaty: [["paper", .47, 1.17], ["wood", .26, .9, 138], ["tap", .22, 1.07, 175]],
  spy: [["leaf", .49, 1.94], ["latch", .33, 1.37, 123]],
  turn: [["paper", .29, 1.24], ["wood", .19, .88, 18]],
  ready: [["pin", .26, .87], ["bell", .39, 1.03, 86]],
  victory: [["paper", .37, 1.24], ["wood", .25, 1.09, 31], ["bell", .48, .97, 170]],
  defeat: [["paper", .34, .88], ["wood", .25, .65, 80]],
} satisfies Record<string, Layer[]>;
export type Cue = keyof typeof layers;

// Soft, short resonances behind the tactile sounds. Each pair is a single
// struck object with a slightly inharmonic overtone and a quick pitch bend.
const body: Partial<Record<Cue, [number, number, number, number, number]>> = {
  select: [660, 770, .07, .036, 0], open: [379, 495, .13, .038, 0],
  click: [490, 441, .047, .025, 0], deny: [221, 144, .12, .044, 0],
  move: [330, 380, .086, .04, 125], attack: [169, 65, .21, .14, 52],
  volley: [125, 53, .3, .16, 45], loss: [616, 218, .16, .057, 7],
  cannon: [141, 46, .39, .115, 6],
  build: [403, 493, .19, .052, 138], capture: [450, 471, .54, .069, 123],
  harvest: [823, 922, .17, .055, 88], forest: [460, 570, .16, .034, 86],
  level: [601, 812, .37, .054, 114], heal: [646, 873, .29, .041, 48],
  research: [958, 992, .39, .053, 137], ready: [653, 665, .46, .06, 77],
  turn: [355, 315, .26, .044, 0], recruit: [382, 421, .17, .05, 89],
  victory: [550, 571, .9, .074, 150], defeat: [329, 241, .67, .063, 85],
};

export function renderCue(bus: AudioNode, samples: AudioBuffer | undefined, cue: Cue, start: number, pitch = 1) {
  const ctx = bus.context;
  if (samples) for (const [name, volume, rate = 1, offset = 0] of layers[cue]) {
    const [from, duration] = clips[name];
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = samples;
    source.playbackRate.value = pitch * rate;
    gain.gain.value = volume;
    source.connect(gain).connect(bus);
    source.start(start + offset / 1000, from, duration);
  }
  const resonator = body[cue] ?? (!samples ? body.click : undefined);
  if (!resonator) return;
  const [hz, target, length, strength, delay] = resonator;
  for (const harmonic of [1, 2.016]) {
    const wave = ctx.createOscillator(), envelope = ctx.createGain();
    const t = start + delay / 1000, d = length / harmonic;
    wave.frequency.setValueAtTime(hz * harmonic * pitch, t);
    wave.frequency.exponentialRampToValueAtTime(target * harmonic * pitch, t + d * .54);
    envelope.gain.setValueAtTime(0, t);
    envelope.gain.linearRampToValueAtTime(harmonic === 1 ? strength : strength * .21, t + .004);
    envelope.gain.exponentialRampToValueAtTime(.00001, t + d);
    wave.connect(envelope).connect(bus);
    wave.start(t);
    wave.stop(t + d);
  }
}

type Engine = { context: AudioContext; mix: GainNode; stalledAt?: number };
let engine: Engine | undefined;
let samples: AudioBuffer | undefined;
let probe: ReturnType<typeof setTimeout> | undefined;
let muted = false, haptics = true, level = .7;
let last = -Infinity, lastObserver = -Infinity, lastHaptic = -Infinity;

function applyVolume() {
  if (!engine || engine.context.state === "closed") return;
  const { context, mix } = engine;
  mix.gain.setTargetAtTime(muted || document.hidden ? 0 : level, context.currentTime, .009);
}

function stopProbe() {
  clearTimeout(probe);
  probe = undefined;
}

function releaseEngine() {
  stopProbe();
  if (!engine) return;
  const { context } = engine;
  engine = undefined;
  context.onstatechange = null;
  if (context.state !== "closed") void context.close().catch(() => {});
}

function resume(context: AudioContext) {
  // WebKit also reports "interrupted" for calls and audio route changes.
  if (engine?.context !== context || muted || document.hidden ||
      context.state === "running" || context.state === "closed") return;
  void context.resume().catch(() => {}); // retry from the next trusted gesture
}

// Some iOS sessions return from the background as "running" with a frozen
// audio clock. Check only after activity, at most twice, never poll at idle.
function checkClock(current: Engine, retried = false) {
  const { context } = current;
  if (probe !== undefined || !document.documentElement.hasAttribute("data-ios")) return;
  const start = context.currentTime;
  probe = setTimeout(() => {
    probe = undefined;
    if (engine !== current || muted || document.hidden || context.currentTime !== start ||
        context.state === "closed" || String(context.state) === "interrupted") return;
    if (retried) {
      current.stalledAt = start;
      return;
    }
    if (context.state === "running") {
      void context.suspend().then(() => resume(context)).catch(() => {});
    } else resume(context);
    checkClock(current, true);
  }, 350);
}

function restoreSound() {
  applyVolume();
  if (muted || document.hidden) return stopProbe();
  if (!engine || engine.context.state === "closed") return;
  resume(engine.context);
  checkClock(engine);
}

export function bindSoundLifecycle() {
  window.addEventListener("keydown", warmSound, true);
  // Touch end can authorize audio when pointer down could not.
  window.addEventListener("touchend", warmSound, { capture: true, passive: true });
  document.addEventListener("visibilitychange", restoreSound);
  window.addEventListener("pageshow", restoreSound);
  window.addEventListener("focus", restoreSound);
  return () => {
    releaseEngine();
    window.removeEventListener("keydown", warmSound, { capture: true });
    window.removeEventListener("touchend", warmSound, { capture: true });
    document.removeEventListener("visibilitychange", restoreSound);
    window.removeEventListener("pageshow", restoreSound);
    window.removeEventListener("focus", restoreSound);
  };
}

export function configureSound(settings: { sound: boolean; volume: number; haptics: boolean }) {
  muted = !settings.sound || settings.volume === 0;
  level = Math.pow(settings.volume / 100, 1.3) * .94;
  haptics = settings.haptics;
  restoreSound();
}

export function warmSound() {
  if (muted || document.hidden) return;
  try {
    if (engine && (engine.context.state === "closed" || engine.stalledAt === engine.context.currentTime)) {
      releaseEngine();
    }
    if (!engine) {
      const context = new AudioContext({ latencyHint: "interactive" });
      const mix = context.createGain(), limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -13;
      limiter.knee.value = 8;
      limiter.ratio.value = 5;
      limiter.attack.value = .003;
      limiter.release.value = .12;
      mix.gain.value = level;
      mix.connect(limiter).connect(context.destination);
      engine = { context, mix };
      context.onstatechange = () => {
        if (engine?.context === context) restoreSound();
      };
      if (!samples) void fetch(sheet).then(r => r.arrayBuffer()).then(data => context.decodeAudioData(data))
        .then(decoded => { samples = decoded; })
        .catch(() => {}); // retain the short resonances on a decoding failure
    }
    resume(engine.context);
    checkClock(engine);
  } catch { /* audio is optional on restricted devices */ }
}

export function playSound(cue: Cue, observer = false, delay = 0, pan = 0) {
  if (typeof document === "undefined" || document.hidden) return;
  const now = performance.now();
  if (observer && cue !== "cannon" && (now - lastObserver < 185 || now - last < 85)) return;
  if (!observer && now - last < 33 && ["click", "open", "close", "switch"].includes(cue)) return;
  if (!observer && haptics && client?.vibrate && now - lastHaptic > 70 && delay === 0) {
    client.vibrate(cue === "attack" || cue === "volley" || cue === "cannon" ? "impact" :
      ["capture", "level", "research", "victory", "build"].includes(cue) ? "success" : "tap");
    lastHaptic = now;
  }
  if (muted) return;
  if (observer) lastObserver = now;
  else last = now;
  if (!engine && navigator.userActivation?.hasBeenActive === false) return;
  warmSound();
  if (!engine) return;
  const { context, mix } = engine;
  if (context.state !== "running") return;
  // Spatial cues are subtle and only use a witnessed position.
  const gain = context.createGain();
  gain.gain.value = observer ? .46 : 1;
  if (pan && context.createStereoPanner) {
    const balance = context.createStereoPanner();
    balance.pan.value = Math.max(-.38, Math.min(.38, pan));
    gain.connect(balance).connect(mix);
  } else gain.connect(mix);
  renderCue(gain, samples, cue, context.currentTime + delay, .965 + Math.random() * .07);
}

function moveCue(game: GameState, tileId: number, unitId: string): Cue {
  const terrain = game.tiles[tileId]?.terrain;
  if (terrain === "shallow" || terrain === "deep") return "sail";
  return game.units.find(u => u.id === unitId)?.type === "rider" ? "ride" : "move";
}

function attackCue(weapon?: UnitType): Cue {
  switch (weapon) {
    case "catapult": case "bomber": case "giant": case "juggernaut": return "cannon";
    case "knight": return "volley";
    default: return "attack";
  }
}

// Shots use the board clock so camera travel, fast replay and retaliation
// stay in sync. Several witnessed casualties can share one salvo.
export function cannonLaunches(before: GameState, after: GameState, strikes: readonly Strike[]) {
  if (!strikes.length) return [];
  const salvos = new Map<number | string, number>();
  for (const event of freshCombatEvents(before, after)) {
    const hit = event.combat!;
    if (attackCue(hit.weapon) !== "cannon") continue;
    const strike = strikes.find(s => s.id === event.id);
    if (!strike) continue;
    const id = hit.kind === "stomp" ? `stomp-${event.unitId}` : hit.volleyId ?? event.id;
    if (!salvos.has(id)) salvos.set(id, strike.launch);
  }
  return [...salvos.values()].sort((a, b) => a - b);
}

export function actionCue(action: Action, game: GameState): Cue {
  switch (action.type) {
    case "MOVE": return moveCue(game, action.to, action.unitId);
    case "ATTACK": return attackCue(game.units.find(u => u.id === action.unitId)?.type);
    case "TRAIN": case "REACTIVATE": return "recruit";
    case "UPGRADE_NAVAL": return "sail";
    case "BUILD": return action.building === "port" ? "sail" : "build";
    case "ROAD": return "road";
    case "GROW_FOREST": case "BURN_FOREST": return "forest";
    case "DESTROY": case "REMOVE_ROAD": case "DISBAND": case "CANCEL_NAVAL_UPGRADE": case "CANCEL_TRAINING": return "cancel";
    case "INFILTRATE": case "CONVERT": return "spy";
    case "HEAL": case "HEAL_OTHERS": return "heal";
    case "CAPTURE": return "capture";
    case "CITY_REWARD": case "PROMOTE": return "level";
    case "HARVEST": case "EXAMINE": return "harvest";
    case "STORY_CHOICE": case "PEACE": case "EMBASSY": case "BREAK_PEACE": case "DECLINE_PEACE": return "treaty";
    case "RESEARCH": return "research";
    case "END_TURN": return "turn";
    default: return "click";
  }
}

/** Never use the opponent's command, its destination or raw event list as
 * sound input. A shortened replay and a silent fog are presentation rules. */
export function observedCue(step: PlaybackStep, game: GameState): Cue | null {
  if (step.focusTile === null) return null;
  const before = step.previousGame;
  const hit = freshCombatEvents(before, game)[0]?.combat;
  if (hit) return attackCue(hit.weapon);
  const effects = freshPlaybackEvents(before, game);
  if (effects.some(e => e.type === "capture")) return "capture";
  if (effects.some(e => e.type === "upgrade")) return "level";
  const move = witnessedMoves(before, game).find(m => m.path.length);
  if (move) return moveCue(game, move.path[0], move.unitId);
  return step.structures.size ? "build" : null;
}
