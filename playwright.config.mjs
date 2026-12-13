import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173/oldtab/';
export default defineConfig({
  testDir: './tests/e2e/specs',
  retries: 0,
  use: { baseURL, browserName: 'chromium', serviceWorkers: 'block', trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run preview --workspace @oldtab/demo',
    url: baseURL,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'chromium-desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'chromium-mobile', use: {
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
    } },
  ],
});
