import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { cspPlugin } from './scripts/vite-csp.js'
import { packsPlugin } from './scripts/vite-packs.js'
import { pagesPlugin } from './scripts/vite-pages.js'
import { readReviews, setReviews } from './scripts/reviews.js'

const showUnreviewed = process.env.SHOW_UNREVIEWED === '1'

export default defineConfig({
  define: {
    __SHOW_UNREVIEWED__: JSON.stringify(showUnreviewed),
    __SET_REVIEWS__: JSON.stringify(setReviews(readReviews())),
  },
  build: { target: 'es2022', assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  worker: { format: 'es' },
  plugins: [
    react(),
    // Search engines must not list the build with unchecked questions.
    showUnreviewed && {
      name: 'no-index',
      transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex' }, injectTo: 'head' }],
    },
    packsPlugin(showUnreviewed),
    // The preview build is not for searches, so it has no syllabus pages.
    !showUnreviewed && pagesPlugin(),
    cspPlugin(),
    VitePWA({
      // A new version waits until the student starts it: see src/app/update.js. It must never reload a test.
      registerType: 'prompt',
      injectRegister: null,
      manifestFilename: 'manifest.webmanifest',
      includeAssets: ['icon.svg', 'icon-180.png'],
      manifest: {
        name: 'Pariksha Path',
        short_name: 'Pariksha Path',
        description: 'A free, unofficial study tracker for CBSE Classes 9 to 12.',
        lang: 'en-IN',
        id: '/',
        start_url: '/',
        orientation: 'any',
        categories: ['education', 'productivity'],
        shortcuts: [
          { name: 'Today', url: '/today' },
          { name: 'Marks Map', url: '/syllabus' },
          { name: 'Practice', url: '/practice' },
        ],
        screenshots: [
          { src: '/screen-phone.png', sizes: '720x1480', type: 'image/png', form_factor: 'narrow' },
          { src: '/screen-wide.png', sizes: '1440x900', type: 'image/png', form_factor: 'wide' },
        ],
        display: 'standalone',
        background_color: '#f6f8f7',
        theme_color: '#00573f',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Packs are cached by the app itself, only for the subjects a student picks.
        // No runtimeCaching: requests to other origins, such as the analytics script, are never touched.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // The 3D road is large and only decoration. Offline, the drawn road is there.
        globIgnores: ['screen-*.png', 'share.png', '**/road3d-*.js', 'cbse/**', '**/pages-*.css'],
        navigateFallback: '/index.html',
        // These are pages of their own, not parts of the app.
        navigateFallbackDenylist: [/^\/cbse(\/|$)/, /^\/(sitemap\.xml|robots\.txt)$/],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
      },
    }),
  ],
  test: { include: ['tests/unit/**/*.test.js'], environment: 'node' },
})
