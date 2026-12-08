/**
 * 正式環境錄影：兩個大廳帳號同時從 game.yanchen.app 登入、進入情書、開兩人房打完整場。
 * 玩家 A 用桌機 1280×720，玩家 B 用手機尺寸 390×844，兩個 context 各自錄影。
 * 帳號名稱在畫面上換成「玩家 A／玩家 B」，登入表單的 email 與密碼欄位模糊處理。
 *
 *   ACCOUNTS=<accounts.json> node tools/vdd/record.mjs <輸出資料夾>
 *
 * 輸出：<輸出資料夾>/video/*.webm、events.json（每個事件的牆鐘時間與各頁錄影起點）
 */
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { maskScript } from './mask.js';

const OUT = process.argv[2];
const LOBBY = 'https://game.yanchen.app';
const GAME = 'https://love.yanchen.app';
const PACE = { move: 650, beforeClick: 250, afterClick: 700 };

if (!OUT || !process.env.ACCOUNTS) {
  console.error('用法：ACCOUNTS=<accounts.json> node tools/vdd/record.mjs <輸出資料夾>');
  process.exit(2);
}
const accounts = JSON.parse(readFileSync(process.env.ACCOUNTS, 'utf8'));
const players = [
  { key: 'A', alias: '玩家 A', account: accounts.a, viewport: { width: 1280, height: 720 }, options: {} },
  { key: 'B', alias: '玩家 B', account: accounts.b, viewport: { width: 390, height: 844 }, options: { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
];
const aliasMap = players.map((p) => [p.account.name, p.alias]);
mkdirSync(join(OUT, 'video'), { recursive: true });

const events = [];
const pages = [];
const clickLog = [];
const pageIds = new Map();
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const log = (player, kind, label, extra = {}) => {
  const entry = { t: Date.now(), player, kind, label, ...extra };
  events.push(entry);
  console.log(`${new Date(entry.t).toISOString().slice(11, 23)} ${player} ${kind} ${label}`);
};

/** 錄影中的頁面：記下建立時間當錄影起點 */
function track(player, page, role) {
  const entry = { player, role, start: Date.now(), page };
  pages.push(entry);
  pageIds.set(page, `${player}-${role}`);
  page.on('pageerror', (e) => log(player, 'pageerror', e.message));
  return page;
}

/** 假游標移過去再點，讓影片看得到點了哪裡 */
async function click(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (box) {
    const x = Math.round(box.x + box.width / 2);
    const y = Math.round(box.y + box.height / 2);
    await page.evaluate(([px, py, d]) => window.__vddCursor?.move(px, py, d), [x, y, PACE.move]);
    await sleep(PACE.move + PACE.beforeClick);
    const count = await page.evaluate(([px, py]) => window.__vddCursor?.click(px, py) ?? null, [x, y]);
    if (count !== null) clickLog.push({ t: Date.now(), page: pageIds.get(page), count });
  }
  await locator.click();
  await sleep(PACE.afterClick);
}

async function setup(browser, p) {
  const context = await browser.newContext({
    viewport: p.viewport,
    ...p.options,
    locale: 'zh-TW',
    recordVideo: { dir: join(OUT, 'video'), size: p.viewport },
  });
  await context.addInitScript(maskScript, { aliases: aliasMap });
  context.on('page', (page) => { if (p.page && page !== p.page) p.game = track(p.key, page, 'game'); });
  p.context = context;
  p.page = track(p.key, await context.newPage(), 'lobby');
}

async function loginAndEnter(p) {
  const page = p.page;
  await page.goto(`${LOBBY}/`);
  await page.getByRole('link', { name: '開始遊戲' }).first().waitFor();
  log(p.key, 'step', 'lobby-home');
  await sleep(1200);
  // 手機版的「登入」可能收在選單裡；兩種尺寸都直接找可見的登入連結
  const loginLink = page.locator('a[href^="/login"]:visible').first();
  await click(page, loginLink);
  await page.locator('#form-login').waitFor();
  log(p.key, 'step', 'login-form');
  const form = page.locator('#form-login');
  await click(page, form.locator('input[name=email]'));
  await form.locator('input[name=email]').pressSequentially(p.account.email, { delay: 25 });
  await click(page, form.locator('input[name=password]'));
  await form.locator('input[name=password]').pressSequentially(p.account.password, { delay: 25 });
  await click(page, form.locator('button[type=submit]'));
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  log(p.key, 'step', 'logged-in');
  const entry = page.locator(`a[href="${GAME}/"]:visible`).first();
  await entry.scrollIntoViewIfNeeded();
  await sleep(900);
  const popup = p.context.waitForEvent('page');
  await click(page, entry);
  const game = await popup;
  p.game = p.game ?? track(p.key, game, 'game');
  const lobby = game.getByTestId('header-player-name');
  const leave = game.getByRole('button', { name: '離開房間' });
  await lobby.or(leave).first().waitFor({ timeout: 30000 });
  // 前一次中斷的錄影會讓帳號留在房間裡，進遊戲時直接回到該房；先離開再開始
  if (await leave.isVisible()) {
    game.once('dialog', (dialog) => dialog.accept());
    await click(game, leave);
    await lobby.waitFor({ timeout: 30000 });
  }
  log(p.key, 'step', 'game-lobby');
  await sleep(1200);
}

const hand = (page) => page.getByRole('region', { name: '我的手牌' });
const finished = (page) => page.getByRole('dialog', { name: '遊戲結束' }).isVisible();

/** 遵守伯爵夫人規則、不主動打出公主；其餘隨機，讓整場出現各種牌 */
function chooseCard(values) {
  const countess = values.indexOf(7);
  if (countess >= 0 && (values.includes(5) || values.includes(6))) return countess;
  const options = values.map((v, i) => [v, i]).filter(([v]) => v !== 8);
  return options[Math.floor(Math.random() * options.length)]?.[1] ?? 0;
}

async function act(p) {
  const page = p.game;
  const draw = hand(page).getByRole('button', { name: '抽牌', exact: true });
  if (await draw.isVisible()) {
    await click(page, draw);
    log(p.key, 'draw', '抽牌');
    return true;
  }
  const cards = hand(page).locator('[role="button"][aria-label]');
  if ((await cards.count()) < 2) return false;
  const labels = await cards.evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
  const index = chooseCard(labels.map((l) => Number(l.split(' ')[0])));
  await click(page, cards.nth(index));
  const submit = page.getByRole('button', { name: /^打出/ });
  await submit.waitFor();
  const targets = page.getByRole('group', { name: '選擇目標' }).getByRole('button');
  if (await targets.count()) await click(page, targets.first());
  const guesses = page.getByRole('group', { name: '猜測手牌' }).getByRole('button');
  const guessCount = await guesses.count();
  let guess = null;
  if (guessCount) {
    const pick = guesses.nth(Math.floor(Math.random() * guessCount));
    guess = await pick.innerText();
    await click(page, pick);
  }
  await click(page, submit);
  await submit.waitFor({ state: 'hidden', timeout: 15000 });
  log(p.key, 'play', labels[index], { guess });
  return true;
}

async function readState(page) {
  const logRegion = page.getByRole('region', { name: '遊戲紀錄' });
  const logText = (await logRegion.count()) ? await logRegion.innerText({ timeout: 2000 }).catch(() => '') : '';
  const status = page.getByRole('status', { name: '上一輪結算' });
  const summary = (await status.count()) ? await status.innerText({ timeout: 2000 }).catch(() => '') : '';
  return { log: logText.split('\n')[0] ?? '', summary: summary.split('\n').slice(0, 2).join('｜') };
}

async function playToEnd(list) {
  let lastSummary = '';
  let idleSince = Date.now();
  while (!(await Promise.all(list.map((p) => finished(p.game)))).every(Boolean)) {
    let acted = false;
    for (const p of list) {
      if (await act(p)) {
        acted = true;
        const state = await readState(p.game);
        log(p.key, 'log', state.log);
        if (state.summary && state.summary !== lastSummary) {
          lastSummary = state.summary;
          log(p.key, 'round', state.summary);
        }
        break;
      }
    }
    if (acted) idleSince = Date.now();
    else if (Date.now() - idleSince > 30000) throw new Error('30 秒沒有任何玩家可以操作');
    else await sleep(250);
  }
}

const browser = await chromium.launch({ channel: 'chrome' });
const [a, b] = players;
const started = Date.now();
try {
  await Promise.all(players.map((p) => setup(browser, p)));
  await Promise.all(players.map((p) => loginAndEnter(p)));

  await click(a.game, a.game.getByRole('button', { name: /創建/ }).first());
  await a.game.getByPlaceholder('輸入房間名稱').pressSequentially('情書對決', { delay: 60 });
  await click(a.game, a.game.getByRole('button', { name: '2 人', exact: true }));
  await click(a.game, a.game.locator('form button[type=submit]'));
  await a.game.getByRole('heading', { name: '情書對決' }).waitFor();
  log('A', 'step', 'room-created');

  await b.game.getByRole('button', { name: '加入遊戲' }).first().waitFor({ timeout: 20000 });
  await sleep(800);
  await click(b.game, b.game.getByRole('button', { name: '加入遊戲' }).first());
  log('B', 'step', 'joined');
  await click(b.game, b.game.getByRole('button', { name: '準備', exact: true }));
  await b.game.getByRole('button', { name: '取消準備' }).waitFor();
  log('B', 'step', 'ready');
  await sleep(1000);
  await click(a.game, a.game.getByRole('button', { name: '開始遊戲' }));
  await hand(a.game).waitFor();
  await hand(b.game).waitFor();
  log('A', 'step', 'game-started');
  await sleep(1500);

  await playToEnd(players);
  const result = await a.game.getByRole('dialog', { name: '遊戲結束' }).innerText();
  const resultB = await b.game.getByRole('dialog', { name: '遊戲結束' }).innerText();
  log('A', 'step', 'game-over', { result: result.split('\n').slice(0, 2).join('｜'), resultB: resultB.split('\n').slice(0, 2).join('｜') });
  await sleep(4000);

  // 收尾：兩人離開房間，正式站不留下房間
  for (const p of [b, a]) {
    await click(p.game, p.game.getByRole('dialog', { name: '遊戲結束' }).getByRole('button', { name: '返回大廳' }));
  }
  await sleep(2500);
  log('A', 'step', 'back-to-lobby');
} catch (error) {
  log('-', 'error', error.message.split('\n')[0]);
  for (const p of players) await p.game?.screenshot({ path: join(OUT, `failure-${p.key}.png`) }).catch(() => {});
  process.exitCode = 1;
} finally {
  for (const p of players) await p.context?.close();
  await browser.close();
  const files = [];
  for (const entry of pages) {
    const src = await entry.page.video()?.path();
    if (!src) continue;
    const name = `${entry.player}-${entry.role}.webm`;
    renameSync(src, join(OUT, 'video', name));
    files.push({ player: entry.player, role: entry.role, start: entry.start, file: `video/${name}` });
  }
  writeFileSync(join(OUT, 'events.json'), `${JSON.stringify({ started, videos: files, events, clicks: clickLog }, null, 2)}\n`);
  console.log(`done ${(Date.now() - started) / 1000}s, events=${events.length}`);
}
