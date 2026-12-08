/**
 * 大廳帳號端對端實測：大廳（測試大廳或 game-lobby 本身的 Worker，見 lobbyTarget.js）＋情書 Worker（wrangler dev）＋真實畫面。
 * 截圖與 roundtrip.json 寫到 SCREENSHOT_DIR。
 */
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { expect, test } from '@playwright/test';
import { FAKE_LOBBY_DB, GAME_ORIGIN, LOBBY_MODE, LOBBY_ORIGIN, SCREENSHOT_DIR, findLobbySqliteFiles } from './lobbyTarget.js';
import { playToEnd } from './table.js';
import { dbShot, readGameStorage, section } from './evidence.js';

const LOBBY = LOBBY_ORIGIN;
const GAME = GAME_ORIGIN;
const WS_URL = `${GAME.replace(/^http/, 'ws')}/ws`;
const TICKET_URL = `${LOBBY}/api/ticket?aud=love-letter`;
const OUT = SCREENSHOT_DIR;
const RUN = Date.now().toString(36);
const PASSWORD = process.env.LOBBY_TEST_PASSWORD ?? `Test-${randomUUID()}`;
/** 只放行本機：情書 Worker（localhost:5298）與大廳（localhost:8797） */
const LOCAL = /^(https?|wss?):\/\/(127\.0\.0\.1|localhost)[:/]/;
// game-lobby Worker 會把 /login.html 307 轉到 /login；測試大廳直接回 /login.html
const LOBBY_LOGIN_PAGE = new RegExp(`^${LOBBY}/login(\\.html)?(\\?|$)`);
const LOBBY_LABEL = LOBBY_MODE === 'real' ? 'game-lobby Worker（wrangler dev）' : '測試大廳';

const account = (name, tag) => ({ name, email: `${tag}-${RUN}@example.test` });
const evidence = {
  run: RUN,
  lobby: { mode: LOBBY_MODE, origin: LOBBY, source: process.env.LOBBY_SOURCE ?? null },
  accounts: {},
  checks: {},
};

mkdirSync(OUT, { recursive: true });

async function shot(page, name) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${name}.png` });
}

/** iPhone 14 尺寸（390×844）的手機 context */
const MOBILE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };

/** 畫面上可點的元素中，寬或高小於 44px 的（Apple HIG 最小點擊區） */
async function smallTargets(page) {
  return page.locator('button, [role="button"], a[href]').evaluateAll((els) => els
    .map((el) => ({ el, box: el.getBoundingClientRect() }))
    .filter(({ el, box }) => box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== 'hidden')
    .filter(({ box }) => box.width < 44 || box.height < 44)
    .map(({ el, box }) => ({
      name: el.getAttribute('aria-label') || el.textContent.trim().slice(0, 20),
      width: Math.round(box.width),
      height: Math.round(box.height),
    })));
}

/** 點擊區 ≥44px、手機頁面不出現橫向捲動；結果記進 evidence.checks.layout */
async function checkLayout(page, label) {
  const small = await smallTargets(page);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  const viewport = page.viewportSize().width;
  evidence.checks.layout = { ...evidence.checks.layout, [label]: { small, scrollWidth, viewport } };
  expect(small, `${label} 的點擊區`).toEqual([]);
  expect(scrollWidth, `${label} 不可橫向捲動`).toBeLessThanOrEqual(viewport);
}

/** 牌桌主要元素的版面寬高（offsetWidth/Height，不受翻牌動畫 transform 影響）與字級（px），對照 docs/screenshots/polish 的目標圖 */
async function tableMetrics(page) {
  return page.evaluate(() => {
    const pick = {
      header: 'main header, header',
      turnPill: 'header [role="status"]',
      statValue: 'header p.font-display',
      leave: 'header button',
      summaryWinner: 'section[aria-label="上一輪結算"] p:nth-of-type(2)',
      summaryRemoved: 'section[aria-label="上一輪結算"] p:last-of-type',
      handName: 'section[aria-label="我的手牌"] h3',
      handSubtitle: 'section[aria-label="我的手牌"] h3 + p',
      handCard: 'section[aria-label="我的手牌"] .flex.justify-center > *',
      oppAvatar: '.rounded-full.w-12',
      oppName: 'p.font-body.font-bold',
      oppHandChip: '.w-9.h-11',
    };
    const out = {};
    const size = (el) => ({ w: el.offsetWidth, h: el.offsetHeight, font: parseFloat(getComputedStyle(el).fontSize) });
    Object.entries(pick).forEach(([key, sel]) => {
      const el = document.querySelector(sel);
      if (!el) return;
      out[key] = size(el);
    });
    const byText = (tag, test) => [...document.querySelectorAll(tag)].find((el) => test(el.textContent.trim()));
    const extra = {
      draw: byText('button', (t) => t === '抽牌'),
      removed: byText('p', (t) => t.startsWith('公開移除')),
    };
    Object.entries(extra).forEach(([key, el]) => {
      if (!el) return;
      out[key] = size(el);
    });
    return out;
  });
}

/** 每位玩家一個獨立 browser context，大廳 cookie 互不影響 */
async function newPlayer(browser, errors, options = {}) {
  const context = await browser.newContext(options);
  await context.route((url) => !LOCAL.test(url.href), (route) => route.abort());
  await context.routeWebSocket((url) => !LOCAL.test(url.href), (ws) => ws.close());
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  return page;
}

/** 大廳登入頁註冊；測試大廳和正式大廳一樣只導回同源或 *.yanchen.app，所以本機會停在大廳首頁 */
async function registerOnLobby(page, user, shotName) {
  await expect(page).toHaveURL(LOBBY_LOGIN_PAGE);
  await page.locator('#tab-register').click();
  const form = page.locator('#form-register');
  await form.locator('input[name=name]').fill(user.name);
  await form.locator('input[name=email]').fill(user.email);
  await form.locator('input[name=password]').fill(PASSWORD);
  if (shotName) await shot(page, shotName);
  await form.locator('button[type=submit]').click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
}

async function loginOnLobby(page, user) {
  await expect(page).toHaveURL(LOBBY_LOGIN_PAGE);
  const form = page.locator('#form-login');
  await form.locator('input[name=email]').fill(user.email);
  await form.locator('input[name=password]').fill(PASSWORD);
  await form.locator('button[type=submit]').click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
}

/** 已登入大廳時，遊戲頁會自動以大廳帳號進入；登出後則顯示「以大廳帳號進入」 */
async function expectInLobby(page, user) {
  await expect(page.getByTestId('header-player-name')).toHaveText(user.name, { timeout: 30000 });
  await expect(page.getByTestId('account-badge')).toHaveText('大廳帳號');
  await expect(page.locator('.lobby-header')).toBeInViewport({ ratio: 1, timeout: 15000 });
  await expect(page.locator('.lobby-header')).toHaveCSS('opacity', '1', { timeout: 15000 });
}

/** 從遊戲頁面用瀏覽器的大廳 cookie 讀大廳 API（跟遊戲 SDK 一樣走 CORS + credentials） */
const lobbyGet = (page, url) => page.evaluate(async (u) => {
  const response = await fetch(u, { credentials: 'include' });
  return { status: response.status, body: await response.json() };
}, url);

async function freshTicket(page) {
  const { status, body } = await lobbyGet(page, TICKET_URL);
  expect(status).toBe(200);
  return body.ticket;
}

/** Node 端直接連對局伺服器，用來驗證伺服器端的權限檢查（不經過畫面） */
async function rawSession(ticket) {
  const ws = new WebSocket(WS_URL);
  const pending = new Map();
  let seq = 0;
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.type === 'REPLY') pending.get(message.id)?.(message);
  });
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  const request = (type, data = {}) => new Promise((resolve) => {
    seq += 1;
    pending.set(seq, resolve);
    ws.send(JSON.stringify({ id: seq, type, ...data }));
  });
  const auth = await request('AUTH', { ticket });
  return { auth, request, close: () => ws.close() };
}

async function createRoom(page, name, maxPlayers) {
  await page.getByRole('button', { name: /創建房間/ }).first().click();
  await page.getByPlaceholder('輸入房間名稱').fill(name);
  await page.getByRole('button', { name: `${maxPlayers} 人`, exact: true }).click();
  await page.locator('form button[type=submit]').click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}

async function joinAndReady(page) {
  await page.getByRole('button', { name: '加入遊戲' }).first().click();
  await page.getByRole('button', { name: '準備', exact: true }).click();
  await expect(page.getByRole('button', { name: '取消準備' })).toBeVisible();
}

/** 用 page.route 把大廳回給遊戲的票證換掉，模擬錯誤或偽造的票證 */
async function serveTicket(page, ticket) {
  await page.unroute(TICKET_URL);
  await page.route(TICKET_URL, (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'Access-Control-Allow-Origin': GAME, 'Access-Control-Allow-Credentials': 'true' },
    body: JSON.stringify({ ticket, expiresIn: 300 }),
  }));
}

const decode = (part) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** 真實大廳：在 wrangler 的本機資料裡找有 users 表的 AccountStore sqlite；測試大廳：fakeLobby 的 sqlite */
function openLobbyDb() {
  if (LOBBY_MODE !== 'real') return { db: new DatabaseSync(FAKE_LOBBY_DB, { readOnly: true }), file: FAKE_LOBBY_DB };
  for (const file of findLobbySqliteFiles()) {
    const db = new DatabaseSync(file, { readOnly: true });
    if (db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'users'").get()) return { db, file };
    db.close();
  }
  throw new Error('wrangler 本機資料裡找不到 AccountStore 的 users 表');
}

test('大廳帳號登入、兩人整場（桌機 1440＋手機 390）、伺服器權限、錯票與登出', async ({ browser }) => {
  const errors = [];
  const ming = account('大廳阿明', 'ming');
  const hua = account('大廳小花', 'hua');
  const mallory = account('大廳試錯', 'mallory');
  evidence.accounts = { ming, hua, mallory };

  // 1. 阿明（桌機 1440）：登入頁只有大廳帳號 → 到大廳註冊 → 回遊戲自動以大廳帳號進入
  const a = await newPlayer(browser, errors);
  await a.goto('/');
  await expect(a.getByTestId('lobby-account-panel')).toHaveAttribute('data-status', 'signed-out');
  await expect(a.getByTestId('lobby-login-button')).toHaveText('登入遊戲王大廳');
  await expect(a.getByTestId('guest-login-button')).toHaveCount(0);
  await shot(a, '01-login-signed-out');
  await a.getByTestId('lobby-login-button').click();
  await registerOnLobby(a, ming, '02-lobby-register');
  await a.goto('/');
  await expectInLobby(a, ming);
  await shot(a, '04-lobby-signed-in');

  // 2. 小花用手機（390px）
  const b = await newPlayer(browser, errors, MOBILE);
  await b.goto(`${LOBBY}/login.html`);
  await registerOnLobby(b, hua, 'm02-lobby-register-mobile');
  await b.goto(`${GAME}/`);
  await expectInLobby(b, hua);
  await shot(b, 'm04-lobby-signed-in-mobile');
  expect(await b.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  // 3. 阿明建兩人房，小花加入並準備
  await createRoom(a, '大廳帳號房', 2);
  await joinAndReady(b);
  await shot(a, '05-waiting-room');
  await shot(b, 'm05-waiting-room-mobile');
  await checkLayout(a, 'waiting-desktop');
  await checkLayout(b, 'waiting-mobile');

  // 4. 開局；不是自己回合的玩家直接送 DRAW_CARD 被伺服器拒絕
  await a.getByRole('button', { name: '開始遊戲' }).click();
  await expect(a.getByRole('region', { name: '我的手牌' })).toBeVisible();
  await expect(b.getByRole('region', { name: '我的手牌' })).toBeVisible();
  await shot(a, '06-table-ming');
  await shot(b, 'm07-table-hua-mobile');
  await checkLayout(a, 'table-desktop');
  await checkLayout(b, 'table-mobile');

  const minghasDraw = await a.getByRole('button', { name: '抽牌', exact: true }).isVisible();
  const idlePage = minghasDraw ? b : a;
  const idle = await rawSession(await freshTicket(idlePage));
  expect(idle.auth.ok).toBe(true);
  const roomId = idle.auth.data.roomId;
  expect(roomId).toBeTruthy();
  const outOfTurn = await idle.request('DRAW_CARD', { roomId });
  expect(outOfTurn).toMatchObject({ ok: false, error: '不是你的回合' });
  const forgedName = await idle.request('CREATE_ROOM', { roomName: '冒名房', maxPlayers: 2, playerName: '冒名者' });
  expect(forgedName.ok).toBe(false);
  idle.close();
  evidence.roomId = roomId;
  evidence.checks.outOfTurnDraw = { uid: idle.auth.data.user.uid, reply: outOfTurn };
  evidence.checks.createWhileSeated = forgedName;

  // 5. 兩人只用畫面打完整場；第一輪結束時截輪結算與記牌表
  let summaryShot = false;
  evidence.checks.actions = await playToEnd([a, b], async () => {
    if (summaryShot) return;
    const summaries = [a, b].map((p) => p.getByRole('status', { name: '上一輪結算' }));
    if (!(await summaries[0].isVisible()) || !(await summaries[1].isVisible())) return;
    summaryShot = true;
    await expect(a.getByRole('region', { name: '記牌' })).toBeVisible();
    evidence.checks.roundSummaryText = await summaries[0].innerText();
    evidence.checks.metrics = { desktop: await tableMetrics(a), mobile: await tableMetrics(b) };
    await shot(a, '07b-round-summary');
    await shot(b, 'm07b-round-summary-mobile');
    await b.getByRole('region', { name: '記牌' }).scrollIntoViewIfNeeded();
    await shot(b, 'm07c-card-tracker-mobile');
    await checkLayout(a, 'round-summary-desktop');
    await checkLayout(b, 'round-summary-mobile');
  });
  expect(summaryShot, '整場中至少看到一次輪結算').toBe(true);
  for (const p of [a, b]) await expect(p.getByRole('dialog', { name: '遊戲結束' })).toBeVisible();
  await shot(a, '08-finished-ming');
  await shot(b, 'm08-finished-hua-mobile');
  await checkLayout(a, 'finished-desktop');
  await checkLayout(b, 'finished-mobile');
  evidence.checks.finishedText = await a.getByRole('dialog', { name: '遊戲結束' }).innerText();

  // 5b. 房主按「再來一局」，兩人同時回到等待室；非房主只看到等待提示
  await expect(a.getByRole('dialog', { name: '遊戲結束' }).getByRole('button', { name: '再來一局' })).toBeVisible();
  await expect(b.getByRole('dialog', { name: '遊戲結束' })).toContainText('等待房主決定是否再來一局');
  await a.getByRole('dialog', { name: '遊戲結束' }).getByRole('button', { name: '再來一局' }).click();
  await expect(a.getByRole('button', { name: '開始遊戲' })).toBeVisible();
  await expect(b.getByRole('button', { name: '準備' })).toBeVisible();
  await shot(a, '08b-rematch-waiting');
  await shot(b, 'm08b-rematch-waiting-mobile');
  evidence.checks.rematch = { hostBackToWaiting: true, guestBackToWaiting: true };

  // 6. 未登入的連線不能做任何事；票證錯誤時伺服器以 4401 關閉
  const anon = new WebSocket(WS_URL);
  const anonReply = await new Promise((resolve) => {
    anon.addEventListener('open', () => anon.send(JSON.stringify({ id: 1, type: 'DRAW_CARD', roomId })));
    anon.addEventListener('message', (event) => resolve(JSON.parse(event.data)), { once: true });
  });
  anon.close();
  expect(anonReply).toMatchObject({ ok: false, error: '請先登入' });
  evidence.checks.signedOutDraw = anonReply;

  // 7. 錯票：試錯登入大廳後，把大廳回給遊戲的票證換成別款遊戲的、偽造帳號的、亂碼、已用過的，各自被伺服器拒絕
  const m = await newPlayer(browser, errors);
  await m.goto(`${LOBBY}/login.html`);
  await registerOnLobby(m, mallory);
  const chess = await lobbyGet(m, `${LOBBY}/api/ticket?aud=chess`);
  const real = await freshTicket(m);
  const [header, payload, signature] = real.split('.');
  const claims = decode(payload);
  expect(decode(header).alg).toBe('ES256');
  expect(claims).toMatchObject({ iss: LOBBY, aud: 'love-letter' });
  expect(typeof claims.jti).toBe('string');
  evidence.checks.ticket = { alg: decode(header).alg, iss: claims.iss, aud: claims.aud, jti: Boolean(claims.jti), ttl: claims.exp - claims.iat };
  const firstUse = await rawSession(real);
  expect(firstUse.auth.ok).toBe(true);
  firstUse.close();
  const forged = `${header}.${encode({ ...claims, sub: `${claims.sub}x`, jti: `${claims.jti}x` })}.${signature}`;
  const wrong = [
    ['09-wrong-ticket-audience', chess.body.ticket, '票證不是給這款遊戲的'],
    ['10-wrong-ticket-forged', forged, '票證簽章無效'],
    ['11-wrong-ticket-garbage', 'not-a-ticket', '票證格式錯誤'],
    ['11a-wrong-ticket-replayed', real, '票證已使用過'],
  ];
  evidence.checks.wrongTickets = [];
  for (const [name, ticket, message] of wrong) {
    await serveTicket(m, ticket);
    await m.goto(`${GAME}/`);
    await expect(m.getByTestId('lobby-account-panel')).toHaveAttribute('data-status', 'signed-in');
    await m.getByTestId('lobby-enter-button').click();
    await expect(m.getByTestId('lobby-error')).toHaveText(message);
    await shot(m, name);
    evidence.checks.wrongTickets.push({ case: name, shown: await m.getByTestId('lobby-error').innerText() });
  }
  await m.unroute(TICKET_URL);
  await m.getByTestId('lobby-enter-button').click();
  await expectInLobby(m, mallory);
  await shot(m, '12-real-ticket-after-wrong');

  // 8. 登出會一併登出大廳；阿明再從大廳登入，回到同一個 uid
  a.once('dialog', (dialog) => dialog.accept());
  await a.getByRole('button', { name: '離開房間' }).click();
  await expectInLobby(a, ming);
  await shot(a, '13a-back-to-lobby');
  const beforeUid = evidence.checks.outOfTurnDraw.uid;
  await a.getByTestId('logout-button').click();
  await expect(a.getByTestId('lobby-account-panel')).toBeVisible();
  expect((await lobbyGet(a, `${LOBBY}/api/session`)).body.user).toBeNull();
  await a.reload();
  await expect(a.getByTestId('lobby-account-panel')).toHaveAttribute('data-status', 'signed-out');
  await shot(a, '13-logout-lobby-account');
  await a.getByTestId('lobby-login-button').click();
  await loginOnLobby(a, ming);
  await a.goto(`${GAME}/`);
  await expectInLobby(a, ming);
  const relogin = await rawSession(await freshTicket(a));
  evidence.checks.relogin = { uid: relogin.auth.data.user.uid, name: relogin.auth.data.user.name };
  relogin.close();
  expect(relogin.auth.data.user.name).toBe(ming.name);
  if (idlePage === a) expect(relogin.auth.data.user.uid).toBe(beforeUid);
  await shot(a, '15-relogin');

  // 9. 資料庫截圖：大廳 users／sessions、LoveHub Durable Object storage
  const emails = [ming, hua, mallory].map((u) => u.email);
  const lobbySql = `SELECT id, name, email, datetime(created_at / 1000, 'unixepoch') AS created_utc
FROM users WHERE email IN (${emails.map((e) => `'${e}'`).join(', ')}) ORDER BY created_at`;
  const sessionSql = `SELECT u.name, COUNT(s.token_hash) AS active_sessions
FROM users u LEFT JOIN sessions s ON s.user_id = u.id
WHERE u.email IN (${emails.map((e) => `'${e}'`).join(', ')}) GROUP BY u.id ORDER BY u.created_at`;
  const { db: lobbyDb, file: lobbyFile } = openLobbyDb();
  const lobbyRows = lobbyDb.prepare(lobbySql).all();
  const sessionRows = lobbyDb.prepare(sessionSql).all();
  lobbyDb.close();
  expect(lobbyRows.map((r) => r.name)).toEqual([ming.name, hua.name, mallory.name]);
  evidence.lobby.sqlite = lobbyFile;
  await dbShot(browser, `${OUT}/d01-db-lobby-users.png`, `${LOBBY_LABEL} SQLite：users 與 sessions`, `檔案：${lobbyFile}。三個大廳帳號；阿明登出後重新登入。密碼雜湊不列出。`, [
    section(lobbySql, lobbyRows),
    section(sessionSql, sessionRows),
  ]);

  const storage = readGameStorage();
  const room = storage.rows.find((r) => r.key === `room:${roomId}`);
  expect(room, `LoveHub storage 裡要有 room:${roomId}`).toBeTruthy();
  const tickets = storage.rows.filter((r) => r.key.startsWith('jti:'));
  expect(tickets.length).toBeGreaterThanOrEqual(6);
  const lobbyIds = new Set(lobbyRows.map((r) => `lobby-${r.id}`));
  const roomPlayers = Object.values(room.value.players).map((p) => ({ id: p.id, name: p.name, isHost: p.isHost }));
  expect(roomPlayers.every((p) => lobbyIds.has(p.id))).toBe(true);
  evidence.checks.storage = { file: storage.file, status: room.value.status, consumedTickets: tickets.length, players: roomPlayers };
  expect(room.value.status).toBe('waiting');
  expect(roomPlayers.map((p) => p.name)).toEqual([hua.name]);
  await dbShot(browser, `${OUT}/d02-db-lovehub-storage.png`, 'LoveHub Durable Object storage（wrangler dev 本機 SQLite）', `檔案：${storage.file}。再來一局後房間回到 waiting、阿明離開只剩小花；房間玩家 id = lobby-<大廳 users.id>、暱稱等於大廳暱稱；每張用過的票證留一筆 jti。`, [
    section(storage.sql, storage.rows.map((r) => ({ key: r.key, summary: r.summary }))),
    section(`room:${roomId} 的 players`, roomPlayers),
  ]);

  evidence.pageErrors = errors;
  writeFileSync(`${OUT}/roundtrip.json`, `${JSON.stringify(evidence, null, 2)}\n`);
  expect(errors).toEqual([]);
});
