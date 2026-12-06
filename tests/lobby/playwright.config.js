import { defineConfig } from '@playwright/test';

const LOBBY_ORIGIN = 'http://localhost:8797';
const LOBBY_PUBLIC = process.env.LOBBY_PUBLIC || 'C:/Users/user/workspace/game-lobby/public';
export const LOBBY_DB = 'node_modules/.cache/lobby-ui/fake-lobby.sqlite';
// 測試大廳的 CORS 只放行 localhost，所以遊戲用 localhost 開，不用 127.0.0.1
const BASE_URL = 'http://localhost:5298/';

export default defineConfig({
  testDir: '.',
  testMatch: '*.ui.js',
  workers: 1,
  reporter: 'list',
  timeout: 1800000,
  outputDir: '../../node_modules/.cache/lobby-ui/results',
  globalSetup: '../current-state/loadRules.js',
  use: { baseURL: BASE_URL, actionTimeout: 30000, channel: 'chrome', viewport: { width: 1280, height: 860 }, locale: 'zh-TW' },
  webServer: [
    {
      command: `node tests/lobby/fakeLobby.mjs --public "${LOBBY_PUBLIC}" --db ${LOBBY_DB} --port 8797 --reset`,
      cwd: '../..',
      url: `${LOBBY_ORIGIN}/api/session`,
      reuseExistingServer: false,
    },
    {
      command: 'npx vite --config tests/current-state/vite.config.js --host localhost --port 5298 --strictPort',
      cwd: '../..',
      url: BASE_URL,
      reuseExistingServer: false,
      env: { VITE_LOBBY_ORIGIN: LOBBY_ORIGIN },
    },
  ],
});
