import { defineConfig, devices } from '@playwright/test';

const API_URL = 'http://localhost:8787';
const WEB_URL = 'http://localhost:3000';

// Test values only. The API reads them when there is no .env file (as in CI).
const testEnv = {
  NODE_ENV: 'test',
  API_PORT: '8787',
  DATABASE_URL: process.env['DATABASE_URL'] ?? 'postgres://app:app@localhost:5432/app',
  WEB_ORIGIN: WEB_URL,
  EMAIL_FROM: 'Product Base <hello@example.com>',
};

export default defineConfig({
  testDir: 'tests',
  testMatch: ['e2e/**/*.spec.ts', 'acceptance/**/*.spec.ts'],
  // A forgotten `.only` would silently skip every other test.
  forbidOnly: true,
  fullyParallel: true,
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: WEB_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'pnpm --filter api start',
      url: `${API_URL}/health`,
      env: testEnv,
      reuseExistingServer: !process.env['CI'],
    },
    {
      // Needs `pnpm build` first: this is the production server.
      command: 'pnpm --filter web start',
      url: WEB_URL,
      env: { PORT: '3000' },
      reuseExistingServer: !process.env['CI'],
    },
  ],
});
