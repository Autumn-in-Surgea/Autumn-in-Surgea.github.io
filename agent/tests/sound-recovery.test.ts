import { afterEach, beforeEach, expect, it, vi } from "vitest";

// Keep the audio clock independent of timers. An interrupted iOS session
// can be labelled "running" for seconds while currentTime stays unchanged.
const contexts: FakeContext[] = [];
class FakeContext {
  state = "running";
  currentTime = 0;
  onstatechange: (() => void) | null = null;
  volume = { value: 0, setTargetAtTime: vi.fn((value: number) => { this.volume.value = value; }) };
  suspend = vi.fn(async () => { this.state = "suspended"; });
  resume = vi.fn(async () => { this.state = "running"; });
  close = vi.fn(async () => { this.state = "closed"; });
  constructor() { contexts.push(this); }
  createGain() { return { gain: this.volume, connect: (next: unknown) => next }; }
  createDynamicsCompressor() {
    return { threshold: {}, knee: {}, ratio: {}, attack: {}, release: {}, connect() {} };
  }
  async decodeAudioData() { return {}; }
  change(state: string) {
    this.state = state;
    this.onstatechange?.();
  }
}

let sound: typeof import("../../src/ui/sound");
let unbind: () => void;
let page: EventTarget & { hidden: boolean };
const enabled = { sound: true, volume: 72, haptics: false };
const fire = (event: string) => window.dispatchEvent(new Event(event));
function hide(hidden: boolean) {
  page.hidden = hidden;
  page.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers();
  contexts.length = 0;
  page = Object.assign(new EventTarget(), {
    hidden: false, documentElement: { hasAttribute: (name: string) => name === "data-ios" },
  });
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", page);
  vi.stubGlobal("navigator", { userActivation: { hasBeenActive: false } });
  vi.stubGlobal("AudioContext", FakeContext);
  vi.stubGlobal("fetch", vi.fn(async () => ({ arrayBuffer: async () => new ArrayBuffer(0) })));
  sound = await import("../../src/ui/sound");
  sound.configureSound(enabled);
  unbind = sound.bindSoundLifecycle();
});

afterEach(() => {
  unbind();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("等待首次手势授权，前后台切换与回放提示不会提前启动声音", () => {
  hide(true);
  fire("touchend");
  hide(false);
  fire("pageshow");
  fire("focus");
  sound.playSound("ready");
  expect(contexts).toHaveLength(0);
  fire("touchend");
  expect(contexts).toHaveLength(1);
});

it.each([{ sound: false, volume: 72 }, { sound: true, volume: 0 }])(
  "后台和静音时不会重新唤醒音频，解除静音后恢复音量 %o", settings => {
    fire("keydown");
    const [context] = contexts;
    const initial = context.volume.value;
    expect(initial).toBeGreaterThan(0);
    hide(true);
    context.change("suspended");
    fire("focus");
    expect(context.volume.value).toBe(0);
    expect(context.resume).not.toHaveBeenCalled();
    hide(false);
    expect(context.volume.value).toBe(initial);
    expect(context.resume).toHaveBeenCalledTimes(1);
    sound.configureSound({ ...enabled, ...settings });
    context.change("interrupted");
    fire("touchend");
    fire("pageshow");
    expect(context.volume.value).toBe(0);
    expect(context.resume).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
    sound.configureSound(enabled);
    expect(context.volume.value).toBe(initial);
    expect(context.resume).toHaveBeenCalledTimes(2);
  },
);

it("系统中断后恢复被拒则等下一次触摸，避免反复重建", async () => {
  sound.warmSound();
  const [context] = contexts;
  context.resume.mockRejectedValueOnce(new Error("NotAllowedError"));
  context.change("interrupted");
  await vi.advanceTimersByTimeAsync(1500);
  expect(context.resume).toHaveBeenCalledTimes(1);
  fire("touchend");
  expect(context.state).toBe("running");
  expect(contexts).toHaveLength(1);
  expect(context.suspend).not.toHaveBeenCalled();
});

it("从后台恢复后时钟正常，重复触摸与聚焦复用同一个上下文", async () => {
  fire("touchend");
  const [context] = contexts;
  hide(true);
  hide(false);
  fire("pageshow");
  fire("focus");
  context.currentTime += .2;
  await vi.advanceTimersByTimeAsync(1200);
  expect(vi.getTimerCount()).toBe(0);
  fire("touchend");
  expect(context.suspend).not.toHaveBeenCalled();
  expect(contexts).toHaveLength(1);
});

it.each(["closed", "frozen"])("上下文 %s 后只在下次触摸时重建，复用已解码音库", async state => {
  fire("touchend");
  const [context] = contexts;
  if (state === "closed") context.change("closed");
  await vi.advanceTimersByTimeAsync(1500);
  expect(context.suspend).toHaveBeenCalledTimes(state === "closed" ? 0 : 1);
  expect(context.resume).toHaveBeenCalledTimes(state === "closed" ? 0 : 1);
  expect(vi.getTimerCount()).toBe(0);
  expect(contexts).toHaveLength(1);
  fire("touchend");
  expect(contexts).toHaveLength(2);
  expect(context.onstatechange).toBeNull();
  expect(context.close).toHaveBeenCalledTimes(state === "closed" ? 0 : 1);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("暂停再恢复后时钟重新前进，不丢弃已修复的音频上下文", async () => {
  fire("touchend");
  const [context] = contexts;
  await vi.advanceTimersToNextTimerAsync();
  expect(context.suspend).toHaveBeenCalledTimes(1);
  context.currentTime += .1;
  await vi.advanceTimersByTimeAsync(1200);
  fire("touchend");
  expect(contexts).toHaveLength(1);
});

it("卸载后注销手势、前后台和上下文状态监听，并能再次挂载", async () => {
  fire("touchend");
  const [context] = contexts;
  unbind();
  expect(context.close).toHaveBeenCalledTimes(1);
  expect(context.onstatechange).toBeNull();
  context.change("interrupted");
  hide(true);
  hide(false);
  for (const name of ["pageshow", "focus", "touchend", "keydown"]) fire(name);
  await vi.advanceTimersByTimeAsync(1000);
  expect(context.resume).not.toHaveBeenCalled();
  expect(context.suspend).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
  expect(contexts).toHaveLength(1);
  unbind = sound.bindSoundLifecycle();
  expect(contexts).toHaveLength(1);
  fire("touchend");
  expect(contexts).toHaveLength(2);
  contexts[1].change("interrupted");
  expect(contexts[1].resume).toHaveBeenCalledTimes(1);
});
