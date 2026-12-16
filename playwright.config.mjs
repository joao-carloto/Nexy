// Browser (end-to-end) tests: npm run test:e2e
// The server is a real Nexy on a temporary copy of the seed database, with a
// mock OpenAI API (see tests/support/e2e-server.mjs), so the AI features can be
// exercised for free and with predictable content.
import { defineConfig, devices } from '@playwright/test';

const PORT = 3123;

export default defineConfig({
  testDir: 'tests/e2e',
  // The tests share one server and database, so they run one at a time.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: 'en-GB',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // launchOptions: { slowMo: 1000 }, // waits 1 s before each browser action, to watch with --headed
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `node tests/support/e2e-server.mjs ${PORT}`,
    url: `http://127.0.0.1:${PORT}/ai/status`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
