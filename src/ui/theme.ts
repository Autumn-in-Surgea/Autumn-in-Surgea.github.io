import { client } from "../client/native";
import type { Settings } from "../store/gameStore";

// Android's WebView may report the host activity's fixed light theme.
// Read the device configuration in that case, including live changes.
export function bindTheme(mode: Settings["theme"]) {
  const root = document.documentElement;
  const tint = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const apply = () => {
    const dark = mode === "system" ? (client?.systemDark?.() ?? media.matches) : mode === "dark";
    root.dataset.theme = dark ? "dark" : "light";
    if (tint) tint.content = dark ? "#101d22" : "#f8f7f0";
  };
  client?.setTheme?.(mode);
  apply();
  root.style.removeProperty("background-color");
  if (mode !== "system") return;
  media.addEventListener("change", apply);
  window.addEventListener("surgea-theme", apply);
  return () => {
    media.removeEventListener("change", apply);
    window.removeEventListener("surgea-theme", apply);
  };
}
