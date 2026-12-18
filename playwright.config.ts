import { defineConfig, devices } from '@playwright/test';

const origin = 'http://127.0.0.1:4178';
export default defineConfig({
  testDir: './tests',
  forbidOnly: Boolean(process.env.CI),
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4178 --strictPort',
    url: origin + '/muster-prototype/',
  },
  use: { ...devices['Desktop Chrome'], baseURL: origin, trace: 'retain-on-failure' },
});
