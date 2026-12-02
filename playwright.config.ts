import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e/tests',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:3111',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'node server/dist/index.js',
      url: 'http://127.0.0.1:3111/api/health',
      reuseExistingServer: !process.env.CI,
      env: {
        PORT: '3111',
        DATA_DIR: './.test-data/e2e-open',
        STATIC_DIR: './client/dist',
        ADMIN_PASSWORD: '',
        NOMINATIM_DISABLED: 'true',
      },
    },
    {
      command: 'node server/dist/index.js',
      url: 'http://127.0.0.1:3112/api/health',
      reuseExistingServer: !process.env.CI,
      env: {
        PORT: '3112',
        DATA_DIR: './.test-data/e2e-auth',
        STATIC_DIR: './client/dist',
        ADMIN_PASSWORD: 'e2e-test-password-only',
        PUBLIC_READONLY: 'true',
        NOMINATIM_DISABLED: 'true',
      },
    },
  ],
});
