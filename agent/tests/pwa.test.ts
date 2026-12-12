import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  register: vi.fn(),
}));
vi.mock("virtual:pwa-register", () => ({ registerSW: mocks.register }));

interface Callbacks {
  onOfflineReady(): void;
  onNeedRefresh(): void;
  onNeedReload(): void;
  onRegisteredSW(url: string, registration: object): void;
}

describe("PWA installation and update lifecycle", () => {
  let browser: EventTarget & { location: { reload: ReturnType<typeof vi.fn> } };
  let callbacks: Callbacks;
  let serviceWorker: EventTarget;
  let displayMode: EventTarget & { matches: boolean };
  const toggleAttribute = vi.fn();

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubEnv("PROD", true);
    displayMode = Object.assign(new EventTarget(), { matches: false });
    browser = Object.assign(new EventTarget(), {
      isSecureContext: true,
      location: { reload: vi.fn() },
      matchMedia: () => displayMode,
    });
    vi.stubGlobal("window", browser);
    vi.stubGlobal("document", Object.assign(new EventTarget(), {
      visibilityState: "visible",
      documentElement: { toggleAttribute },
    }));
    serviceWorker = Object.assign(new EventTarget(), {
      // Remains pending until the test explicitly supplies successful installation callbacks.
      ready: new Promise(() => undefined),
    });
    vi.stubGlobal("navigator", {
      onLine: true,
      userAgent: "Mozilla/5.0 (Macintosh)",
      maxTouchPoints: 0,
      serviceWorker,
      storage: { persist: vi.fn(async () => true) },
    });
    mocks.register.mockImplementation((value: Callbacks) => {
      callbacks = value;
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("makes one manual check at a time and reports when the current release is up to date", async () => {
    const pwa = await import("../../src/pwa/register");
    pwa.initializePwa();
    const update = vi.fn(async () => undefined);
    callbacks.onRegisteredSW("sw.js", { active: {}, update });
    const checking = pwa.checkForPwaUpdate();
    expect(pwa.getPwaState().check).toBe("checking");
    await pwa.checkForPwaUpdate();
    await checking;
    expect(update).toHaveBeenCalledTimes(1);
    expect(pwa.getPwaState()).toMatchObject({ check: "current", needRefresh: false });
    browser.dispatchEvent(new Event("offline"));
    await pwa.checkForPwaUpdate();
    expect(update).toHaveBeenCalledTimes(1);
    expect(pwa.getPwaState().check).toBe("idle");
    expect(browser.location.reload).not.toHaveBeenCalled();
  });

  it("tracks an installing update through precache and leaves activation to the player", async () => {
    const pwa = await import("../../src/pwa/register");
    pwa.initializePwa();
    const worker = Object.assign(new EventTarget(), { state: "installing", postMessage: vi.fn() });
    const registration = {
      active: {}, installing: null as typeof worker | null, waiting: null as typeof worker | null,
      update: vi.fn(async () => { registration.installing = worker; }),
    };
    callbacks.onRegisteredSW("sw.js", registration);
    const checking = pwa.checkForPwaUpdate();
    await vi.waitFor(() => expect(pwa.getPwaState().check).toBe("downloading"));
    expect(pwa.getPwaState().needRefresh).toBe(false);
    registration.waiting = worker;
    registration.installing = null;
    worker.state = "installed";
    worker.dispatchEvent(new Event("statechange"));
    await checking;
    await pwa.checkForPwaUpdate();
    expect(registration.update).toHaveBeenCalledTimes(1);
    expect(pwa.getPwaState()).toMatchObject({ needRefresh: true, check: "idle" });
    expect(worker.postMessage).not.toHaveBeenCalled();
    expect(browser.location.reload).not.toHaveBeenCalled();
  });

  it("allows retries after failed precaching, a network failure or a hung request", async () => {
    vi.useFakeTimers();
    const pwa = await import("../../src/pwa/register");
    pwa.initializePwa();
    const worker = Object.assign(new EventTarget(), { state: "installing" });
    const registration = {
      active: {}, installing: worker as typeof worker | null,
      update: vi.fn().mockRejectedValueOnce(new Error("offline"))
        .mockReturnValueOnce(new Promise(() => undefined)).mockResolvedValue(undefined),
    };
    callbacks.onRegisteredSW("sw.js", registration);
    const checking = pwa.checkForPwaUpdate();
    worker.state = "redundant";
    worker.dispatchEvent(new Event("statechange"));
    await checking;
    expect(pwa.getPwaState().check).toBe("failed");
    registration.installing = null;
    await pwa.checkForPwaUpdate();
    expect(pwa.getPwaState().check).toBe("failed");
    const timeout = pwa.checkForPwaUpdate();
    await vi.advanceTimersByTimeAsync(46000);
    await timeout;
    expect(pwa.getPwaState()).toMatchObject({ check: "failed", needRefresh: false });
    await pwa.checkForPwaUpdate();
    expect(pwa.getPwaState().check).toBe("current");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("registers once and does not report offline readiness before caching completes", async () => {
    const pwa = await import("../../src/pwa/register");
    pwa.initializePwa();
    pwa.initializePwa();
    expect(mocks.register).toHaveBeenCalledTimes(1);
    expect(pwa.getPwaState().offlineReady).toBe(false);
    callbacks.onOfflineReady();
    expect(pwa.getPwaState().offlineReady).toBe(true);
  });

  it.each([
    ["legacy iPhone Home Screen", "iPhone", 5, true, false, true, true],
    ["iPhone Safari tab", "iPhone", 5, false, false, true, false],
    ["iPad tab with desktop UA", "Macintosh", 5, undefined, false, true, false],
    ["iPad Home Screen with desktop UA", "Macintosh", 5, undefined, true, true, true],
    ["macOS installed application", "Macintosh", 0, undefined, true, false, false],
    ["Android installed application", "Linux; Android", 5, undefined, true, false, false],
  ])("detects HUD spacing and standalone layout for %s", async (_, userAgent, maxTouchPoints, standalone, matches, ios, iosStandalone) => {
    Object.assign(navigator, { userAgent, maxTouchPoints, standalone });
    displayMode.matches = matches;
    const pwa = await import("../../src/pwa/register");
    pwa.initializePwa();
    expect(toggleAttribute).toHaveBeenCalledWith("data-ios", ios);
    expect(toggleAttribute).toHaveBeenCalledWith("data-ios-standalone", iosStandalone);
    expect(pwa.getPwaState().installed).toBe(matches || standalone === true);
  });

  it("offers updates without interrupting the game and activates only on explicit request", async () => {
    const pwa = await import("../../src/pwa/register");
    pwa.initializePwa();
    const waiting = { postMessage: vi.fn() };
    callbacks.onRegisteredSW("sw.js", { waiting, active: {}, update: vi.fn() });
    callbacks.onNeedRefresh();
    expect(pwa.getPwaState().needRefresh).toBe(true);
    expect(waiting.postMessage).not.toHaveBeenCalled();
    expect(browser.location.reload).not.toHaveBeenCalled();
    // An update activated by a different tab must not forcibly reload this game.
    callbacks.onNeedReload();
    serviceWorker.dispatchEvent(new Event("controllerchange"));
    expect(browser.location.reload).not.toHaveBeenCalled();
    await pwa.applyPwaUpdate();
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
    expect(browser.location.reload).not.toHaveBeenCalled();
    // Workbox's callback may be absent on a tab from the initial install.
    serviceWorker.dispatchEvent(new Event("controllerchange"));
    expect(browser.location.reload).toHaveBeenCalledTimes(1);
  });

  it("uses an active cache after restart and keeps readiness when network disappears", async () => {
    const pwa = await import("../../src/pwa/register");
    pwa.initializePwa();
    callbacks.onRegisteredSW("sw.js", { active: {}, update: vi.fn(async () => undefined) });
    browser.dispatchEvent(new Event("offline"));
    expect(pwa.getPwaState()).toMatchObject({ offlineReady: true, online: false });
    browser.dispatchEvent(new Event("online"));
    expect(pwa.getPwaState().online).toBe(true);
  });

  it("waits for complete offline assets before allowing installation", async () => {
    const pwa = await import("../../src/pwa/register");
    pwa.initializePwa();
    const prompt = vi.fn(async () => undefined);
    browser.dispatchEvent(Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: "accepted", platform: "web" }),
    }));
    expect(pwa.getPwaState().installAvailable).toBe(true);
    expect(await pwa.installPwa()).toBe(false);
    expect(prompt).not.toHaveBeenCalled();
    callbacks.onOfflineReady();
    expect(await pwa.installPwa()).toBe(true);
    expect(prompt).toHaveBeenCalledTimes(1);
    browser.dispatchEvent(new Event("appinstalled"));
    expect(pwa.getPwaState()).toMatchObject({ installed: true, installAvailable: false });
  });
});
