import { expect } from '@playwright/test';
import { ownerFetch, readRoom } from './owner.js';
import {
  PHONE, createRoomFromLobby, expectNoHorizontalOverflow, handCards, joinFromLobby, newPlayer, playToEnd,
  readLobby, resetDatabase, takeTurn, test, waitForChange,
} from './uiHelpers.js';

test.beforeEach(resetDatabase);

/** 房主在大廳建房，其餘玩家依序加入並準備，房主開局 */
async function startFromLobby(players, name, maxPlayers) {
  const [host, ...guests] = players;
  await createRoomFromLobby(host.page, name, maxPlayers);
  for (const guest of guests) await joinFromLobby(guest.page);
  await host.page.getByRole('button', { name: '開始遊戲' }).click();
  const [roomId] = Object.keys(await readLobby());
  await expect.poll(async () => (await readRoom(roomId)).status).toBe('playing');
  const room = await readRoom(roomId);
  return { roomId, room };
}

/** uid → 該玩家的頁面（依加入時間對應） */
function pagesByUid(room, players) {
  const uids = Object.values(room.players).sort((a, b) => a.joinedAt - b.joinedAt).map((p) => p.id);
  return Object.fromEntries(uids.map((uid, i) => [uid, players[i].page]));
}

async function fullGame(browser, page, count, info) {
  test.setTimeout(1800000);
  const errors = [];
  const others = await Promise.all(Array.from({ length: count - 1 }, () => newPlayer(browser)));
  const players = [{ page }, ...others];
  players.forEach((p) => p.page.on('pageerror', (error) => errors.push(error.message)));

  const { roomId, room } = await startFromLobby(players, `${count}人房`, count);
  expect(Object.keys(room.players)).toHaveLength(count);
  for (const p of players) await expect(handCards(p.page)).toHaveCount(1);
  await expect(page.getByRole('region', { name: '對手' }).getByText('張手牌')).toHaveCount(count - 1);

  const finished = await playToEnd(roomId, pagesByUid(room, players));
  const goal = { 3: 5, 4: 4 }[count];
  expect(finished.status).toBe('finished');
  expect(finished.gameState.players[finished.gameState.winner].score).toBe(goal);
  for (const p of players) await expect(p.page.getByRole('dialog', { name: '遊戲結束' })).toBeVisible();
  await page.screenshot({ path: info.outputPath(`finished-${count}p.png`) });
  expect(errors).toEqual([]);
  await Promise.all(others.map((p) => p.context.close()));
}

test('UI-8 三人從大廳開局並打到整場結算（5 枚代幣）', async ({ page, browser }, info) => {
  await fullGame(browser, page, 3, info);
});

test('UI-9 四人從大廳開局並打到整場結算（4 枚代幣）', async ({ page, browser }, info) => {
  await fullGame(browser, page, 4, info);
});

test('UI-10 手機 390×844：大廳、等待室、牌桌無水平捲動且可用觸控出牌', async ({ browser }, info) => {
  test.setTimeout(300000);
  const players = [await newPlayer(browser, PHONE), await newPlayer(browser, PHONE)];
  const [host, guest] = players;

  await createRoomFromLobby(host.page, '手機房', 2);
  await expectNoHorizontalOverflow(host.page);
  await host.page.screenshot({ path: info.outputPath('phone-waiting.png') });
  await joinFromLobby(guest.page);
  await expectNoHorizontalOverflow(guest.page);

  await host.page.getByRole('button', { name: '開始遊戲' }).tap();
  const [roomId] = Object.keys(await readLobby());
  await expect.poll(async () => (await readRoom(roomId)).status).toBe('playing');
  const room = await readRoom(roomId);
  const pageOf = pagesByUid(room, players);
  for (const p of players) {
    await expect(handCards(p.page)).toHaveCount(1);
    await expectNoHorizontalOverflow(p.page);
  }
  await host.page.screenshot({ path: info.outputPath('phone-table.png'), fullPage: true });

  for (let i = 0; i < 8; i += 1) {
    const current = await readRoom(roomId);
    if (current.status !== 'playing') break;
    const state = current.gameState;
    const uid = state.currentPlayerIds[state.currentPlayerIndex];
    await takeTurn(pageOf[uid], state, uid);
    await waitForChange(roomId, JSON.stringify(current));
    await expectNoHorizontalOverflow(pageOf[uid]);
  }
  await Promise.all(players.map((p) => p.context.close()));
});

test('UI-11 斷線重連：重新整理與關閉分頁後回到牌桌，對手看到離線與恢復', async ({ page, browser }, info) => {
  test.setTimeout(300000);
  const guest = await newPlayer(browser);
  const players = [{ page }, guest];
  const { roomId, room } = await startFromLobby(players, '重連房', 2);
  const guestUid = Object.keys(room.players).find((uid) => uid !== room.host);
  const presenceOf = () => ownerFetch(`presence/${roomId}/${guestUid}`);
  const opponents = page.getByRole('region', { name: '對手' });

  await expect.poll(presenceOf).toBe(true);
  await guest.page.reload();
  await expect(handCards(guest.page)).toHaveCount(1);
  await expect.poll(presenceOf).toBe(true);

  await guest.page.close();
  await expect.poll(presenceOf, { timeout: 15000 }).toBeNull();
  await expect(opponents.getByText('離線')).toBeVisible();
  await page.screenshot({ path: info.outputPath('opponent-offline.png') });

  const back = await guest.context.newPage();
  await back.goto('/');
  await expect(handCards(back)).toHaveCount(1);
  await expect.poll(presenceOf).toBe(true);
  await expect(opponents.getByText('離線')).toHaveCount(0);

  await guest.context.setOffline(true);
  await expect.poll(presenceOf, { timeout: 30000 }).toBeNull();
  await expect(opponents.getByText('離線')).toBeVisible();
  await guest.context.setOffline(false);
  await expect.poll(presenceOf, { timeout: 30000 }).toBe(true);
  await expect(opponents.getByText('離線')).toHaveCount(0);

  const pageOf = { [room.host]: page, [guestUid]: back };
  for (let i = 0; i < 4; i += 1) {
    const current = await readRoom(roomId);
    const state = current.gameState;
    const uid = state.currentPlayerIds[state.currentPlayerIndex];
    await takeTurn(pageOf[uid], state, uid);
    await waitForChange(roomId, JSON.stringify(current));
  }
  await guest.context.close();
});
