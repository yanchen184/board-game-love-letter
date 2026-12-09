/**
 * 大廳整合測試共用：開玩家 context、在大廳註冊／登入、建房與加入。
 */
import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import { LOBBY_ORIGIN } from './lobbyTarget.js';

export const RUN = Date.now().toString(36);
export const PASSWORD = process.env.LOBBY_TEST_PASSWORD ?? `Test-${randomUUID()}`;
/** 只放行本機：情書 Worker（localhost:5298）與大廳（localhost:8797） */
const LOCAL = /^(https?|wss?):\/\/(127\.0\.0\.1|localhost)[:/]/;
// game-lobby Worker 會把 /login.html 307 轉到 /login；測試大廳直接回 /login.html
const LOBBY_LOGIN_PAGE = new RegExp(`^${LOBBY_ORIGIN}/login(\\.html)?(\\?|$)`);

/** iPhone 14 尺寸（390×844）的手機 context */
export const MOBILE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };

export const account = (name, tag) => ({ name, email: `${tag}-${RUN}@example.test` });

/** 每位玩家一個獨立 browser context，大廳 cookie 互不影響 */
export async function newPlayer(browser, errors, options = {}) {
  const context = await browser.newContext(options);
  await context.route((url) => !LOCAL.test(url.href), (route) => route.abort());
  await context.routeWebSocket((url) => !LOCAL.test(url.href), (ws) => ws.close());
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  return page;
}

/**
 * 大廳登入頁註冊；測試大廳和正式大廳一樣只導回同源或 *.yanchen.app，所以本機會停在大廳首頁
 * @param {() => Promise<void>} [onFilled] - 表單填好、送出前呼叫（截圖用）
 */
export async function registerOnLobby(page, user, onFilled) {
  await expect(page).toHaveURL(LOBBY_LOGIN_PAGE);
  await page.locator('#tab-register').click();
  const form = page.locator('#form-register');
  await form.locator('input[name=name]').fill(user.name);
  await form.locator('input[name=email]').fill(user.email);
  await form.locator('input[name=password]').fill(PASSWORD);
  if (onFilled) await onFilled();
  await form.locator('button[type=submit]').click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
}

export async function loginOnLobby(page, user) {
  await expect(page).toHaveURL(LOBBY_LOGIN_PAGE);
  const form = page.locator('#form-login');
  await form.locator('input[name=email]').fill(user.email);
  await form.locator('input[name=password]').fill(PASSWORD);
  await form.locator('button[type=submit]').click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
}

/** 已登入大廳時，遊戲頁會自動以大廳帳號進入；登出後則顯示「以大廳帳號進入」 */
export async function expectInLobby(page, user) {
  await expect(page.getByTestId('header-player-name')).toHaveText(user.name, { timeout: 30000 });
  await expect(page.getByTestId('account-badge')).toHaveText('大廳帳號');
  await expect(page.locator('.lobby-header')).toBeInViewport({ ratio: 1, timeout: 15000 });
  await expect(page.locator('.lobby-header')).toHaveCSS('opacity', '1', { timeout: 15000 });
}

export async function createRoom(page, name, maxPlayers) {
  await page.getByRole('button', { name: /創建房間/ }).first().click();
  await page.getByPlaceholder('輸入房間名稱').fill(name);
  await page.getByRole('button', { name: `${maxPlayers} 人`, exact: true }).click();
  await page.locator('form button[type=submit]').click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}

/** @param {string} [roomName] - 大廳有多間房時指定要加入哪一間；不給就點第一間 */
export async function joinAndReady(page, roomName) {
  const scope = roomName
    ? page.getByRole('heading', { name: roomName, exact: true }).locator('xpath=ancestor::div[.//button][1]')
    : page;
  await scope.getByRole('button', { name: '加入遊戲' }).first().click();
  await page.getByRole('button', { name: '準備', exact: true }).click();
  await expect(page.getByRole('button', { name: '取消準備' })).toBeVisible();
}
