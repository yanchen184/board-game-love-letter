import { defineConfig } from '@playwright/test';
import { FAKE_LOBBY_DB, LOBBY_MODE, LOBBY_ORIGIN, LOBBY_PORT, LOBBY_PUBLIC } from './lobbyTarget.js';

const BASE_URL = 'http://localhost:5298/';

const lobbyServer = LOBBY_MODE === 'real'
  ? { command: 'node tests/lobby/realLobby.mjs', timeout: 180000 }
  : { command: `node tests/lobby/fakeLobby.mjs --public "${LOBBY_PUBLIC}" --db ${FAKE_LOBBY_DB} --port ${LOBBY_PORT} --reset` };

export default defineConfig({
  testDir: '.',
  testMatch: '*.ui.js',
  workers: 1,
  reporter: 'list',
  timeout: 1800000,
  outputDir: '../../node_modules/.cache/lobby-ui/results',
  globalSetup: '../current-state/loadRules.js',
  use: {
    baseURL: BASE_URL,
    actionTimeout: 30000,
    // CI 用 Playwright 內建的 Chromium，本機用已安裝的 Chrome
    channel: process.env.CI ? undefined : 'chrome',
    viewport: { width: 1280, height: 860 },
    locale: 'zh-TW',
  },
  webServer: [
    { ...lobbyServer, cwd: '../..', url: `${LOBBY_ORIGIN}/api/session`, reuseExistingServer: false },
    {
      command: 'npx vite --config tests/current-state/vite.config.js --host localhost --port 5298 --strictPort',
      cwd: '../..',
      url: BASE_URL,
      reuseExistingServer: false,
      env: { VITE_LOBBY_ORIGIN: LOBBY_ORIGIN },
    },
  ],
});
