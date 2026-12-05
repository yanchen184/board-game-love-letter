import { expect, test as base } from '@playwright/test';

const DB_URL = 'http://127.0.0.1:9672';
const ROOMS_URL = `${DB_URL}/rooms.json?ns=demo-love-letter`;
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

async function readRoom(id) {
  return (await fetch(`${DB_URL}/rooms/${id}.json?ns=demo-love-letter`, { headers: OWNER })).json();
}

async function enterLobby(page) {
  await page.goto('/');
  await page.getByTestId('guest-login-button').click();
  await expect(page.getByRole('button', { name: '登出' })).toBeVisible();
}

const hand = (page) => page.getByRole('region', { name: '我的手牌' }).getByRole('button', { name: /^\d / });
const handCards = (page) => page.getByRole('region', { name: '我的手牌' }).getByLabel(/^\d /);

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

/** 出牌策略：遵守伯爵夫人規則、不主動打出公主 */
function chooseCard(values) {
  const countess = values.indexOf(7);
  if (countess >= 0 && (values.includes(5) || values.includes(6))) return countess;
  if (values[0] === 8) return 1;
  return 0;
}

/** 用畫面完成目前玩家的一個動作（抽牌或出牌） */
async function takeTurn(page, state, uid) {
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

async function waitForChange(roomId, before) {
  await expect.poll(async () => JSON.stringify(await readRoom(roomId)), { timeout: 10000 }).not.toBe(before);
}

test.beforeEach(async () => {
  await fetch(ROOMS_URL, { method: 'DELETE', headers: OWNER });
});

test('UI-1 訪客登入後進入大廳', async ({ page }, info) => {
  await enterLobby(page);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: info.outputPath('lobby.png') });
});

test('UI-2 送出創建房間後建立房間並進入等待室', async ({ page }, info) => {
  await enterLobby(page);
  await page.getByRole('button', { name: /創建房間/ }).first().click();
  await page.getByPlaceholder('輸入房間名稱').fill('我的房間');
  await page.locator('form button[type=submit]').click();
  await expect(page.getByRole('heading', { name: '我的房間' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('create.png') });
  const rooms = Object.values(await readRooms());
  expect(rooms).toHaveLength(1);
  expect(rooms[0]).toMatchObject({ name: '我的房間', status: 'waiting' });
  expect(rooms[0].host).toBe(rooms[0].hostId);
});

test('UI-3 點「加入遊戲」會加入房間並進入等待室', async ({ page }, info) => {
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
  await expect(page.getByRole('button', { name: '準備', exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('join.png') });
  expect(Object.keys((await readRooms()).r1.players)).toHaveLength(2);
});

test('UI-4 準備後開始遊戲，兩位玩家都看到牌桌與手牌', async ({ page, browser }, info) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const { guestPage, guestContext } = await openBoards(browser, page);
  await guestPage.getByRole('button', { name: '準備', exact: true }).click();
  await page.getByRole('button', { name: '開始遊戲' }).click();
  for (const p of [page, guestPage]) {
    await expect(handCards(p)).toHaveCount(1);
  }
  await expect(page.getByText('公開移除：')).toBeVisible();
  expect(errors).toEqual([]);
  await page.screenshot({ path: info.outputPath('started.png') });
  await guestContext.close();
});

test('UI-5 對手的存活狀態依 isAlive 顯示', async ({ page, browser }, info) => {
  const seat = (id, name, rest) => ({ id, name, isProtected: false, score: 2, ...rest });
  const { guestPage, guestContext } = await openBoards(browser, page, (host, guest) => ({
    status: 'playing',
    gameState: {
      players: {
        [host]: seat(host, 'Host', { isAlive: false }),
        [guest]: seat(guest, 'Guest', { isAlive: true, hand: [{ value: 2, name: '牧師' }] }),
      },
      deck: [{ value: 1, name: '衛兵' }], currentPlayerIds: [host, guest], currentPlayerIndex: 1, round: 1, phase: 'draw',
    },
  }));
  await expect(guestPage.getByRole('region', { name: '對手' }).getByText('已淘汰')).toBeVisible();
  await expect(page.getByRole('region', { name: '對手' })).toBeVisible();
  await expect(page.getByRole('region', { name: '對手' }).getByText('已淘汰')).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('opponent.png') });
  await guestContext.close();
});

test('UI-6 衛兵出牌：選目標、猜牌後淘汰對手', async ({ page, browser }, info) => {
  const seat = (id, name, cards) => ({
    id, name, isAlive: true, isProtected: false, score: 0,
    hand: cards.map(([value, cardName]) => ({ value, name: cardName })),
  });
  const { guestContext } = await openBoards(browser, page, (host, guest) => ({
    status: 'playing',
    gameState: {
      players: { [host]: seat(host, 'Host', [[1, '衛兵'], [4, '侍女']]), [guest]: seat(guest, 'Guest', [[3, '男爵']]) },
      deck: [{ value: 2, name: '牧師' }], currentPlayerIds: [host, guest], currentPlayerIndex: 0, round: 1, phase: 'play',
    },
  }));
  await hand(page).first().click();
  const play = page.getByRole('button', { name: '打出衛兵' });
  await expect(play).toBeDisabled();
  await page.getByRole('group', { name: '選擇目標' }).getByRole('button', { name: 'Guest' }).click();
  const guesses = page.getByRole('group', { name: '猜測手牌' });
  await expect(guesses.getByRole('button', { name: /衛兵/ })).toHaveCount(0);
  await guesses.getByRole('button', { name: '3 男爵' }).click();
  await play.click();
  await expect(page.getByText('猜中 男爵').first()).toBeVisible();
  await page.screenshot({ path: info.outputPath('guard.png') });
  const { gameState } = Object.values(await readRooms())[0];
  expect(gameState.round).toBe(2);
  expect(Object.values(gameState.players).find((p) => p.name === 'Host').score).toBe(1);
  await guestContext.close();
});

test('UI-7 兩位玩家從大廳建房、加入、開局，打到整場結算', async ({ page, browser }, info) => {
  test.setTimeout(900000);
  const errors = [];
  const guestContext = await browser.newContext();
  await blockRemote(guestContext);
  const guestPage = await guestContext.newPage();
  for (const p of [page, guestPage]) p.on('pageerror', (error) => errors.push(error.message));

  await enterLobby(page);
  await page.getByRole('button', { name: /創建房間/ }).first().click();
  await page.getByPlaceholder('輸入房間名稱').fill('決戰');
  await page.locator('form button[type=submit]').click();
  await expect(page.getByRole('heading', { name: '決戰' })).toBeVisible();
  await enterLobby(guestPage);
  await guestPage.getByRole('button', { name: '加入遊戲' }).click();
  await guestPage.getByRole('button', { name: '準備', exact: true }).click();
  await page.getByRole('button', { name: '開始遊戲' }).click();

  const [roomId, created] = Object.entries(await readRooms())[0];
  const guestUid = Object.keys(created.players).find((uid) => uid !== created.host);
  const pageOf = { [created.host]: page, [guestUid]: guestPage };
  await expect.poll(async () => (await readRoom(roomId)).status).toBe('playing');

  let actions = 0;
  for (let room = await readRoom(roomId); room.status === 'playing'; room = await readRoom(roomId)) {
    const state = room.gameState;
    const uid = state.currentPlayerIds[state.currentPlayerIndex];
    await takeTurn(pageOf[uid], state, uid);
    await waitForChange(roomId, JSON.stringify(room));
    actions += 1;
    expect(actions).toBeLessThan(1000);
  }

  const finished = await readRoom(roomId);
  expect(finished.status).toBe('finished');
  expect(finished.gameState.players[finished.gameState.winner].score).toBe(7);
  for (const p of [page, guestPage]) {
    await expect(p.getByRole('dialog', { name: '遊戲結束' })).toBeVisible();
  }
  await page.screenshot({ path: info.outputPath('finished.png') });
  expect(errors).toEqual([]);

  for (const p of [page, guestPage]) {
    await p.getByRole('button', { name: '返回大廳' }).click();
    await expect(p.getByRole('button', { name: '登出' })).toBeVisible();
  }
  expect(await readRoom(roomId)).toBeNull();
  await guestContext.close();
});
