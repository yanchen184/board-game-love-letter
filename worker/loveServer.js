/**
 * 情書對局伺服器核心，不依賴 Cloudflare API，Durable Object 與測試共用。
 * 身分只來自大廳票證：連線後第一則 AUTH 驗票，之後的請求一律用票證裡的帳號。
 * 規則與房間拆分沿用 src/services/onlineRoom.js、onlineTable.js。
 */

import { CLOCK_SKEW_SECONDS, TicketError } from './lobbyTicket.js';
import {
  createRoomData, drawData, joinRoomData, leaveRoomData, playData, rematchData, startGameData, toggleReadyData,
} from '../src/services/onlineRoom.js';
import { lobbySummary, splitRoom, viewRoom } from '../src/services/onlineTable.js';

export const LOBBY_UID_PREFIX = 'lobby-';
export const MAX_MESSAGE_BYTES = 4096;
const ROOM_ID = /^room_[A-Za-z0-9_-]{1,64}$/;
const JTI_CLEANUP_BATCH = 100;
export const AUTH_TIMEOUT_MS = 30_000;
export const FINISHED_ROOM_TTL_MS = 10 * 60_000;
export const IDLE_ROOM_TTL_MS = 30 * 60_000;
export const RATE_BURST = 20;
export const RATE_PER_SECOND = 10;

const roomKey = (roomId) => `room:${roomId}`;
const userKey = (uid) => `user:${uid}`;
const jtiKey = (jti) => `jti:${jti}`;

/** 給玩家看的錯誤；其他例外只回通用訊息 */
export class RequestError extends Error {}

/** 規則引擎用一般 Error 表示不合規則的操作；TypeError 等程式錯誤不轉給玩家 */
const toRequestError = (error) => (error?.constructor === Error ? new RequestError(error.message) : error);

function requireRoomId(value) {
  if (typeof value !== 'string' || !ROOM_ID.test(value)) throw new RequestError('房間不存在');
  return value;
}

const optionalString = (value) => (typeof value === 'string' && value.length <= 128 ? value : null);
const optionalInt = (value) => (Number.isInteger(value) ? value : null);

/**
 * @param {{
 *   storage: { get: Function, put: Function, delete: Function, list: Function },
 *   sockets: { all: () => Array<{ws: any, session: Object|null}>, send: (ws, msg: Object) => void,
 *              setSession: (ws, session: Object) => void, close: (ws, code: number, reason: string) => void },
 *   verify: (ticket: string) => Promise<{id: string, name: string, jti: string, exp: number}>,
 *   now?: () => number,
 *   random?: () => number,
 * }} deps
 */
export function createLoveServer({ storage, sockets, verify, now = () => Date.now(), random = Math.random }) {
  const closing = new Set();
  const buckets = new WeakMap();
  const authed = () => sockets.all().filter(({ ws, session }) => !closing.has(ws) && session?.uid);
  const onlineUids = () => new Set(authed().map(({ session }) => session.uid));

  /** 第一次看到這個 jti 回 true 並記下，順手清掉已過期的紀錄 */
  async function consumeTicket({ jti, exp }) {
    if ((await storage.get(jtiKey(jti))) !== undefined) return false;
    await storage.put(jtiKey(jti), exp);
    const nowSeconds = Math.floor(now() / 1000);
    const entries = await storage.list({ prefix: 'jti:', limit: JTI_CLEANUP_BATCH });
    const expired = [...entries].filter(([, expiresAt]) => expiresAt + CLOCK_SKEW_SECONDS < nowSeconds).map(([key]) => key);
    if (expired.length) await storage.delete(expired);
    return true;
  }

  async function lobbyRooms() {
    const rooms = await storage.list({ prefix: 'room:' });
    return [...rooms].map(([key, room]) => ({ id: key.slice('room:'.length), ...lobbySummary(room) }))
      .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  }

  /** 成員看到公開資料＋自己的手牌；不是成員回 null */
  function tableFor(room, uid, online) {
    if (!room?.players?.[uid]) return null;
    const table = splitRoom(room);
    const presence = Object.fromEntries([...online].map((id) => [id, true]));
    return viewRoom(table.public, table.hands[uid] ?? null, uid, presence);
  }

  async function pushLobby() {
    const message = { type: 'LOBBY', rooms: await lobbyRooms() };
    authed().forEach(({ ws }) => sockets.send(ws, message));
  }

  async function pushTable(roomId, room) {
    const current = room === undefined ? await storage.get(roomKey(roomId)) : room;
    const online = onlineUids();
    authed().filter(({ session }) => session.watching === roomId).forEach(({ ws, session }) => {
      sockets.send(ws, { type: 'TABLE', roomId, room: tableFor(current, session.uid, online) });
    });
  }

  // 房間操作要跨多次 storage 讀寫（查座位 → 改房間 → 記座位），一律排進同一列依序執行
  let pending = Promise.resolve();
  function inOrder(task) {
    const run = pending.then(task);
    pending = run.catch(() => {});
    return run;
  }

  /**
   * 讀房間 → 套規則 → 寫回並推播。只在 inOrder 裡呼叫。
   * @param {(room: Object|null) => Object|null} apply - 回傳 null 表示刪除
   */
  async function mutateRoom(roomId, apply) {
    const current = (await storage.get(roomKey(roomId))) ?? null;
    let next;
    try {
      next = apply(current);
    } catch (error) {
      throw toRequestError(error);
    }
    if (next === current) return current;
    if (next === null) {
      await storage.delete(roomKey(roomId));
    } else {
      next = { ...next, version: (next.version ?? 0) + 1, touchedAt: now() };
      await storage.put(roomKey(roomId), next);
    }
    await pushTable(roomId, next);
    await pushLobby();
    return next;
  }

  const mutateExisting = (roomId, fn) => mutateRoom(roomId, (room) => {
    if (!room) throw new Error('房間不存在');
    return fn(room);
  });

  async function authenticate(ws, session, { ticket }) {
    if (session?.uid) throw new RequestError('已經登入');
    let account;
    try {
      account = await verify(ticket);
    } catch (error) {
      if (error instanceof TicketError) throw new RequestError(error.message);
      throw error;
    }
    if (!(await consumeTicket(account))) throw new RequestError('票證已使用過');
    const uid = `${LOBBY_UID_PREFIX}${account.id}`;
    sockets.setSession(ws, { uid, name: account.name, watching: null });
    const roomId = (await storage.get(userKey(uid))) ?? null;
    if (roomId) await pushTable(roomId);
    sockets.send(ws, { type: 'LOBBY', rooms: await lobbyRooms() });
    return { user: { uid, name: account.name }, roomId };
  }

  async function setUserRoom(uid, roomId) {
    await storage.put(userKey(uid), roomId);
  }

  /** 玩家還坐在另一間未結束的房間時，不能建房或加入別間 */
  async function assertNotSeatedElsewhere(uid, roomId) {
    const seatedId = await storage.get(userKey(uid));
    if (!seatedId || seatedId === roomId) return;
    const seated = await storage.get(roomKey(seatedId));
    if (seated?.players?.[uid] && seated.status !== 'finished') throw new RequestError('你已在其他房間中，請先離開');
  }

  async function clearUserRoom(uid, roomId) {
    if ((await storage.get(userKey(uid))) === roomId) await storage.delete(userKey(uid));
  }

  const actions = {
    async CREATE_ROOM({ uid, name }, data) {
      await assertNotSeatedElsewhere(uid, null);
      const roomId = `room_${now()}_${random().toString(36).slice(2, 11)}`;
      const room = createRoomDataSafe({ uid, roomName: data.roomName, maxPlayers: data.maxPlayers, playerName: name, now: now() });
      await mutateRoom(roomId, (current) => {
        if (current) throw new Error('房間已存在');
        return room;
      });
      await setUserRoom(uid, roomId);
      return { roomId };
    },
    async JOIN_ROOM({ uid, name }, data) {
      const roomId = requireRoomId(data.roomId);
      await assertNotSeatedElsewhere(uid, roomId);
      await mutateExisting(roomId, (room) => joinRoomData(room, uid, name, now()));
      await setUserRoom(uid, roomId);
      return { roomId };
    },
    async LEAVE_ROOM({ uid }, data) {
      const roomId = requireRoomId(data.roomId);
      await mutateRoom(roomId, (room) => (room ? leaveRoomData(room, uid, random) : null));
      await clearUserRoom(uid, roomId);
      return { ok: true };
    },
    async TOGGLE_READY({ uid }, data) {
      await mutateExisting(requireRoomId(data.roomId), (room) => toggleReadyData(room, uid));
      return { ok: true };
    },
    async START_GAME({ uid }, data) {
      await mutateExisting(requireRoomId(data.roomId), (room) => startGameData(room, uid, now(), random));
      return { ok: true };
    },
    async REMATCH({ uid }, data) {
      const roomId = requireRoomId(data.roomId);
      await assertNotSeatedElsewhere(uid, roomId);
      const room = await storage.get(roomKey(roomId));
      const memberIds = Object.keys(room?.players ?? {});
      const seats = await Promise.all(memberIds.map((id) => storage.get(userKey(id))));
      const absentIds = memberIds.filter((id, i) => seats[i] !== roomId);
      await mutateExisting(roomId, (current) => rematchData(current, uid, absentIds));
      return { ok: true };
    },
    async DRAW_CARD({ uid }, data) {
      await mutateExisting(requireRoomId(data.roomId), (room) => drawData(room, uid, now()));
      return { ok: true };
    },
    async PLAY_CARD({ uid }, data) {
      const move = { cardIndex: optionalInt(data.cardIndex), targetId: optionalString(data.targetId), guess: optionalInt(data.guess) };
      await mutateExisting(requireRoomId(data.roomId), (room) => playData(room, uid, now(), move, random));
      return { ok: true };
    },
  };

  function createRoomDataSafe(input) {
    try {
      return createRoomData(input);
    } catch (error) {
      throw toRequestError(error);
    }
  }

  async function watch(ws, session, { roomId }) {
    const id = roomId === null ? null : requireRoomId(roomId);
    sockets.setSession(ws, { ...session, watching: id });
    if (id) {
      const room = await storage.get(roomKey(id));
      sockets.send(ws, { type: 'TABLE', roomId: id, room: tableFor(room, session.uid, onlineUids()) });
    }
    return { ok: true };
  }

  async function handle(ws, session, message) {
    const { type, ...data } = message;
    if (type === 'AUTH') return authenticate(ws, session, data);
    if (!session?.uid) throw new RequestError('請先登入');
    if (type === 'WATCH') return watch(ws, session, data);
    const action = Object.hasOwn(actions, type) ? actions[type] : null;
    if (!action) throw new RequestError('不支援的操作');
    return inOrder(() => action(session, data));
  }

  /** 每條連線的 token bucket；超過時回 false */
  function takeToken(ws) {
    const at = now();
    const bucket = buckets.get(ws) ?? { tokens: RATE_BURST, at };
    const tokens = Math.min(RATE_BURST, bucket.tokens + ((at - bucket.at) / 1000) * RATE_PER_SECOND);
    const allowed = tokens >= 1;
    buckets.set(ws, { tokens: allowed ? tokens - 1 : tokens, at });
    return allowed;
  }

  async function receive(ws, session, raw) {
    if (typeof raw !== 'string') {
      sockets.close(ws, 1003, 'text messages only');
      return;
    }
    if (new TextEncoder().encode(raw).byteLength > MAX_MESSAGE_BYTES) {
      sockets.close(ws, 1009, 'message too large');
      return;
    }
    let message;
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }
    if (message === null || typeof message !== 'object' || typeof message.type !== 'string') return;
    if (message.type === 'PING') {
      sockets.send(ws, { type: 'PONG' });
      return;
    }
    const { id } = message;
    if (!takeToken(ws)) {
      sockets.send(ws, { type: 'REPLY', id, ok: false, error: '操作太頻繁，請稍後再試' });
      return;
    }
    try {
      const data = await handle(ws, session, message);
      sockets.send(ws, { type: 'REPLY', id, ok: true, data });
    } catch (error) {
      if (!(error instanceof RequestError)) console.error('[love-letter] request failed', message.type, error);
      const text = error instanceof RequestError ? error.message : '伺服器錯誤，請稍後再試';
      sockets.send(ws, { type: 'REPLY', id, ok: false, error: text });
      if (message.type === 'AUTH' && !session?.uid) sockets.close(ws, 4401, 'unauthorized');
    }
  }

  /** 連線關閉：同帳號沒有其他連線時，通知同房玩家他已離線 */
  async function disconnect(ws, session) {
    closing.add(ws);
    try {
      if (!session?.uid || onlineUids().has(session.uid)) return;
      const roomId = await storage.get(userKey(session.uid));
      if (roomId) await pushTable(roomId);
    } finally {
      closing.delete(ws);
    }
  }

  /** 房間最後一次異動時間；舊資料沒有 touchedAt 時用建立時間 */
  const touchedAt = (room) => room.touchedAt ?? room.finishedAt ?? room.createdAt ?? 0;

  function isStale(room, online, at) {
    if (room.status === 'finished') return at - (room.finishedAt ?? touchedAt(room)) > FINISHED_ROOM_TTL_MS;
    const anyoneOnline = Object.keys(room.players ?? {}).some((uid) => online.has(uid));
    return !anyoneOnline && at - touchedAt(room) > IDLE_ROOM_TTL_MS;
  }

  /**
   * 定期清理（DO alarm 呼叫）：關掉逾時未登入的連線；刪除結束超過 10 分鐘、或沒人在線且 30 分鐘沒動的房間。
   * @returns {Promise<boolean>} 還有連線或房間時回 true，表示要再排下一次
   */
  const sweep = () => inOrder(async () => {
    const at = now();
    sockets.all()
      .filter(({ session }) => !session?.uid && at - (session?.connectedAt ?? 0) > AUTH_TIMEOUT_MS)
      .forEach(({ ws }) => sockets.close(ws, 4408, 'auth timeout'));
    const online = onlineUids();
    const rooms = [...(await storage.list({ prefix: 'room:' }))];
    const stale = rooms.filter(([, room]) => isStale(room, online, at));
    for (const [key, room] of stale) {
      const roomId = key.slice('room:'.length);
      await storage.delete(key);
      for (const uid of Object.keys(room.players ?? {})) await clearUserRoom(uid, roomId);
      await pushTable(roomId, null);
    }
    if (stale.length) await pushLobby();
    return sockets.all().length > 0 || rooms.length > stale.length;
  });

  return { receive, disconnect, sweep };
}
