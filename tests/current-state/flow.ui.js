import { expect, test as base } from '@playwright/test';

const ROOMS_URL = 'http://127.0.0.1:9672/rooms.json?ns=demo-love-letter';
const OWNER = { Authorization: 'Bearer owner' };
const LOCAL = /^(https?|wss?):\/\/127\.0\.0\.1[:/]/;

const test = base.extend({
  context: async ({ context }, use) => {
    await blockRemote(context);
    await use(context);
  },
});

async function blockRemote(context) {
  await context.route((url) => !LOCAL.test(url.href), (route) => route.abort());
  await context.routeWebSocket((url) => !LOCAL.test(url.href), (ws) => ws.close());
}

async function readRooms() {
  return (await fetch(ROOMS_URL, { headers: OWNER })).json();
}

async function enterLobby(page) {
  await page.goto('/');
  await page.getByTestId('guest-login-button').click();
  await expect(page.getByRole('button', { name: '登出' })).toBeVisible();
}

const member = (id, name, isHost) => ({ id, name, isHost, isReady: isHost, isOnline: true });

/** 兩位玩家各用一個瀏覽器，開啟同一間等待中的房間 */
async function openBoards(browser, page, change) {
  const guestContext = await browser.newContext();
  await blockRemote(guestContext);
  const guestPage = await guestContext.newPage();
  const pages = [page, guestPage];
  const users = [];
  for (const [i, p] of pages.entries()) {
    await p.goto('/tests/current-state/board.html');
    await p.waitForFunction(() => window.board);
    users.push(await p.evaluate((name) => window.board.signIn(name), ['Host', 'Guest'][i]));
  }
  const [host, guest] = users.map((u) => u.uid);
  const id = `room_${host}`;
  await page.evaluate(([roomId, data]) => window.board.createRoom(roomId, data), [id, {
    name: '測試房', host, hostId: host, maxPlayers: 4,
    players: { [host]: member(host, 'Host', true), [guest]: member(guest, 'Guest', false) },
  }]);
  if (change) {
    await page.evaluate(([roomId, data]) => window.board.updateRoom(roomId, data), [id, change(host, guest)]);
  }
  for (const p of pages) await p.evaluate((roomId) => window.board.open(roomId), id);
  return { guestPage, guestContext };
}

test.beforeEach(async () => {
  await fetch(ROOMS_URL, { method: 'DELETE', headers: OWNER });
});

test('UI-1 訪客登入後進入大廳', async ({ page }, info) => {
  await enterLobby(page);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: info.outputPath('lobby.png') });
});

test('UI-2 缺口：送出創建房間後沒有建立房間', async ({ page }, info) => {
  await enterLobby(page);
  await page.getByRole('button', { name: /創建房間/ }).first().click();
  await page.getByPlaceholder('輸入房間名稱').fill('我的房間');
  await page.screenshot({ path: info.outputPath('create.png') });
  await page.locator('form button[type=submit]').click();
  await expect(page.getByPlaceholder('輸入房間名稱')).toBeHidden();
  await page.waitForTimeout(1000);
  expect(await readRooms()).toBeNull();
  await expect(page.getByRole('button', { name: '登出' })).toBeVisible();
});

test('UI-3 缺口：點「加入遊戲」沒有加入房間', async ({ page }, info) => {
  await fetch(ROOMS_URL, {
    method: 'PUT',
    headers: OWNER,
    body: JSON.stringify({
      r1: {
        name: '別人的房間', host: 'x', hostId: 'x', hostName: 'X', status: 'waiting', createdAt: 1, maxPlayers: 4,
        players: { x: member('x', 'X', true) },
      },
    }),
  });
  await enterLobby(page);
  await page.getByRole('button', { name: '加入遊戲' }).click();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: info.outputPath('join.png') });
  expect(Object.keys((await readRooms()).r1.players)).toEqual(['x']);
});

test('UI-4 缺口：準備後開始遊戲，兩位玩家的畫面都變空白', async ({ page, browser }, info) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const { guestPage, guestContext } = await openBoards(browser, page);
  await guestPage.getByRole('button', { name: '準備', exact: true }).click();
  await page.getByRole('button', { name: '開始遊戲' }).click();
  await expect(page.locator('#root')).toBeEmpty();
  await expect(guestPage.locator('#root')).toBeEmpty();
  expect(errors.join()).toContain("reading 'color'");
  await page.screenshot({ path: info.outputPath('started.png') });
  await guestContext.close();
});

test('UI-5 缺口：存活的對手顯示為已淘汰', async ({ page, browser }, info) => {
  const seat = (id, name, rest) => ({ id, name, isProtected: false, score: 2, ...rest });
  const { guestContext } = await openBoards(browser, page, (host, guest) => ({
    status: 'playing',
    gameState: {
      players: {
        [host]: seat(host, 'Host', { isAlive: false }),
        [guest]: seat(guest, 'Guest', { isAlive: true, hand: [{ value: 2, name: '牧師' }] }),
      },
      deck: [{ value: 1, name: '衛兵' }], currentPlayerIds: [host, guest], currentPlayerIndex: 1, round: 1, phase: 'draw',
    },
  }));
  await expect(page.getByText('已淘汰')).toBeVisible();
  await page.screenshot({ path: info.outputPath('opponent.png') });
  await guestContext.close();
});
