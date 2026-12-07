/**
 * 以 game-lobby 本身的 Worker 當大廳：在 LOBBY_DIR 執行 `wrangler dev`（本機模式，不需要 Cloudflare 帳號），
 * Durable Object 資料寫到 LOBBY_STATE，啟動前清空。給 tests/lobby/playwright.config.js 的 webServer 用。
 *
 *   LOBBY_MODE=real LOBBY_DIR=<game-lobby checkout> node tests/lobby/realLobby.mjs
 */
import { spawn } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { LOBBY_DIR, LOBBY_PORT, LOBBY_STATE } from './lobbyTarget.js';

if (!LOBBY_DIR || !existsSync(join(LOBBY_DIR, 'wrangler.toml'))) {
  console.error('LOBBY_DIR 要指向 game-lobby 的 checkout（含 wrangler.toml）');
  process.exit(2);
}

rmSync(LOBBY_STATE, { recursive: true, force: true });

const wrangler = join(LOBBY_DIR, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const child = spawn(process.execPath, [
  wrangler, 'dev',
  '--local',
  '--ip', 'localhost',
  '--port', String(LOBBY_PORT),
  // game-lobby 的 wrangler.toml 有 game.yanchen.app 路由；不關掉時 Worker 看到的 request.url 是正式網域，票證 iss 會不符
  '--infer-origin-from-routes=false',
  '--upstream-protocol', 'http',
  '--persist-to', LOBBY_STATE,
  '--show-interactive-dev-session=false',
], {
  cwd: LOBBY_DIR,
  stdio: 'inherit',
  env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
});

for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
