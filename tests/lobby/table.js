/**
 * 只靠畫面操作牌桌：看哪個頁面有「抽牌」鈕或可點的手牌就輪到誰，照伯爵夫人規則出牌，直到每個頁面都出現「遊戲結束」。
 */
import { expect } from '@playwright/test';

const handRegion = (page) => page.getByRole('region', { name: '我的手牌' });
const playable = (page) => handRegion(page).getByRole('button', { name: /^\d / });

/** 出牌策略：遵守伯爵夫人規則、不主動打出公主 */
export function chooseCard(values) {
  const countess = values.indexOf(7);
  if (countess >= 0 && (values.includes(5) || values.includes(6))) return countess;
  if (values[0] === 8) return 1;
  return 0;
}

const snapshot = (pages) => Promise.all(pages.map((p) => p.locator('body').innerText())).then((t) => t.join('\u0000'));

async function act(page) {
  const draw = handRegion(page).getByRole('button', { name: '抽牌', exact: true });
  if (await draw.isVisible()) {
    await draw.click();
    return true;
  }
  const cards = playable(page);
  const count = await cards.count();
  if (count < 2) return false;
  const labels = await cards.evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
  const values = labels.map((label) => Number(label.split(' ')[0]));
  await cards.nth(chooseCard(values)).click();
  const submit = page.getByRole('button', { name: /^打出/ });
  await submit.waitFor();
  const targets = page.getByRole('group', { name: '選擇目標' }).getByRole('button');
  if (await targets.count()) await targets.first().click();
  const guesses = page.getByRole('group', { name: '猜測手牌' }).getByRole('button');
  if (await guesses.count()) await guesses.first().click();
  await submit.click();
  return true;
}

/**
 * @param {import('@playwright/test').Page[]} pages - 每位玩家的頁面
 * @returns {Promise<number>} 用畫面完成的動作數
 */
export async function playToEnd(pages) {
  const finished = () => Promise.all(pages.map((p) => p.getByRole('dialog', { name: '遊戲結束' }).isVisible()));
  let actions = 0;
  let idleSince = Date.now();
  while (!(await finished()).every(Boolean)) {
    const before = await snapshot(pages);
    let acted = false;
    for (const page of pages) {
      if (await act(page)) {
        acted = true;
        break;
      }
    }
    if (acted) {
      actions += 1;
      idleSince = Date.now();
      await expect.poll(() => snapshot(pages), { timeout: 15000 }).not.toBe(before);
    } else {
      expect(Date.now() - idleSince, '沒有任何頁面可以操作').toBeLessThan(20000);
      await pages[0].waitForTimeout(250);
    }
    expect(actions).toBeLessThan(1500);
  }
  return actions;
}
