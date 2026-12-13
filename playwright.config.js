import { defineConfig, devices } from '@playwright/test';
import fs from 'node:fs';

const { baseUrl } = JSON.parse(fs.readFileSync(new URL('./site.config.json', import.meta.url), 'utf8'));
const PORT = Number(process.env.PORT || 4173);
// Set TEST_BASE_URL to run the suite against a deployed copy (e.g. production after a release).
const LIVE = process.env.TEST_BASE_URL;
const BASE = LIVE || `http://127.0.0.1:${PORT}${new URL(baseUrl).pathname}`;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: BASE,
    trace: 'off',
    // A fixed, non-European time zone: the analytics consent banner only shows in European ones
    // (tests/analytics.spec.js sets a European zone where it needs the banner).
    timezoneId: 'UTC',
  },
  webServer: LIVE ? undefined : { command: 'node scripts/serve.mjs', url: BASE, reuseExistingServer: !process.env.CI, env: { PORT: String(PORT) } },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
