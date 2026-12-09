/**
 * 只靠畫面操作牌桌：看哪個頁面有「抽牌」鈕或可點的手牌就輪到誰，照伯爵夫人規則出牌，直到每個頁面都出現「遊戲結束」。
 */
import { expect } from '@playwright/test';

const handRegion = (page) => page.getByRole('region', { name: '我的手牌' });
// Reason: 手牌是帶 aria-label 的 div[role=button]；衛兵的猜測鈕是 <button>，名稱同樣以數字開頭
const playable = (page) => handRegion(page).locator('[role="button"][aria-label]');

/** 出牌策略：遵守伯爵夫人規則、不主動打出公主 */
export function chooseCard(values) {
  const countess = values.indexOf(7);
  if (countess >= 0 && (values.includes(5) || values.includes(6))) return countess;
  if (values[0] === 8) return 1;
  return 0;
}

const pageText = (page) => page.locator('body').innerText();

async function act(page) {
  const draw = handRegion(page).getByRole('button', { name: '抽牌', exact: true });
  if (await draw.isVisible()) {
    await draw.click();
    return 'draw';
  }
  const cards = playable(page);
  const count = await cards.count();
  if (count < 2) return null;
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
  await expect(submit).toBeHidden({ timeout: 15000 });
  return 'play';
}

/**
 * @param {import('@playwright/test').Page[]} pages - 每位玩家的頁面
 * @param {(actions: number, last: { page: import('@playwright/test').Page, kind: 'draw' | 'play' }) => Promise<void>} [onAction]
 *   每個動作被伺服器接受後呼叫
 * @returns {Promise<number>} 用畫面完成的動作數
 */
export async function playToEnd(pages, onAction = async () => {}) {
  const finished = () => Promise.all(pages.map((p) => p.getByRole('dialog', { name: '遊戲結束' }).isVisible()));
  let actions = 0;
  let idleSince = Date.now();
  while (!(await finished()).every(Boolean)) {
    let actor = null;
    for (const page of pages) {
      const before = await pageText(page);
      const kind = await act(page);
      if (kind) {
        actor = { page, before, kind };
        break;
      }
    }
    if (actor) {
      actions += 1;
      idleSince = Date.now();
      // Reason: 等出手的那一頁自己更新；只等任一頁變動時，出手頁可能還顯示舊的「抽牌」鈕而再點一次
      await expect.poll(() => pageText(actor.page), { timeout: 15000 }).not.toBe(actor.before);
      await onAction(actions, { page: actor.page, kind: actor.kind });
    } else {
      expect(Date.now() - idleSince, '沒有任何頁面可以操作').toBeLessThan(20000);
      await pages[0].waitForTimeout(250);
    }
    expect(actions).toBeLessThan(1500);
  }
  return actions;
}
