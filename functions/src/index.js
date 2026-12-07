/**
 * 房間與牌局的唯一寫入入口。客戶端不能直接寫 games/、lobby/、users/。
 * 規則邏輯與前端共用 src/services/online*.js，由 esbuild 打包進 lib/index.js。
 */

import { createHash } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getDatabase } from 'firebase-admin/database';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { createLobbyVerifier } from './lobbyAuth.js';
import { LobbyLoginError, lobbyLogin as exchangeTicket, playerNameFor } from './lobbyLogin.js';
import {
  createRoomData, drawData, joinRoomData, leaveRoomData, playData, startGameData, toggleReadyData,
} from '../../src/services/onlineRoom.js';
import { lobbySummary, mergeTable, splitRoom } from '../../src/services/onlineTable.js';

initializeApp();
const db = () => getDatabase();

const ROOM_ID = /^room_[A-Za-z0-9_-]{1,64}$/;
const LOBBY_GAME_ID = 'love-letter';
let lobbyVerifier = null;

function requireUid(request) {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', '請先登入');
  return uid;
}

function requireRoomId(value) {
  if (typeof value !== 'string' || !ROOM_ID.test(value)) throw new HttpsError('invalid-argument', '房間不存在');
  return value;
}

const optionalString = (value) => (typeof value === 'string' && value.length <= 128 ? value : null);
const optionalInt = (value) => (Number.isInteger(value) ? value : null);

/** 把 games/{roomId} 之外的投影（大廳摘要）同步到不舊於交易結果的版本 */
async function syncLobby(roomId, room) {
  const ref = db().ref(`lobby/${roomId}`);
  if (!room) {
    await ref.remove();
    return;
  }
  const summary = lobbySummary(room);
  await ref.transaction((current) => {
    if (current && (current.version ?? 0) > summary.version) return undefined;
    return summary;
  });
}

/**
 * 在 games/{roomId} 上跑一次交易：還原完整房間 → 套用規則 → 拆回三段
 * @param {string} roomId
 * @param {(room: Object|null) => Object|null} apply - 回傳新房間，null 表示刪除
 * @returns {Promise<Object|null>} 提交後的完整房間
 */
async function mutateRoom(roomId, apply) {
  let failure = null;
  const result = await db().ref(`games/${roomId}`).transaction((current) => {
    failure = null;
    try {
      const next = apply(current ? mergeTable(current) : null);
      if (next === undefined) return undefined;
      if (next === null) return null;
      return splitRoom({ ...next, version: (next.version ?? 0) + 1 });
    } catch (error) {
      failure = error;
      return undefined;
    }
  }, undefined, false);
  if (failure) throw new HttpsError('failed-precondition', failure.message);
  if (!result.committed) throw new HttpsError('aborted', '操作衝突，請再試一次');
  const value = result.snapshot.val();
  const room = value ? mergeTable(value) : null;
  await syncLobby(roomId, room);
  return room;
}

/** 交易函式第一次可能拿到本機快取的 null，伺服器有資料時會用實際值重跑；最後一次仍是 null 才算房間不存在 */
async function mutateExisting(roomId, fn) {
  let missing = true;
  const room = await mutateRoom(roomId, (current) => {
    missing = !current;
    return current ? fn(current) : null;
  });
  if (missing) throw new HttpsError('not-found', '房間不存在');
  return room;
}

const setUserRoom = (uid, roomId) => db().ref(`users/${uid}/room`).set(roomId);

/**
 * 票證一次性消耗：lobbyTickets/{sha256(jti)} = exp。第一次寫入回傳 true，已存在回傳 false。
 * 順手清掉過期紀錄（exp 已過的票證本來就會被驗證拒絕）。
 */
async function consumeTicket({ jti, exp }) {
  const key = createHash('sha256').update(`jti:${jti}`).digest('hex');
  const tickets = db().ref('lobbyTickets');
  const result = await tickets.child(key).transaction((current) => (current === null ? exp : undefined), undefined, false);
  const expired = await tickets.orderByValue().endAt(Math.floor(Date.now() / 1000) - 60).limitToFirst(50).get();
  if (expired.exists()) {
    const removals = {};
    expired.forEach((child) => { removals[child.key] = null; });
    await tickets.update(removals);
  }
  return result.committed;
}

export const lobbyLogin = onCall(async (request) => {
  lobbyVerifier ??= createLobbyVerifier(LOBBY_GAME_ID);
  try {
    return await exchangeTicket(request.data, { verifier: lobbyVerifier, auth: getAuth(), consumeTicket });
  } catch (error) {
    if (error instanceof LobbyLoginError) throw new HttpsError('unauthenticated', error.message);
    throw error;
  }
});

export const createRoom = onCall(async (request) => {
  const uid = requireUid(request);
  const { roomName, maxPlayers } = request.data || {};
  const playerName = playerNameFor(request, request.data?.playerName);
  const roomId = `room_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
  let room;
  try {
    room = createRoomData({ uid, roomName, maxPlayers, playerName, now: Date.now() });
  } catch (error) {
    throw new HttpsError('invalid-argument', error.message);
  }
  await mutateRoom(roomId, (current) => {
    if (current) throw new Error('房間已存在');
    return room;
  });
  await setUserRoom(uid, roomId);
  return { roomId };
});

export const joinRoom = onCall(async (request) => {
  const uid = requireUid(request);
  const roomId = requireRoomId(request.data?.roomId);
  await mutateExisting(roomId, (room) => joinRoomData(room, uid, playerNameFor(request, request.data?.playerName), Date.now()));
  await setUserRoom(uid, roomId);
  return { roomId };
});

export const leaveRoom = onCall(async (request) => {
  const uid = requireUid(request);
  const roomId = requireRoomId(request.data?.roomId);
  await mutateRoom(roomId, (room) => (room ? leaveRoomData(room, uid) : null));
  await db().ref(`presence/${roomId}/${uid}`).remove();
  const userRoom = db().ref(`users/${uid}/room`);
  if ((await userRoom.get()).val() === roomId) await userRoom.remove();
  return { ok: true };
});

export const toggleReady = onCall(async (request) => {
  const uid = requireUid(request);
  const roomId = requireRoomId(request.data?.roomId);
  await mutateExisting(roomId, (room) => toggleReadyData(room, uid));
  return { ok: true };
});

export const startGame = onCall(async (request) => {
  const uid = requireUid(request);
  const roomId = requireRoomId(request.data?.roomId);
  await mutateExisting(roomId, (room) => startGameData(room, uid, Date.now()));
  return { ok: true };
});

export const drawCard = onCall(async (request) => {
  const uid = requireUid(request);
  const roomId = requireRoomId(request.data?.roomId);
  await mutateExisting(roomId, (room) => drawData(room, uid, Date.now()));
  return { ok: true };
});

export const playCard = onCall(async (request) => {
  const uid = requireUid(request);
  const roomId = requireRoomId(request.data?.roomId);
  const move = {
    cardIndex: optionalInt(request.data?.cardIndex),
    targetId: optionalString(request.data?.targetId),
    guess: optionalInt(request.data?.guess),
  };
  await mutateExisting(roomId, (room) => playData(room, uid, Date.now(), move));
  return { ok: true };
});
