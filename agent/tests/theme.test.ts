import { afterEach, beforeEach, expect, it, vi } from "vitest";

const key = "four-shades-of-autumn.settings.v1";
const saved = new Map<string, string>();

beforeEach(() => {
  vi.resetModules();
  saved.clear();
  vi.stubGlobal("localStorage", {
    getItem: (name: string) => saved.get(name) ?? null,
    setItem: (name: string, value: string) => saved.set(name, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

it.each([undefined, "unknown", "light", "dark", "system"])("restores a %s preference without affecting other settings", async theme => {
  saved.set(key, JSON.stringify({ theme, volume: 46, showVision: true }));
  const { useGameStore } = await import("../../src/store/gameStore");
  const { settings, updateSettings } = useGameStore.getState();
  expect(settings.theme).toBe(theme === "system" || theme === "dark" ? theme : "light");
  updateSettings({ theme: "system" });
  expect(JSON.parse(saved.get(key)!)).toMatchObject({ theme: "system", volume: 46, showVision: true });
});

function screen(surgea?: object) {
  const media = Object.assign(new EventTarget(), { matches: true });
  const browser = Object.assign(new EventTarget(), { matchMedia: () => media, surgea });
  const root = { dataset: { theme: "" }, style: { removeProperty: vi.fn() } };
  const tint = { content: "" };
  vi.stubGlobal("window", browser);
  vi.stubGlobal("document", { documentElement: root, querySelector: () => tint });
  return { browser, media, root, tint };
}

it("tracks the system live and stops listening when a fixed appearance is selected", async () => {
  const { media, root, tint } = screen();
  const { bindTheme } = await import("../../src/ui/theme");
  const release = bindTheme("system");
  expect(root.dataset.theme).toBe("dark");
  expect(tint.content).toBe("#101d22");
  media.matches = false;
  media.dispatchEvent(new Event("change"));
  expect(root.dataset.theme).toBe("light");
  expect(tint.content).toBe("#f8f7f0");
  release!();
  bindTheme("light");
  media.matches = true;
  media.dispatchEvent(new Event("change"));
  expect(root.dataset.theme).toBe("light");
  bindTheme("dark");
  media.matches = false;
  media.dispatchEvent(new Event("change"));
  expect(root.dataset.theme).toBe("dark");
});

it("uses the Android device setting even when WebView reports a fixed theme", async () => {
  let night = false;
  const setTheme = vi.fn();
  const { browser, root } = screen({ setTheme, systemDark: () => night });
  const { bindTheme } = await import("../../src/ui/theme");
  const release = bindTheme("system");
  expect(setTheme).toHaveBeenCalledWith("system");
  expect(root.dataset.theme).toBe("light");
  night = true;
  browser.dispatchEvent(new Event("surgea-theme"));
  expect(root.dataset.theme).toBe("dark");
  release!();
  bindTheme("dark");
  night = false;
  browser.dispatchEvent(new Event("surgea-theme"));
  expect(root.dataset.theme).toBe("dark");
  expect(setTheme).toHaveBeenLastCalledWith("dark");
});
