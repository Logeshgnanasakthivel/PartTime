import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
  base: "/",
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/*.png"],
      manifest: false, // we ship our own public/manifest.webmanifest
      workbox: {
        navigateFallback: "/index.html",
        // Never intercepts /api/* - matches the old hand-written sw.js, which explicitly
        // bypassed the backend so API calls are always live, never served from cache.
        runtimeCaching: [],
      },
    }),
  ],
});
