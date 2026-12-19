import { defineConfig, devices } from '@playwright/test';

// Uses the installed Chrome when PW_CHROME_PATH is set (useful in
// environments that cannot download Playwright's browsers).
const executablePath = process.env.PW_CHROME_PATH;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4322',
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /responsive|smoke/ },
  ],
  webServer: {
    command: 'pnpm exec astro preview --port 4322 --ignore-lock',
    port: 4322,
    reuseExistingServer: !process.env.CI,
  },
});
