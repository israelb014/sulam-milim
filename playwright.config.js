import { defineConfig, devices } from '@playwright/test';

// All tests run against a fake Supabase Realtime server (tests/mocks) – nothing reaches the real project.
const live = false;
export default defineConfig({
  testDir: './tests',
  testMatch: /.*\.spec\.js$/,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: process.env.CI ? 2 : 3,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: 'test-results/results.json' }]],
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:5173/sulam-milim/',
    locale: 'he-IL',
    trace: 'off',
    screenshot: 'only-on-failure',
    serviceWorkers: 'block',
    // local sandbox: preinstalled Chromium (CI installs the matching browser instead)
    // fake microphone (a beep) + auto-accepted permission prompt for the walkie-talkie; audio may autoplay
    launchOptions: {
      ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}),
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'],
    },
  },
  projects: [
    { name: 'mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } }, grepInvert: /@mobile-only/ },
  ],
  webServer: process.env.BASE_URL ? undefined : {
    command: 'VITE_NO_HMR=1 npx vite --port 5173 --strictPort',
    url: 'http://localhost:5173/sulam-milim/',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
