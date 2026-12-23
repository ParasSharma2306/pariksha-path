import { defineConfig } from '@playwright/test'

// "site" tests the real build. "preview" tests the build that shows unreviewed questions.
// Movement is off except in the test of the 3D road, which turns it back on.
// E2E_PORT lets groups of tests run side by side, each with its own server and its own results folder.
const PORT = Number(process.env.E2E_PORT ?? 4173)
const phone = {
  viewport: { width: 360, height: 740 },
  isMobile: true,
  hasTouch: true,
  contextOptions: { reducedMotion: 'reduce' },
}
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: Number(process.env.E2E_WORKERS ?? 4),
  outputDir: `test-results/${PORT}`,
  timeout: 30_000,
  reporter: 'list',
  use: { browserName: 'chromium', trace: 'retain-on-failure' },
  projects: [
    {
      name: 'site',
      testMatch: [
        'site.spec.js',
        'ai.spec.js',
        'ai-test.spec.js',
        'photos.spec.js',
        'app.spec.js',
        'extras.spec.js',
        'pages.spec.js',
        'study.spec.js',
      ],
      use: { ...phone, baseURL: `http://localhost:${PORT}` },
    },
    {
      name: 'preview',
      testMatch: ['practice.spec.js', 'review.spec.js'],
      use: { ...phone, baseURL: `http://localhost:${PORT + 1}` },
    },
  ],
  webServer: [
    { command: `npx vite preview --port ${PORT} --strictPort --bypass-lock`, port: PORT, reuseExistingServer: false },
    {
      command: `npx vite preview --port ${PORT + 1} --strictPort --outDir dist-preview --bypass-lock`,
      port: PORT + 1,
      reuseExistingServer: false,
    },
  ],
})
