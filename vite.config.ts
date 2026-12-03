import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    // PWA : le site peut s'installer sur Android (« Ajouter à l'écran d'accueil ») et démarre en plein écran
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg"],
      manifest: {
        name: "EASY EXPRESS",
        short_name: "EASY EXPRESS",
        description: "Transit, importation et transport Chine → Togo",
        lang: "fr",
        start_url: "/",
        display: "standalone",
        background_color: "#FFFFFF",
        theme_color: "#075B43",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      // Les appels à Supabase ne sont jamais mis en cache : les données restent toujours à jour
      workbox: { navigateFallback: "/index.html", navigateFallbackDenylist: [/^\/rest\//, /^\/auth\//] },
    }),
  ],
  test: { environment: "node", include: ["src/**/*.test.{ts,tsx}"] },
});
