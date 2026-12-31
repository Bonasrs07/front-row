import { defineConfig, devices } from '@playwright/test';

/** Set this to test with a Chromium that Playwright did not download itself. */
const executablePath = process.env.CHROMIUM_PATH;

export default defineConfig({
  testDir: 'tests/browser',
  workers: 2,
  reporter: 'list',
  use: { baseURL: 'http://localhost:8789', ...(executablePath && { launchOptions: { executablePath } }) },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1360, height: 900 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    // The built site in the runtime Cloudflare uses, the same files that get deployed.
    command: 'npm run build && npm run serve',
    url: 'http://localhost:8789',
    reuseExistingServer: !process.env.CI,
  },
});
