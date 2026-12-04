import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
    devtools: {
        apply: "serve",
    },

    plugins: [
        react(),

        VitePWA({
            devOptions: {
                enabled: true
            },
            registerType: "autoUpdate",

            includeAssets: [
                "logo.png",
                "favicon.ico",
                "apple-touch-icon.png"
            ],

            manifest: {
                id: "/",
                name: "Al Makki Products & Services",
                short_name: "Al Makki",
                description: "Travel and Online Services",
                theme_color: "#075032",
                background_color: "#ffffff",
                display: "standalone",
                orientation: "portrait",
                start_url: "/",
                scope: "/",

                icons: [
                    {
                        src: "/icon-192.png",
                        sizes: "192x192",
                        type: "image/png",
                        purpose: "any"
                    },
                    {
                        src: "/icon-512.png",
                        sizes: "512x512",
                        type: "image/png",
                        purpose: "any"
                    }
                ]
            },

            workbox: {
                importScripts: ["/push-worker.js"],
                cleanupOutdatedCaches: true,
                globPatterns: [
                    "**/*.{js,css,html,ico,png,svg,woff2}"
                ]
            }
        })
    ]
});


