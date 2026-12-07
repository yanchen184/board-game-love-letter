/**
 * 大廳帳號端對端實測：大廳（測試大廳或 game-lobby 本身的 Worker，見 lobbyTarget.js）＋ Firebase 模擬器＋真實畫面。
 * 截圖與 roundtrip.json 寫到 SCREENSHOT_DIR。
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { expect, test } from '@playwright/test';
import { NAMESPACE, readRoom } from '../current-state/owner.js';
import { playToEnd, readLobby, resetDatabase } from '../current-state/uiHelpers.js';
import { FAKE_LOBBY_DB, LOBBY_MODE, LOBBY_ORIGIN, SCREENSHOT_DIR, findLobbySqliteFiles } from './lobbyTarget.js';

const LOBBY = LOBBY_ORIGIN;
const GAME = 'http://localhost:5298';
const RTDB = 'http://127.0.0.1:9672';
const FUNCTIONS = 'http://127.0.0.1:9675/demo-love-letter/us-central1';
const AUTH = 'http://127.0.0.1:9671';
const TICKET_URL = `${LOBBY}/api/ticket?aud=love-letter`;
const OUT = SCREENSHOT_DIR;
const RUN = Date.now().toString(36);
const PASSWORD = 'love-letter-2026';
/** 只放行本機：遊戲（localhost:5298）、大廳（localhost:8797）與模擬器（127.0.0.1） */
const LOCAL = /^(https?|wss?):\/\/(127\.0\.0\.1|localhost)[:/]/;
// game-lobby Worker 會把 /login.html 307 轉到 /login；測試大廳直接回 /login.html
const LOBBY_LOGIN_PAGE = new RegExp(`^${LOBBY}/login(\\.html)?(\\?|$)`);
const LOBBY_LABEL = LOBBY_MODE === 'real' ? 'game-lobby Worker（wrangler dev）' : '測試大廳';

const account = (name, tag) => ({ name, email: `${tag}-${RUN}@example.test` });
const evidence = {
  run: RUN,
  lobby: { mode: LOBBY_MODE, origin: LOBBY, source: process.env.LOBBY_SOURCE ?? null },
  accounts: {},
  uids: {},
  checks: {},
};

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

mkdirSync(OUT, { recursive: true });

async function shot(page, name) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${name}.png` });
}

/** iPhone 14 尺寸（390×844）的手機 context */
const MOBILE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };

/** 每位玩家一個獨立 browser context，大廳 cookie 與 Firebase 登入互不影響 */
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

async function enterWithLobby(page, user) {
  const enter = page.getByTestId('lobby-enter-button');
  await expect(enter).toHaveText(`以大廳帳號「${user.name}」進入`);
  await enter.click();
  // 第一次呼叫 lobbyLogin 時 Functions 模擬器要冷啟動
  await expect(page.getByTestId('header-player-name')).toHaveText(user.name, { timeout: 60000 });
  await expect(page.getByTestId('account-badge')).toHaveText('大廳帳號');
  await waitLobbySettled(page);
}

/** 大廳進場動畫結束：頂部導航（含登出鈕）完整回到畫面內，且頁面上沒有寫死的玩家統計 */
async function waitLobbySettled(page) {
  await expect(page.locator('.lobby-header')).toBeInViewport({ ratio: 1, timeout: 15000 });
  await expect(page.locator('.lobby-header')).toHaveCSS('opacity', '1', { timeout: 15000 });
  await expect(page.getByText('玩家統計')).toHaveCount(0);
}

/** 從遊戲頁面用瀏覽器的大廳 cookie 讀大廳 API（跟遊戲 SDK 一樣走 CORS + credentials） */
const lobbyGet = (page, url) => page.evaluate(async (u) => {
  const response = await fetch(u, { credentials: 'include' });
  return { status: response.status, body: await response.json() };
}, url);

/** 拿這個 context 的大廳票證，走與遊戲相同的 lobbyLogin → signInWithCustomToken，取得同一個 uid 的 ID token */
async function lobbyIdToken(page) {
  const { status, body } = await lobbyGet(page, TICKET_URL);
  expect(status).toBe(200);
  const login = await callable('lobbyLogin', { ticket: body.ticket });
  expect(login.status).toBe(200);
  const sign = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=demo-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: login.body.result.token, returnSecureToken: true }),
  });
  const { idToken } = await sign.json();
  return { uid: login.body.result.uid, idToken };
}

async function callable(name, data, idToken) {
  const response = await fetch(`${FUNCTIONS}/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}) },
    body: JSON.stringify({ data }),
  });
  return { status: response.status, body: await response.json() };
}

/** 以玩家 ID token 走安全規則存取 RTDB */
async function rtdb(method, path, idToken, body) {
  const auth = idToken ? `&auth=${idToken}` : '';
  const response = await fetch(`${RTDB}/${path}.json?ns=${NAMESPACE}${auth}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, error: response.ok ? null : (JSON.parse(text).error ?? text.slice(0, 120)) };
}

const decode = (part) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

const esc = (v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : String(v ?? 'NULL'))
  .replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

function section(query, rows) {
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const body = rows.length
    ? `<table><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>${rows.map((r) => `<tr>${cols.map((c) => `<td>${esc(r[c])}</td>`).join('')}</tr>`).join('')}</table>`
    : '<p class="count">(0 列)</p>';
  return `<section><pre>${esc(query)}</pre>${body}<p class="count">${rows.length} 列</p></section>`;
}

/** 把查詢與查出的列排成頁面截圖 */
async function dbShot(browser, name, title, note, sections) {
  const html = `<!doctype html><meta charset="utf-8"><style>
body{font:14px/1.5 system-ui,"Microsoft JhengHei",sans-serif;background:#0f172a;color:#e2e8f0;margin:0;padding:28px}
h1{font-size:20px;margin:0 0 4px}p.note{color:#94a3b8;margin:0 0 20px}
section{background:#1e293b;border:1px solid #334155;border-radius:10px;padding:14px 16px;margin-bottom:16px}
pre{background:#020617;color:#7dd3fc;padding:10px 12px;border-radius:6px;margin:0 0 10px;white-space:pre-wrap;font:13px/1.45 Consolas,monospace}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #334155;padding:6px 8px;text-align:left;font:13px Consolas,"Microsoft JhengHei",monospace;word-break:break-all}
th{background:#334155}.count{color:#94a3b8;margin:8px 0 0;font-size:12px}</style>
<h1>${esc(title)}</h1><p class="note">${esc(note)}</p>${sections.join('')}`;
  const page = await browser.newPage({ viewport: { width: 1400, height: 400 } });
  await page.setContent(html);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  await page.close();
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

/** 在「遊戲結束」對話框按「返回大廳」，回到遊戲大廳 */
async function leaveFinishedGame(page) {
  await page.getByRole('dialog', { name: '遊戲結束' }).getByRole('button', { name: '返回大廳' }).click({ timeout: 15000 });
  await waitLobbySettled(page);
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

test.beforeEach(resetDatabase);

test('大廳帳號登入、三人整場、伺服器權限、錯票與登出', async ({ browser }) => {
  const errors = [];
  const ming = account('大廳阿明', 'ming');
  const hua = account('大廳小花', 'hua');
  const mallory = account('大廳試錯', 'mallory');
  evidence.accounts = { ming, hua, mallory };

  // 1. 阿明：登入頁看到大廳帳號區 → 到大廳註冊 → 回遊戲一鍵以大廳帳號進入
  const a = await newPlayer(browser, errors);
  await a.goto('/');
  await expect(a.getByTestId('lobby-account-panel')).toHaveAttribute('data-status', 'signed-out');
  await expect(a.getByTestId('lobby-login-button')).toHaveText('登入遊戲王大廳');
  await shot(a, '01-login-signed-out');
  await a.getByTestId('lobby-login-button').click();
  await registerOnLobby(a, ming, '02-lobby-register');
  await a.goto('/');
  await expect(a.getByTestId('lobby-account-panel')).toHaveAttribute('data-status', 'signed-in');
  await shot(a, '03-lobby-enter-button');
  await enterWithLobby(a, ming);
  await shot(a, '04-lobby-signed-in');

  // 2. 小花用手機（390px）以大廳帳號進入，第三位用訪客
  const b = await newPlayer(browser, errors, MOBILE);
  await b.goto(`${LOBBY}/login.html`);
  await registerOnLobby(b, hua, 'm02-lobby-register-mobile');
  await b.goto(`${GAME}/`);
  await expect(b.getByTestId('lobby-account-panel')).toHaveAttribute('data-status', 'signed-in');
  await shot(b, 'm03-lobby-enter-button-mobile');
  await enterWithLobby(b, hua);
  await shot(b, 'm04-lobby-signed-in-mobile');
  expect(await b.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const c = await newPlayer(browser, errors);
  await c.goto('/');
  await c.getByTestId('guest-login-button').click();
  await expect(c.getByTestId('account-badge')).toHaveText('訪客');

  // 3. 阿明建三人房，小花與訪客加入並準備
  await createRoom(a, '大廳帳號房', 3);
  await joinAndReady(b);
  await joinAndReady(c);
  await shot(a, '05-waiting-room');
  await shot(b, 'm05-waiting-room-mobile');
  const [roomId] = Object.keys(await readLobby());
  const waiting = await readRoom(roomId);
  const byName = Object.fromEntries(Object.values(waiting.players).map((p) => [p.name, p.id]));
  expect(waiting.hostId).toMatch(/^lobby-/);
  expect(waiting.players[waiting.hostId].name).toBe(ming.name);
  expect(byName[hua.name]).toMatch(/^lobby-/);
  evidence.uids = { ming: waiting.hostId, hua: byName[hua.name] };
  evidence.roomId = roomId;

  // 4. 開局；不是自己回合的大廳玩家直接呼叫 drawCard 被伺服器拒絕，房間不變
  await a.getByRole('button', { name: '開始遊戲' }).click();
  await expect.poll(async () => (await readRoom(roomId)).status).toBe('playing');
  await expect(a.getByRole('region', { name: '我的手牌' })).toBeVisible();
  await shot(a, '06-table-ming');
  await expect(b.getByRole('region', { name: '我的手牌' })).toBeVisible();
  await shot(b, 'm07-table-hua-mobile');
  evidence.checks.mobileTableScrollWidth = await b.evaluate(() => document.documentElement.scrollWidth);
  expect(evidence.checks.mobileTableScrollWidth).toBeLessThanOrEqual(390);

  const tokens = { ming: await lobbyIdToken(a), hua: await lobbyIdToken(b) };
  expect(tokens.ming.uid).toBe(evidence.uids.ming);
  expect(tokens.hua.uid).toBe(evidence.uids.hua);
  const started = await readRoom(roomId);
  const current = started.gameState.currentPlayerIds[started.gameState.currentPlayerIndex];
  const idle = current === tokens.ming.uid ? tokens.hua : tokens.ming;
  const outOfTurn = await callable('drawCard', { roomId }, idle.idToken);
  expect(outOfTurn.body.error.status).toBe('FAILED_PRECONDITION');
  expect(JSON.stringify(await readRoom(roomId))).toBe(JSON.stringify(started));
  evidence.checks.outOfTurnDraw = { uid: idle.uid, status: outOfTurn.status, error: outOfTurn.body.error };

  // 5. 三人用畫面打完整場
  const players = [a, b, c];
  const uids = Object.values(started.players).sort((x, y) => x.joinedAt - y.joinedAt).map((p) => p.id);
  const finished = await playToEnd(roomId, Object.fromEntries(uids.map((uid, i) => [uid, players[i]])));
  expect(finished.status).toBe('finished');
  expect(finished.gameState.players[finished.gameState.winner].score).toBe(5);
  for (const p of players) await expect(p.getByRole('dialog', { name: '遊戲結束' })).toBeVisible();
  await shot(a, '08-finished-ming');
  await shot(b, 'm08-finished-hua-mobile');
  evidence.checks.game = {
    winner: finished.players[finished.gameState.winner].name,
    scores: Object.fromEntries(Object.entries(finished.gameState.players).map(([uid, p]) => [finished.players[uid].name, p.score])),
  };

  // 6. 伺服器權限：小花的 ID token 只能讀自己的手牌與所在房間的公開資料，不能寫
  const base = `games/${roomId}`;
  const access = {
    readOwnHand: await rtdb('GET', `${base}/hands/${tokens.hua.uid}`, tokens.hua.idToken),
    readMemberPublic: await rtdb('GET', `${base}/public`, tokens.hua.idToken),
    readOtherHand: await rtdb('GET', `${base}/hands/${tokens.ming.uid}`, tokens.hua.idToken),
    readSecret: await rtdb('GET', `${base}/secret`, tokens.hua.idToken),
    readPublicSignedOut: await rtdb('GET', `${base}/public`, null),
    writeStatus: await rtdb('PUT', `${base}/public/status`, tokens.hua.idToken, 'playing'),
    writeOwnName: await rtdb('PUT', `${base}/public/players/${tokens.hua.uid}/name`, tokens.hua.idToken, '改名'),
    writeLobby: await rtdb('PUT', `lobby/${roomId}`, tokens.hua.idToken, null),
    readTickets: await rtdb('GET', 'lobbyTickets', tokens.hua.idToken),
    writeTicket: await rtdb('PUT', 'lobbyTickets/forged', tokens.hua.idToken, 0),
  };
  const drawSignedOut = await callable('drawCard', { roomId });
  expect(access.readOwnHand.status).toBe(200);
  expect(access.readMemberPublic.status).toBe(200);
  for (const key of ['readOtherHand', 'readSecret', 'readPublicSignedOut', 'writeStatus', 'writeOwnName', 'writeLobby', 'readTickets', 'writeTicket']) {
    expect(access[key].status, key).toBe(401);
  }
  expect(drawSignedOut.body.error.status).toBe('UNAUTHENTICATED');
  evidence.checks.access = { ...access, drawSignedOut: drawSignedOut.body.error };
  const after = await readRoom(roomId);
  expect(after.status).toBe('finished');
  expect(after.players[tokens.hua.uid].name).toBe(hua.name);

  // 7. 錯票：試錯登入大廳後，把大廳回給遊戲的票證換成別款遊戲的、偽造帳號的、亂碼、已用過的，各自被伺服器拒絕
  const m = await newPlayer(browser, errors);
  await m.goto(`${LOBBY}/login.html`);
  await registerOnLobby(m, mallory);
  await m.goto(`${GAME}/`);
  await expect(m.getByTestId('lobby-account-panel')).toHaveAttribute('data-status', 'signed-in');
  const chess = await lobbyGet(m, `${LOBBY}/api/ticket?aud=chess`);
  const real = await lobbyGet(m, TICKET_URL);
  const [header, payload, signature] = real.body.ticket.split('.');
  const claims = decode(payload);
  expect(decode(header).alg).toBe('ES256');
  expect(claims.iss).toBe(LOBBY);
  expect(claims.aud).toBe('love-letter');
  expect(typeof claims.jti).toBe('string');
  evidence.checks.ticket = { alg: decode(header).alg, kid: decode(header).kid ?? null, iss: claims.iss, aud: claims.aud, jti: Boolean(claims.jti), ttl: claims.exp - claims.iat };
  const firstUse = await callable('lobbyLogin', { ticket: real.body.ticket });
  expect(firstUse.status).toBe(200);
  const consumed = await (await fetch(`${RTDB}/lobbyTickets.json?ns=${NAMESPACE}`, { headers: { Authorization: 'Bearer owner' } })).json();
  evidence.checks.consumedTickets = Object.keys(consumed ?? {}).length;
  expect(evidence.checks.consumedTickets).toBeGreaterThanOrEqual(1);
  const forged = `${header}.${encode({ ...decode(payload), sub: tokens.ming.uid.replace(/^lobby-/, '') })}.${signature}`;
  const wrong = [
    ['09-wrong-ticket-audience', chess.body.ticket, '票證不是給這款遊戲的'],
    ['10-wrong-ticket-forged', forged, '票證簽章無效'],
    ['11-wrong-ticket-garbage', 'not-a-ticket', '票證格式錯誤'],
    ['11a-wrong-ticket-replayed', real.body.ticket, '票證已使用過'],
  ];
  evidence.checks.wrongTickets = [];
  for (const [name, ticket, message] of wrong) {
    await serveTicket(m, ticket);
    await m.getByTestId('lobby-enter-button').click();
    await expect(m.getByTestId('lobby-error')).toHaveText(message);
    await expect(m.getByTestId('lobby-account-panel')).toBeVisible();
    await shot(m, name);
    evidence.checks.wrongTickets.push({ case: name, shown: await m.getByTestId('lobby-error').innerText() });
  }
  await m.unroute(TICKET_URL);
  await m.getByTestId('lobby-enter-button').click();
  await expect(m.getByTestId('header-player-name')).toHaveText(mallory.name);
  await shot(m, '12-real-ticket-after-wrong');

  // 8. 登出：大廳帳號登出會一併登出大廳；訪客登出；阿明再從大廳登入回到同一個 uid
  await leaveFinishedGame(a);
  await shot(a, '13a-back-to-lobby-header-visible');
  await a.getByTestId('logout-button').click();
  await expect(a.getByTestId('lobby-account-panel')).toBeVisible();
  expect((await lobbyGet(a, `${LOBBY}/api/session`)).body.user).toBeNull();
  await a.reload();
  await expect(a.getByTestId('lobby-account-panel')).toHaveAttribute('data-status', 'signed-out');
  await shot(a, '13-logout-lobby-account');

  await leaveFinishedGame(c);
  await c.getByTestId('logout-button').click();
  await expect(c.getByTestId('guest-login-button')).toBeVisible();
  await shot(c, '14-logout-guest');

  await a.getByTestId('lobby-login-button').click();
  await loginOnLobby(a, ming);
  await a.goto(`${GAME}/`);
  await enterWithLobby(a, ming);
  const relogin = await lobbyIdToken(a);
  expect(relogin.uid).toBe(tokens.ming.uid);
  await shot(a, '15-relogin-same-uid');
  evidence.checks.relogin = { uid: relogin.uid, sameAsBefore: relogin.uid === tokens.ming.uid };

  // 9. 大廳帳號建房與加房時，伺服器用大廳暱稱，不採用客戶端送來的名字
  const malloryToken = await lobbyIdToken(m);
  const created = await callable('createRoom', { roomName: '冒名測試', maxPlayers: 2, playerName: '冒名者' }, malloryToken.idToken);
  const forcedRoom = created.body.result.roomId;
  const joined = await callable('joinRoom', { roomId: forcedRoom, playerName: '冒名者二號' }, tokens.hua.idToken);
  expect(joined.status).toBe(200);
  const forced = await readRoom(forcedRoom);
  expect(forced.players[malloryToken.uid].name).toBe(mallory.name);
  expect(forced.players[tokens.hua.uid].name).toBe(hua.name);
  evidence.uids.mallory = malloryToken.uid;
  evidence.checks.nameForcing = Object.values(forced.players).map((p) => ({ uid: p.id, sent: p.id === malloryToken.uid ? '冒名者' : '冒名者二號', stored: p.name }));

  // 10. 資料庫截圖：大廳 users、Auth 模擬器帳號、RTDB 房間
  const emails = [ming, hua, mallory].map((u) => u.email);
  const lobbySql = `SELECT id, name, email, datetime(created_at / 1000, 'unixepoch') AS created_utc
FROM users WHERE email IN (${emails.map((e) => `'${e}'`).join(', ')}) ORDER BY created_at`;
  const { db: lobbyDb, file: lobbyFile } = openLobbyDb();
  const lobbyRows = lobbyDb.prepare(lobbySql).all();
  const sessionSql = `SELECT u.name, COUNT(s.token_hash) AS active_sessions
FROM users u LEFT JOIN sessions s ON s.user_id = u.id
WHERE u.email IN (${emails.map((e) => `'${e}'`).join(', ')}) GROUP BY u.id ORDER BY u.created_at`;
  const sessionRows = lobbyDb.prepare(sessionSql).all();
  lobbyDb.close();
  expect(lobbyRows.map((r) => r.name)).toEqual([ming.name, hua.name, mallory.name]);
  evidence.lobby.sqlite = lobbyFile;
  await dbShot(browser, 'd01-db-lobby-users', `${LOBBY_LABEL} SQLite：users 與 sessions`, `檔案：${lobbyFile}。三個大廳帳號；阿明登出後重新登入，所以只剩新的 session。密碼雜湊不列出。`, [
    section(lobbySql, lobbyRows),
    section(sessionSql, sessionRows),
  ]);

  const authQuery = `POST ${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-love-letter/accounts:query
Authorization: Bearer owner   {"returnUserInfo": true}`;
  const authRes = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-love-letter/accounts:query`, {
    method: 'POST',
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ returnUserInfo: true }),
  });
  // lobby claim 由 custom token 帶進 ID token，不寫進使用者記錄，所以從本次取得的 ID token 解出來對照
  const claimsByUid = new Map([tokens.ming, tokens.hua, malloryToken].map((t) => {
    const { lobby, lobbyName } = decode(t.idToken.split('.')[1]);
    return [t.uid, { lobby, lobbyName }];
  }));
  const authRows = ((await authRes.json()).userInfo ?? [])
    .sort((x, y) => Number(x.createdAt) - Number(y.createdAt))
    .map((u) => ({
      localId: u.localId,
      displayName: u.displayName ?? null,
      idTokenClaims: claimsByUid.get(u.localId) ?? null,
      kind: u.localId.startsWith('lobby-') ? '大廳帳號（custom token）' : '訪客（anonymous）',
    }));
  const lobbyIds = new Map(lobbyRows.map((r) => [`lobby-${r.id}`, r.name]));
  for (const [uid, name] of lobbyIds) {
    const row = authRows.find((r) => r.localId === uid);
    expect(row?.displayName).toBe(name);
    expect(row?.idTokenClaims).toEqual({ lobby: true, lobbyName: name });
  }
  await dbShot(browser, 'd02-db-auth-accounts', 'Firebase Auth 模擬器帳號', 'uid = lobby-<大廳 users.id>，顯示名稱等於大廳暱稱；idTokenClaims 取自各帳號本次 ID token 的 lobby 宣告（不存於使用者記錄）；訪客是匿名帳號、沒有 lobby 宣告。', [section(authQuery, authRows)]);

  const roomQuery = (id) => `GET ${RTDB}/games/${id}/public.json?ns=${NAMESPACE}
Authorization: Bearer owner   (模擬器管理者讀取，不受安全規則限制)`;
  const roomRows = (room) => Object.values(room.players)
    .sort((x, y) => x.joinedAt - y.joinedAt)
    .map((p) => ({ uid: p.id, name: p.name, isHost: p.isHost, score: room.gameState?.players?.[p.id]?.score ?? null }));
  const accessRows = Object.entries(evidence.checks.access).map(([check, r]) => ({ check, status: r.status ?? r.status, error: r.error ?? r.message ?? null }));
  await dbShot(browser, 'd03-db-rtdb-rooms', 'Realtime Database 模擬器：房間與權限檢查', '整場結束、小花嘗試越權讀寫（401）之後讀取：房主、暱稱、狀態未被改動；冒名測試房的暱稱是大廳暱稱。', [
    section(`${roomQuery(roomId)}\n→ status = ${after.status}, winner = ${evidence.checks.game.winner}`, roomRows(after)),
    section('小花 ID token 的 RTDB REST 存取（?auth=<idToken>）與未登入 drawCard', accessRows),
    section(roomQuery(forcedRoom), roomRows(forced)),
  ]);

  evidence.pageErrors = errors;
  writeFileSync(`${OUT}/roundtrip.json`, `${JSON.stringify(evidence, null, 2)}\n`);
  expect(errors).toEqual([]);
});
