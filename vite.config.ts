import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { GAME_ICON_192, GAME_NAME_ZH, GAME_TITLE } from "./src/branding";
export default defineConfig({
  base: "./",
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      injectRegister: false,
      // globPatterns includes these once; includeAssets would duplicate entries.
      includeAssets: [],
      includeManifestIcons: false,
      manifest: {
        id: "./",
        name: GAME_TITLE,
        short_name: GAME_NAME_ZH,
        description: "单机回合制策略游戏",
        lang: "zh-CN",
        start_url: "./",
        scope: "./",
        display: "standalone",
        background_color: "#f8f7f0",
        theme_color: "#f8f7f0",
        categories: ["games", "strategy"],
        icons: [
          {
            src: GAME_ICON_192,
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "icons/surgea-maple-app-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "icons/surgea-maple-app-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        // Include worker chunks as well as UI chunks. No gameplay request needs a server.
        globPatterns: [
          "licenses/*-OFL.txt",
          "**/*.{js,css,html,png,jpg,webp,svg,ico,json,webmanifest,woff,woff2,wasm,mp3,wav,ogg}",
        ],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: "index.html",
        cleanupOutdatedCaches: true,
        skipWaiting: false,
        clientsClaim: true,
      },
      devOptions: { enabled: false },
    }),
  ],
  // Keep the full-board AI simulations and mesh raycasts from saturating
  // the same cores. Leave the individual test timeouts intact.
  test: { environment: "node", include: ["agent/tests/**/*.test.ts"], minWorkers: 1, maxWorkers: 3 },
  build: {
    rollupOptions: {
      output: {
        // Keep the engine, WebGL renderer and UI runtime independently cacheable.
        manualChunks(id) {
          // Draft editing and validation only run inside the two tool pages.
          if (id.includes("/src/game/map/editor") || id.endsWith("/src/game/techDraft.ts")) return;
          if (id.includes("/src/game/")) return "engine";
          if (id.includes("/src/nations/_shared/pawns/")) return "figures";
          if (!id.includes("/node_modules/")) return;
          if (id.endsWith("/three/build/three.core.js")) return "three-core";
          if (id.includes("/three/")) return "three-renderer";
          if (id.includes("/@react-three/") || id.includes("/react-reconciler/")) return "fiber";
          if (/\/(react|react-dom|scheduler|zustand)\//.test(id)) return "react";
        },
      },
    },
  },
});
