import { defineConfig, devices } from '@playwright/test'

const url = process.env.LEDGERCORE_WEB_URL ?? 'http://127.0.0.1:5173'

export default defineConfig({
  testDir: './e2e',
  outputDir: '../work/playwright-results',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: {
    baseURL: url,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    viewport: { width: 1440, height: 1000 },
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: process.env.LEDGERCORE_EXTERNAL_E2E === '1' ? undefined : {
    command: `pnpm dev --host 127.0.0.1 --port ${new URL(url).port || 5173}`,
    url,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
