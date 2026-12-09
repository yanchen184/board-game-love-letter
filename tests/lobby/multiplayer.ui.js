/**
 * 三人、四人整場與牧師看牌（player-interface UI-8、UI-9、UI-12）：每位玩家各自在大廳註冊，全程只用畫面操作。
 */
import { expect, test } from '@playwright/test';
import { LOBBY_ORIGIN } from './lobbyTarget.js';
import { playToEnd } from './table.js';
import {
  RUN, account, createRoom, expectInLobby, joinAndReady, newPlayer, registerOnLobby,
} from './players.js';

/** 獲勝所需代幣數（AEG 規則書：2 人 7、3 人 5、4 人 4） */
const TOKENS_TO_WIN = { 3: 5, 4: 4 };
const PEEK = /你看到 (.+) 的手牌：/;

async function seatPlayers(browser, errors, count) {
  const users = Array.from({ length: count }, (_, i) => account(`玩家${i + 1}號`, `mp${count}-${i}`));
  const pages = [];
  for (const user of users) {
    const page = await newPlayer(browser, errors);
    await page.goto(`${LOBBY_ORIGIN}/login.html`);
    await registerOnLobby(page, user);
    await page.goto('/');
    await expectInLobby(page, user);
    pages.push(page);
  }
  const roomName = `${count}人房-${RUN}`;
  await createRoom(pages[0], roomName, count);
  for (const page of pages.slice(1)) await joinAndReady(page, roomName);
  await pages[0].getByRole('button', { name: '開始遊戲' }).click();
  await Promise.all(pages.map((page) => expect(page.getByRole('region', { name: '我的手牌' })).toBeVisible()));
  return { users, pages };
}

const logOf = (page) => page.getByRole('region', { name: '遊戲紀錄' }).innerText();

/** 頁面上自己的看牌提示文字；沒有時回 null */
async function peekText(page) {
  const peek = page.getByText(PEEK);
  return (await peek.count()) ? peek.innerText() : null;
}

/**
 * 牧師看牌：只有出牌者看得到對方手牌，其他人只看到紀錄；出牌者下次抽牌後看牌消失。
 * 每位玩家的看牌留到自己下次抽牌，所以其他頁面可能還顯示他們自己先前的看牌，但不會出現這次的。
 * @returns 每次動作後的檢查器（傳給 playToEnd）與已驗證次數
 */
function peekWatcher(pages, users) {
  const verified = { shown: 0, cleared: 0 };
  const open = new Map();
  const onAction = async (_count, { page, kind }) => {
    const index = pages.indexOf(page);
    if (kind === 'draw') {
      await expect(page.getByText(PEEK)).toHaveCount(0);
      if (open.delete(index)) verified.cleared += 1;
      return;
    }
    const text = await peekText(page);
    if (!text || text === open.get(index)) return;
    const line = `${users[index].name} 查看了 ${text.match(PEEK)[1]} 的手牌`;
    for (const [i, other] of pages.entries()) {
      if (i === index) continue;
      await expect.poll(() => logOf(other), { timeout: 15000 }).toContain(line);
      const seen = await peekText(other);
      if (seen !== null) expect(seen, '其他玩家只看得到自己先前的看牌').toBe(open.get(i));
    }
    verified.shown += 1;
    open.set(index, text);
  };
  return { onAction, verified };
}

async function expectGameOver(pages, users, goal) {
  const rows = pages[0].getByRole('dialog', { name: '遊戲結束' }).getByRole('listitem');
  await expect(rows).toHaveCount(users.length);
  const scores = (await rows.allInnerTexts()).map((text) => Number(text.match(/(\d+) 枚代幣/)[1]));
  expect(scores[0]).toBe(goal);
  expect(scores.slice(1).every((score) => score < goal)).toBe(true);
  const winnerName = (await rows.first().innerText()).split('\n')[0].trim();
  for (const [i, page] of pages.entries()) {
    const headline = users[i].name === winnerName ? '🎉 你贏得遊戲！' : `${winnerName} 贏得遊戲`;
    await expect(page.getByRole('dialog', { name: '遊戲結束' })).toContainText(headline);
  }
}

for (const count of [3, 4]) {
  test(`${count} 人整場打到 ${TOKENS_TO_WIN[count]} 枚代幣，牧師看牌只給出牌者看`, async ({ browser }) => {
    const errors = [];
    const { users, pages } = await seatPlayers(browser, errors, count);
    const { onAction, verified } = peekWatcher(pages, users);
    await playToEnd(pages, onAction);
    await expectGameOver(pages, users, TOKENS_TO_WIN[count]);
    expect(verified.shown, '整場至少驗到一次牧師看牌').toBeGreaterThan(0);
    expect(verified.cleared, '看牌者下次抽牌後看牌消失').toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
}
