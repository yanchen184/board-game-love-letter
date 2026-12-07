import { expect } from '@playwright/test';
import { readRoom, writeRoom, ownerFetch } from './owner.js';
import { lobbySummary } from '../../src/services/onlineTable.js';
import {
  createRoomFromLobby, enterLobby, handCards, hand, member, newPlayer, openBoards, playToEnd,
  readLobby, resetDatabase, test,
} from './uiHelpers.js';

test.beforeEach(resetDatabase);

test('UI-1 訪客登入後進入大廳', async ({ page }, info) => {
  await enterLobby(page);
  await page.screenshot({ path: info.outputPath('lobby.png') });
});

test('UI-2 送出創建房間後建立房間並進入等待室', async ({ page }, info) => {
  await createRoomFromLobby(page, '我的房間');
  await page.screenshot({ path: info.outputPath('create.png') });
  const [[roomId, summary]] = Object.entries(await readLobby());
  expect(summary).toMatchObject({ name: '我的房間', status: 'waiting', playerCount: 1 });
  const room = await readRoom(roomId);
  expect(room.host).toBe(room.hostId);
  expect(await ownerFetch(`users/${room.host}/room`)).toBe(roomId);
});

test('UI-3 點「加入遊戲」會加入房間並進入等待室', async ({ page }, info) => {
  const room = {
    name: '別人的房間', host: 'x', hostId: 'x', hostName: 'X', status: 'waiting', createdAt: 1, maxPlayers: 4,
    players: { x: member('x', 'X', true) },
  };
  await writeRoom('room_r1', room);
  await ownerFetch('lobby/room_r1', { method: 'PUT', body: lobbySummary(room) });
  await enterLobby(page);
  await page.getByRole('button', { name: '加入遊戲' }).click();
  await expect(page.getByRole('button', { name: '準備', exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('join.png') });
  expect(Object.keys((await readRoom('room_r1')).players)).toHaveLength(2);
  expect((await readLobby()).room_r1.playerCount).toBe(2);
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
  const seat = (id, name, rest) => ({
    id, name, isProtected: false, score: 2, hand: [], discardPile: [], ...rest,
  });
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
    id, name, isAlive: true, isProtected: false, score: 0, discardPile: [],
    hand: cards.map(([value, cardName]) => ({ value, name: cardName })),
  });
  const { roomId, guestContext } = await openBoards(browser, page, (host, guest) => ({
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
  const { gameState } = await readRoom(roomId);
  expect(gameState.round).toBe(2);
  expect(Object.values(gameState.players).find((p) => p.name === 'Host').score).toBe(1);
  await guestContext.close();
});

test('UI-12 牧師看牌只顯示給出牌者，到自己下一回合抽牌時消失', async ({ page, browser }, info) => {
  const card = ([value, name]) => ({ value, name });
  const seat = (id, name, cards) => ({
    id, name, isAlive: true, isProtected: false, score: 0, discardPile: [], hand: cards.map(card),
  });
  const { roomId, guestPage, guestContext } = await openBoards(browser, page, (host, guest) => ({
    status: 'playing',
    gameState: {
      players: { [host]: seat(host, 'Host', [[2, '牧師'], [3, '男爵']]), [guest]: seat(guest, 'Guest', [[6, '國王']]) },
      deck: [[1, '衛兵'], [4, '侍女']].map(card),
      currentPlayerIds: [host, guest], currentPlayerIndex: 0, round: 1, phase: 'play',
    },
  }));
  await hand(page).first().click();
  await page.getByRole('group', { name: '選擇目標' }).getByRole('button', { name: 'Guest' }).click();
  await page.getByRole('button', { name: '打出牧師' }).click();

  const peek = page.getByText('你看到 Guest 的手牌：國王');
  await expect(peek).toBeVisible();
  await expect(guestPage.getByText('Host 查看了 Guest 的手牌').first()).toBeVisible();
  await expect(guestPage.getByText(/你看到/)).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('priest-viewer.png') });
  await guestPage.screenshot({ path: info.outputPath('priest-target.png') });

  await guestPage.getByRole('button', { name: '抽牌', exact: true }).click();
  await guestPage.getByRole('region', { name: '我的手牌' }).getByRole('button', { name: /^4 / }).click();
  await guestPage.getByRole('button', { name: '打出侍女' }).click();
  await expect(peek).toBeVisible();
  await page.getByRole('button', { name: '抽牌', exact: true }).click();
  await expect(handCards(page)).toHaveCount(2);
  await expect(page.getByText(/你看到/)).toHaveCount(0);
  const { gameState } = await readRoom(roomId);
  expect(Object.values(gameState.players).every((p) => !p.peek)).toBe(true);
  await guestContext.close();
});

test('UI-7 兩位玩家從大廳建房、加入、開局，打到整場結算', async ({ page, browser }, info) => {
  test.setTimeout(900000);
  const errors = [];
  const guest = await newPlayer(browser);
  const guestPage = guest.page;
  for (const p of [page, guestPage]) p.on('pageerror', (error) => errors.push(error.message));

  await createRoomFromLobby(page, '決戰');
  await enterLobby(guestPage);
  await guestPage.getByRole('button', { name: '加入遊戲' }).click();
  await guestPage.getByRole('button', { name: '準備', exact: true }).click();
  await page.getByRole('button', { name: '開始遊戲' }).click();

  const [roomId] = Object.keys(await readLobby());
  await expect.poll(async () => (await readRoom(roomId)).status).toBe('playing');
  const created = await readRoom(roomId);
  const guestUid = Object.keys(created.players).find((uid) => uid !== created.host);
  const finished = await playToEnd(roomId, { [created.host]: page, [guestUid]: guestPage });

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
  expect(await readLobby()).toEqual({});
  await guest.context.close();
});
