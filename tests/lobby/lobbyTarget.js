/**
 * 大廳整合測試要連哪個大廳。
 *
 * - 預設（fake）：tests/lobby/fakeLobby.mjs 測試大廳，登入頁與 SDK 讀 LOBBY_PUBLIC。
 * - LOBBY_MODE=real：game-lobby 本身的 Worker，以 `wrangler dev` 在本機執行，
 *   Durable Object 資料寫到 LOBBY_STATE（每次執行前清空）。LOBBY_DIR 是 game-lobby 的 checkout。
 *
 * 兩種模式的大廳都在 localhost:8797（LOBBY_PORT 可改）；情書 Worker（tests/lobby/gameServer.mjs）在 localhost:5298，LOBBY_ORIGIN 指向本機大廳。
 */
import { readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const LOBBY_PORT = Number(process.env.LOBBY_PORT) || 8797;
export const LOBBY_ORIGIN = `http://localhost:${LOBBY_PORT}`;
export const LOBBY_MODE = process.env.LOBBY_MODE === 'real' ? 'real' : 'fake';
export const LOBBY_DIR = process.env.LOBBY_DIR || '';
export const LOBBY_STATE = resolve(process.env.LOBBY_STATE || 'node_modules/.cache/lobby-ui/wrangler-state');
export const LOBBY_PUBLIC = process.env.LOBBY_PUBLIC || 'C:/Users/user/workspace/game-lobby/public';
export const GAME_PORT = 5298;
export const GAME_ORIGIN = `http://localhost:${GAME_PORT}`;
export const GAME_STATE = resolve('node_modules/.cache/lobby-ui/game-state');
export const FAKE_LOBBY_DB = 'node_modules/.cache/lobby-ui/fake-lobby.sqlite';
/** 真實大廳的截圖另放一個資料夾，不覆蓋測試大廳的證據 */
export const SCREENSHOT_DIR = LOBBY_MODE === 'real' ? 'docs/screenshots/lobby-sso-real' : 'docs/screenshots/lobby-sso';

/** wrangler dev 把 AccountStore 的資料存成 LOBBY_STATE 底下的 .sqlite；找出所有候選檔 */
export function findLobbySqliteFiles(dir = LOBBY_STATE) {
  const found = [];
  const walk = (current) => {
    for (const name of readdirSync(current)) {
      const path = join(current, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name.endsWith('.sqlite')) found.push(path);
    }
  };
  walk(dir);
  return found;
}
