import { defineConfig, devices } from '@playwright/test';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Explicitly load .env file into process.env at runtime
dotenv.config({ path: path.resolve(__dirname, '.env') });

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './tests',
  
  // Timeout per test (90 seconds to allow for slow staging APIs/loads)
  timeout: 90 * 1000,
  
  expect: {
    timeout: 5000,
  },

  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  
  reporter: [
    ['list'],
    ['html', { open: 'never' }]
  ],

  use: {
    /* Run headless in CI, headed locally by default */
    headless: !!process.env.CI,

    /* Base URL to use in actions like `await page.goto('/')`. */
    // If BASE_ADMIN_URL is https://adm.stg.bivocalbirds.com/login, origin will be https://adm.stg.bivocalbirds.com
    baseURL: process.env.BASE_ADMIN_URL 
      ? new URL(process.env.BASE_ADMIN_URL).origin 
      : 'https://adm.stg.bivocalbirds.com',

    trace: 'retain-on-failure',
    screenshot: 'on',
    video: 'retain-on-failure',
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
