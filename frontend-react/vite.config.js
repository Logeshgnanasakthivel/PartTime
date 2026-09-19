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
        // Standalone static pages served alongside the SPA (privacy policy, terms, ...) must
        // reach the network/their own cache entry as themselves - without this, the SW rewrites
        // every navigation that isn't an asset into the app shell, so a fresh page like
        // /privacy.html would silently load the React app instead of its own content.
        navigateFallbackDenylist: [/^\/privacy\.html$/],
        // Never intercepts /api/* - matches the old hand-written sw.js, which explicitly
        // bypassed the backend so API calls are always live, never served from cache.
        runtimeCaching: [],
      },
    }),
  ],
});
