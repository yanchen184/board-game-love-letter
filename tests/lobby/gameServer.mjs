/**
 * 情書 Worker 本機版（wrangler dev --local）：先用指向本機大廳的 VITE_LOBBY_ORIGIN 建置 .site，
 * 再啟動 Worker＋LoveHub Durable Object，資料寫到 GAME_STATE（啟動前清空）。給 tests/lobby/playwright.config.js 的 webServer 用。
 *
 *   node tests/lobby/gameServer.mjs
 */
import { spawn, spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { GAME_PORT, GAME_STATE, LOBBY_ORIGIN } from './lobbyTarget.js';

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const env = { ...process.env, VITE_LOBBY_ORIGIN: LOBBY_ORIGIN, WRANGLER_SEND_METRICS: 'false' };

const build = spawnSync(npx, ['vite', 'build', '--base=/', '--outDir', '.site', '--emptyOutDir'], { stdio: 'inherit', env, shell: process.platform === 'win32' });
if (build.status !== 0) process.exit(build.status ?? 1);

rmSync(GAME_STATE, { recursive: true, force: true });

const child = spawn(npx, [
  '--yes', 'wrangler@4.171.0', 'dev',
  '--local',
  '--ip', 'localhost',
  '--port', String(GAME_PORT),
  '--var', `LOBBY_ORIGIN:${LOBBY_ORIGIN}`,
  '--persist-to', GAME_STATE,
  '--show-interactive-dev-session=false',
], { stdio: 'inherit', env, shell: process.platform === 'win32' });

for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
