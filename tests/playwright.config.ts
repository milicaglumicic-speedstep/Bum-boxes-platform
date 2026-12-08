import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './ui',
  timeout: 30000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5174',
    trace: 'on-first-retry'
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    }
  ],
  webServer: {
    command: 'node ./ui/start-e2e-stack.mjs',
    url: 'http://localhost:5174',
    reuseExistingServer: false,
    timeout: 60000
  }
});
