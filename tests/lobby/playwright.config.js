import { defineConfig } from '@playwright/test';
import { FAKE_LOBBY_DB, GAME_ORIGIN, LOBBY_MODE, LOBBY_ORIGIN, LOBBY_PORT, LOBBY_PUBLIC } from './lobbyTarget.js';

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
  use: {
    baseURL: `${GAME_ORIGIN}/`,
    actionTimeout: 30000,
    // CI 用 Playwright 內建的 Chromium，本機用已安裝的 Chrome
    channel: process.env.CI ? undefined : 'chrome',
    viewport: { width: 1440, height: 900 },
    locale: 'zh-TW',
  },
  webServer: [
    { ...lobbyServer, cwd: '../..', url: `${LOBBY_ORIGIN}/api/session`, reuseExistingServer: false },
    { command: 'node tests/lobby/gameServer.mjs', cwd: '../..', url: `${GAME_ORIGIN}/health`, timeout: 180000, reuseExistingServer: false },
  ],
});
