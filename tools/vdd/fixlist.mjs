/**
 * 正式環境驗收待修清單：兩個大廳帳號（A 桌機 1280×720、B 手機 390×844）登入情書，
 * 截圖並量測大廳標題列、等待室房號、牌桌記牌表位置；帶 HOLD 時開局後等待外部重新部署，
 * 驗證兩人自動重連並回到同一局。帳號名稱換成「玩家 A／玩家 B」，登入欄位模糊。
 *
 *   ACCOUNTS=<accounts.json> node tools/vdd/fixlist.mjs <輸出資料夾> [HOLD]
 *
 * HOLD 模式開局後寫出 <輸出資料夾>/hold.flag，看到 <輸出資料夾>/go.flag 才繼續。
 * 輸出：截圖 *.png、metrics.json
 */
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { maskScript } from './mask.js';

const [OUT, MODE] = process.argv.slice(2);
const LOBBY = 'https://game.yanchen.app';
const GAME = 'https://love.yanchen.app';

if (!OUT || !process.env.ACCOUNTS) {
  console.error('用法：ACCOUNTS=<accounts.json> node tools/vdd/fixlist.mjs <輸出資料夾> [HOLD]');
  process.exit(2);
}
const accounts = JSON.parse(readFileSync(process.env.ACCOUNTS, 'utf8'));
const players = [
  { key: 'A', alias: '玩家 A', account: accounts.a, viewport: { width: 1280, height: 720 }, options: {} },
  { key: 'B', alias: '玩家 B', account: accounts.b, viewport: { width: 390, height: 844 }, options: { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
];
const aliases = players.map((p) => [p.account.name, p.alias]);
mkdirSync(OUT, { recursive: true });
const metrics = {};
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const shot = (page, name) => page.screenshot({ path: join(OUT, `${name}.png`) });
const box = async (locator) => ((await locator.count()) ? locator.first().boundingBox() : null);

async function enter(browser, p) {
  p.context = await browser.newContext({ viewport: p.viewport, ...p.options, locale: 'zh-TW' });
  await p.context.addInitScript(maskScript, { aliases });
  const page = await p.context.newPage();
  await page.goto(`${LOBBY}/`);
  await page.locator('a[href^="/login"]:visible').first().click();
  const form = page.locator('#form-login');
  await form.locator('input[name=email]').fill(p.account.email);
  await form.locator('input[name=password]').fill(p.account.password);
  await form.locator('button[type=submit]').click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  const entry = page.locator(`a[href="${GAME}/"]:visible`).first();
  const popup = p.context.waitForEvent('page');
  await entry.click();
  p.game = await popup;
  const lobby = p.game.getByTestId('header-player-name');
  const leave = p.game.getByRole('button', { name: '離開房間' });
  await lobby.or(leave).first().waitFor({ timeout: 30000 });
  if (await leave.isVisible()) {
    p.game.once('dialog', (d) => d.accept());
    await leave.click();
    await lobby.waitFor({ timeout: 30000 });
  }
  await sleep(1500);
}

/** 標題列：高度、h1 是否單行、登出按鈕尺寸、是否有水平捲動 */
async function measureHeader(page) {
  return page.evaluate(() => {
    const header = document.querySelector('header');
    const h1 = header.querySelector('h1');
    const logout = document.querySelector('[data-testid="logout-button"]');
    const lineHeight = parseFloat(getComputedStyle(h1).lineHeight);
    const r = (el) => el && el.getBoundingClientRect();
    return {
      headerHeight: Math.round(r(header).height),
      titleLines: Math.round(r(h1).height / lineHeight),
      logout: { width: Math.round(r(logout).width), height: Math.round(r(logout).height) },
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
}

/** 記牌表在目前視窗內的位置：完整落在第一屏才算可見 */
async function measureTracker(page) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(400);
  const rect = await box(page.getByRole('region', { name: '記牌' }));
  const { height } = page.viewportSize();
  return { top: rect && Math.round(rect.y), bottom: rect && Math.round(rect.y + rect.height), viewport: height, aboveFold: !!rect && rect.y + rect.height <= height };
}

const handOf = (page) => page.getByRole('region', { name: '我的手牌' });
/** 牌桌頂列的回合、牌堆、階段文字，重連前後相同代表回到同一局同一個狀態 */
const tableStats = async (page) => (await page.locator('header').first().innerText()).replace(/\s+/g, ' ').replace(/輪到你了！|離開遊戲/g, '').trim();

const browser = await chromium.launch({ channel: 'chrome' });
const [a, b] = players;
try {
  await Promise.all(players.map((p) => enter(browser, p)));
  metrics.mobileHeader = await measureHeader(b.game);
  await shot(b.game, 'B-lobby-390');
  metrics.desktopHeader = await measureHeader(a.game);

  await a.game.getByRole('button', { name: /創建/ }).first().click();
  await a.game.getByPlaceholder('輸入房間名稱').fill('待修驗收');
  await a.game.getByRole('button', { name: '2 人', exact: true }).click();
  await a.game.locator('form button[type=submit]').click();
  await a.game.getByRole('heading', { name: '待修驗收' }).waitFor();
  const join = b.game.getByRole('button', { name: '加入遊戲' }).first();
  await join.waitFor({ timeout: 20000 });
  await shot(b.game, 'B-roomlist-390');
  await join.click();
  await b.game.getByRole('button', { name: '準備', exact: true }).waitFor();
  await sleep(800);
  const codeA = a.game.getByTestId('room-code');
  const codeB = b.game.getByTestId('room-code');
  metrics.roomCode = {
    A: (await codeA.count()) ? await codeA.innerText() : null,
    B: (await codeB.count()) ? await codeB.innerText() : null,
  };
  await shot(a.game, 'A-waiting-1280');
  await shot(b.game, 'B-waiting-390');

  await b.game.getByRole('button', { name: '準備', exact: true }).click();
  await b.game.getByRole('button', { name: '取消準備' }).waitFor();
  await a.game.getByRole('button', { name: '開始遊戲' }).click();
  await handOf(a.game).waitFor();
  await handOf(b.game).waitFor();
  await sleep(1500);
  metrics.tracker1280 = await measureTracker(a.game);
  await shot(a.game, 'A-table-1280x720');
  await a.game.setViewportSize({ width: 1440, height: 900 });
  await sleep(800);
  metrics.tracker1440 = await measureTracker(a.game);
  await shot(a.game, 'A-table-1440x900');
  await a.game.setViewportSize(a.viewport);

  if (MODE === 'HOLD') {
    const before = { A: await tableStats(a.game), B: await tableStats(b.game) };
    const banners = { A: false, B: false };
    for (const p of players) {
      p.game.getByTestId('connection-banner').waitFor({ timeout: 600000 }).then(() => { banners[p.key] = true; }).catch(() => {});
    }
    writeFileSync(join(OUT, 'hold.flag'), `${Date.now()}\n`);
    console.log('HOLD：等待 go.flag');
    while (!existsSync(join(OUT, 'go.flag'))) await sleep(1000);
    const deployedAt = Date.now();
    await Promise.all(players.map((p) => p.game.getByTestId('connection-banner').waitFor({ timeout: 60000 }).catch(() => {})));
    await Promise.all(players.map((p) => shot(p.game, `${p.key}-reconnecting`).catch(() => {})));
    await Promise.all(players.map((p) => p.game.getByTestId('connection-banner').waitFor({ state: 'hidden', timeout: 90000 })));
    const recoveredAt = Date.now();
    await sleep(1500);
    await Promise.all(players.map((p) => handOf(p.game).waitFor({ timeout: 15000 })));
    metrics.reconnect = {
      bannerShown: banners,
      recoveredSeconds: Math.round((recoveredAt - deployedAt) / 1000),
      tableBefore: before,
      tableAfter: { A: await tableStats(a.game), B: await tableStats(b.game) },
      handVisible: { A: await handOf(a.game).isVisible(), B: await handOf(b.game).isVisible() },
    };
    await shot(a.game, 'A-after-reconnect');
    await shot(b.game, 'B-after-reconnect');
    // 重連後還能繼續操作：輪到的人抽牌
    for (const p of players) {
      const draw = handOf(p.game).getByRole('button', { name: '抽牌', exact: true });
      if (await draw.isVisible()) {
        await draw.click();
        await sleep(1500);
        metrics.reconnect.drewAfterReconnect = p.key;
        await shot(p.game, `${p.key}-draw-after-reconnect`);
        break;
      }
    }
  }

  for (const p of [b, a]) {
    const leave = p.game.getByRole('button', { name: /離開/ }).first();
    if (await leave.count()) {
      p.game.once('dialog', (d) => d.accept());
      await leave.click().catch(() => {});
      await sleep(1500);
    }
  }
} catch (error) {
  metrics.error = error.message.split('\n')[0];
  for (const p of players) await p.game?.screenshot({ path: join(OUT, `failure-${p.key}.png`) }).catch(() => {});
  process.exitCode = 1;
} finally {
  for (const p of players) await p.context?.close();
  await browser.close();
  writeFileSync(join(OUT, 'metrics.json'), `${JSON.stringify(metrics, null, 2)}\n`);
  console.log(JSON.stringify(metrics, null, 2));
}
