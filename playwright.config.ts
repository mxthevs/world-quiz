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
    launchOptions: {
      ...(executablePath && { executablePath }),
      // Software WebGL for the locator globe: headless browsers on CI have no GPU.
      args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
    },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /responsive|smoke/ },
  ],
  webServer: {
    // Static files, _redirects rewrites and the daily API, like Cloudflare.
    command: 'node tools/preview.mjs --port 4322',
    port: 4322,
    reuseExistingServer: !process.env.CI,
  },
});
