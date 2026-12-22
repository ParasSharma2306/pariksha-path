import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { packsPlugin } from './scripts/vite-packs.ts'

const showUnreviewed = process.env.SHOW_UNREVIEWED === '1'

export default defineConfig({
  define: { __SHOW_UNREVIEWED__: JSON.stringify(showUnreviewed) },
  build: { target: 'es2022', assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  worker: { format: 'es' },
  plugins: [
    react(),
    packsPlugin(showUnreviewed),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      manifestFilename: 'manifest.webmanifest',
      includeAssets: ['icon.svg', 'icon-180.png'],
      manifest: {
        name: 'Pariksha Path',
        short_name: 'Pariksha Path',
        description: 'A free, unofficial study tracker for CBSE Classes 9 to 12.',
        lang: 'en-IN',
        start_url: '/',
        display: 'standalone',
        background_color: '#f3f6f1',
        theme_color: '#1c5b4c',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Packs are cached by the app itself, only for the subjects a student picks.
        // No runtimeCaching: requests to other origins, such as the analytics script, are never touched.
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' },
})
