import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  // If you deploy to a sub-path (e.g. GitHub Pages /repo/), set base: "/repo/".
  base: "./",
  build: {
    target: "es2018",
  },
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/icon-192.png", "icons/icon-512.png"],
      workbox: {
        // Precache everything the app needs so it works fully offline.
        globPatterns: ["**/*.{js,css,html,json,png,svg,woff2}"],
        navigateFallback: "index.html",
      },
      manifest: {
        name: "عربي ⇄ 中文 — دليل العبارات",
        short_name: "عربي⇄中文",
        description: "دليل عبارات عربي ⇄ صيني لرحلة عمل — يعمل بدون إنترنت",
        lang: "ar",
        dir: "rtl",
        start_url: "./",
        scope: "./",
        display: "standalone",
        orientation: "portrait",
        background_color: "#0f1115",
        theme_color: "#0d9488",
        icons: [
          {
            src: "icons/icon-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "icons/icon-512-maskable.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
    }),
  ],
});
