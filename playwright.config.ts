import { defineConfig, devices } from '@playwright/test';
import * as dotenv from 'dotenv';

// Loads PRU_BASE_URL / PRU_LOGIN_USERNAME / PRU_LOGIN_PASSWORD / PRU_TEST_* overrides
// from a local .env file when present (see env.example for the documented defaults -
// the same defaults already baked into test-data/constants.ts).
dotenv.config();

const BASE_URL = process.env.PRU_BASE_URL ?? 'https://pru-tms-dev.ap-southeast-1.elasticbeanstalk.com';

export default defineConfig({
  testDir: './tests',
  timeout: 90_000,
  expect: {
    timeout: 15_000,
  },
  // Demo suite mutates a small, shared fixture record (rho/transCode/dist/etc. on the
  // shared TEST_POLICY_NUMBER) and restores it at the end of each test. Running these
  // concurrently can race two tests' edits/saves against the same record - acceptable for
  // faster demo runs, but if you see flakiness tied to a field a different test also
  // touches, drop `workers` back to 1 (or wrap the affected tests in
  // `test.describe.serial(...)`) to isolate it.
  fullyParallel: true,
  workers: 5,
  forbidOnly: !!process.env.CI,
  // The shared dev environment (a cold-starting Elastic Beanstalk instance) is
  // observed to occasionally take 30-60s to serve its first response, well
  // past a typical navigation timeout - one local retry absorbs that without
  // masking genuine, repeatable failures.
  retries: process.env.CI ? 2 : 1,
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never' }], ['github']]
    : [['list'], ['html', { open: 'never' }]],
  outputDir: 'test-results',

  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 20_000,
    navigationTimeout: 60_000,
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
  ],
});
