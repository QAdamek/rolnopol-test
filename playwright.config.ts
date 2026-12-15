import { defineConfig, devices, type Project, type ReporterDescription } from '@playwright/test';
import os from 'node:os';
import { ALLURE_RESULTS_DIR } from './src/allure-results';
import { browserLaunchOptions, config, type BrowserName } from './src/config';

const DESKTOP_DEVICES: Record<BrowserName, string> = {
  chromium: 'Desktop Chrome',
  firefox: 'Desktop Firefox',
  webkit: 'Desktop Safari',
};

// Chromium always runs the UI tests; Firefox and WebKit join only when BROWSERS asks for them.
const uiProjects: Project[] = config.browsers.map((browser) => ({
  name: browser === 'chromium' ? 'ui' : `ui-${browser}`,
  testDir: './tests/ui',
  use: { ...devices[DESKTOP_DEVICES[browser]], launchOptions: browserLaunchOptions(browser) },
  // On Linux, WebKit pages crash at random when several of them render at once (decision 16).
  workers: browser === 'webkit' ? 1 : undefined,
}));

// In CI every shard leaves a blob report, and a later job merges them into one HTML report
// (decision 26). The github reporter marks failures on the run's summary page.
const runReporters: ReporterDescription[] = config.isCI
  ? [['github'], ['blob']]
  : [['html', { open: 'never' }]];

export default defineConfig({
  testDir: './tests',
  globalSetup: ['./src/allure-results.ts', './src/global-setup.ts'],
  fullyParallel: true,
  forbidOnly: config.isCI,
  retries: config.isCI ? 1 : 0,
  // A test waits for the backend several times (arranging data, acting, asserting), so its
  // time limit grows with the polling ceiling instead of being tuned separately (decision 11).
  timeout: config.maxBackendPollTimeMs * 6,
  expect: {
    timeout: config.maxBackendPollTimeMs,
  },
  reporter: [
    ['list'],
    ...runReporters,
    [
      'allure-playwright',
      {
        resultsDir: ALLURE_RESULTS_DIR,
        detail: false,
        reportMatchers: true,
        // What can differ between two runs of the same commit; the lockfile pins the rest.
        environmentInfo: {
          Application: `Rolnopol ${config.expectedAppVersion}`,
          Address: config.baseUrl,
          'Named environment': config.testEnv,
          Browsers: config.browsers.join(', '),
          'Backend ceiling': `${String(config.maxBackendPollTimeMs)} ms`,
          'Node.js': process.version,
          'Operating system': `${os.type()} ${os.release()} (${os.arch()})`,
        },
      },
    ],
  ],
  use: {
    baseURL: config.baseUrl,
    // A click or a page load that cannot finish within the ceiling fails on its own, with its
    // own message, instead of running into the test timeout.
    actionTimeout: config.maxBackendPollTimeMs,
    navigationTimeout: config.maxBackendPollTimeMs,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    { name: 'api', testDir: './tests/api' },
    ...uiProjects,
    {
      name: 'mocked',
      testDir: './tests/ui-mocked',
      // Every API answer comes from the test itself, within milliseconds, so waiting as long as
      // for the real backend would only delay a failure (decision 23).
      expect: { timeout: 5_000 },
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
