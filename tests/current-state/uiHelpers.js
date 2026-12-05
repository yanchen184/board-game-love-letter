import { expect, test as base } from '@playwright/test';
import { ownerFetch, readRoom, writeRoom } from './owner.js';

const LOCAL = /^(https?|wss?):\/\/127\.0\.0\.1[:/]/;
export const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

/** 只允許連到本機（vite 與模擬器），擋掉所有對外連線 */
export async function blockRemote(context) {
  await context.route((url) => !LOCAL.test(url.href), (route) => route.abort());
  await context.routeWebSocket((url) => !LOCAL.test(url.href), (ws) => ws.close());
}

export const test = base.extend({
  context: async ({ context }, use) => {
    await blockRemote(context);
    await use(context);
  },
});

export async function newPlayer(browser, options = {}) {
  const context = await browser.newContext(options);
  await blockRemote(context);
  return { context, page: await context.newPage() };
}

export async function resetDatabase() {
  await Promise.all(['games', 'lobby', 'users', 'presence'].map((path) => ownerFetch(path, { method: 'DELETE' })));
}

export const readLobby = async () => (await ownerFetch('lobby')) || {};

export async function enterLobby(page) {
  await page.goto('/');
  await page.getByTestId('guest-login-button').click();
  await expect(page.getByRole('button', { name: '登出' })).toBeVisible();
}

export async function createRoomFromLobby(page, name, maxPlayers) {
  await enterLobby(page);
  await page.getByRole('button', { name: /創建房間/ }).first().click();
  await page.getByPlaceholder('輸入房間名稱').fill(name);
  if (maxPlayers) await page.getByRole('button', { name: `${maxPlayers} 人`, exact: true }).click();
  await page.locator('form button[type=submit]').click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}

export async function joinFromLobby(page) {
  await enterLobby(page);
  await page.getByRole('button', { name: '加入遊戲' }).first().click();
  await page.getByRole('button', { name: '準備', exact: true }).click();
  await expect(page.getByRole('button', { name: '取消準備' })).toBeVisible();
}

export const hand = (page) => page.getByRole('region', { name: '我的手牌' }).getByRole('button', { name: /^\d / });
export const handCards = (page) => page.getByRole('region', { name: '我的手牌' }).getByLabel(/^\d /);

export const member = (id, name, isHost) => ({ id, name, isHost, isReady: isHost });

/**
 * 每位玩家各用一個瀏覽器登入；在 Node 端以 owner 身分寫入房間後，所有人開啟牌桌
 * @param {import('@playwright/test').Browser} browser
 * @param {import('@playwright/test').Page} page - 房主
 * @param {(host: string, guest: string) => Object} [change] - 覆寫房間欄位（例如布置 gameState）
 */
export async function openBoards(browser, page, change) {
  const guest = await newPlayer(browser);
  const pages = [page, guest.page];
  const uids = [];
  for (const [i, p] of pages.entries()) {
    await p.goto('/tests/current-state/board.html');
    await p.waitForFunction(() => window.board);
    uids.push((await p.evaluate((name) => window.board.signIn(name), ['Host', 'Guest'][i])).uid);
  }
  const [hostId, guestId] = uids;
  const id = `room_${hostId}`;
  await writeRoom(id, {
    name: '測試房',
    host: hostId,
    hostId,
    hostName: 'Host',
    maxPlayers: 4,
    status: 'waiting',
    createdAt: 1,
    players: { [hostId]: member(hostId, 'Host', true), [guestId]: member(guestId, 'Guest', false) },
    ...(change ? change(hostId, guestId) : {}),
  });
  for (const p of pages) await p.evaluate((roomId) => window.board.open(roomId), id);
  return { roomId: id, guestPage: guest.page, guestContext: guest.context };
}

/** 出牌策略：遵守伯爵夫人規則、不主動打出公主 */
function chooseCard(values) {
  const countess = values.indexOf(7);
  if (countess >= 0 && (values.includes(5) || values.includes(6))) return countess;
  if (values[0] === 8) return 1;
  return 0;
}

/** 用畫面完成目前玩家的一個動作（抽牌或出牌） */
export async function takeTurn(page, state, uid) {
  if (state.phase === 'draw') {
    await page.getByRole('button', { name: '抽牌', exact: true }).click();
    return;
  }
  const values = state.players[uid].hand.map((c) => c.value);
  await expect(hand(page)).toHaveCount(values.length);
  await hand(page).nth(chooseCard(values)).click();
  await page.getByRole('button', { name: /^打出/ }).waitFor();
  const targets = page.getByRole('group', { name: '選擇目標' }).getByRole('button');
  if (await targets.count()) await targets.first().click();
  const guesses = page.getByRole('group', { name: '猜測手牌' }).getByRole('button');
  if (await guesses.count()) await guesses.first().click();
  await page.getByRole('button', { name: /^打出/ }).click();
}

export async function waitForChange(roomId, before) {
  await expect.poll(async () => JSON.stringify(await readRoom(roomId)), { timeout: 10000 }).not.toBe(before);
}

/** 依目前輪到的玩家操作對應的畫面，直到整場結束 */
export async function playToEnd(roomId, pageOf) {
  let actions = 0;
  for (let room = await readRoom(roomId); room.status === 'playing'; room = await readRoom(roomId)) {
    const state = room.gameState;
    const uid = state.currentPlayerIds[state.currentPlayerIndex];
    await takeTurn(pageOf[uid], state, uid);
    await waitForChange(roomId, JSON.stringify(room));
    actions += 1;
    expect(actions).toBeLessThan(1500);
  }
  return readRoom(roomId);
}

/** 頁面沒有水平捲動 */
export async function expectNoHorizontalOverflow(page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
}
