// Run before the first paint, including in the offline clients' script-src 'self' policy.
// The shared renderer takes over when it mounts (src/ui/theme.ts).
(() => {
  try {
    const saved = JSON.parse(localStorage.getItem("four-shades-of-autumn.settings.v1") || "{}");
    if (saved.theme === "dark" || (saved.theme === "system" &&
      (window.surgea?.systemDark?.() ?? matchMedia("(prefers-color-scheme: dark)").matches))) {
      const root = document.documentElement;
      root.dataset.theme = "dark";
      root.style.backgroundColor = "#101d22";
      document.querySelector('meta[name="theme-color"]').content = "#101d22";
    }
  } catch { /* Missing or unavailable preferences use the light default. */ }
})();
