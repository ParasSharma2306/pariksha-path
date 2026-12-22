import { defineConfig } from '@playwright/test'

// "site" tests the real build. "preview" tests the build that shows unreviewed questions.
const phone = { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true }
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: { browserName: 'chromium', trace: 'retain-on-failure' },
  projects: [
    { name: 'site', testMatch: 'site.spec.js', use: { ...phone, baseURL: 'http://localhost:4173' } },
    { name: 'preview', testMatch: 'practice.spec.js', use: { ...phone, baseURL: 'http://localhost:4174' } },
  ],
  webServer: [
    { command: 'npx vite preview --port 4173 --strictPort', port: 4173, reuseExistingServer: false },
    {
      command: 'npx vite preview --port 4174 --strictPort --outDir dist-preview --bypass-lock',
      port: 4174,
      reuseExistingServer: false,
    },
  ],
})
