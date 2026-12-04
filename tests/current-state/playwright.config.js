import { defineConfig } from '@playwright/test';

const BASE_URL = 'http://127.0.0.1:5297/';

export default defineConfig({
  testDir: '.',
  testMatch: '*.ui.js',
  workers: 1,
  reporter: 'list',
  outputDir: '../../node_modules/.cache/current-state-ui',
  globalSetup: './loadRules.js',
  use: { baseURL: BASE_URL, channel: 'chrome', viewport: { width: 1440, height: 900 } },
  webServer: {
    command: 'npx vite --config tests/current-state/vite.config.js --host 127.0.0.1 --port 5297 --strictPort',
    cwd: '../..',
    url: BASE_URL,
    reuseExistingServer: false,
  },
});
