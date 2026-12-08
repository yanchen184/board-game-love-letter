/**
 * 房間的建立、加入、離開、準備、開始與牌局操作（純函式，作用在完整房間上）
 * Cloud Functions 在交易裡呼叫這些函式；驗證失敗時拋出錯誤且不回傳新房間。
 */

import { createGameState } from './onlineRound';
import { applyDraw, applyLeave, applyPlay } from './onlinePlay';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
const NAME_LIMIT = 20;

export const hostOf = (room) => room.host ?? room.hostId;

function cleanName(value, fallback) {
  const name = String(value ?? '').trim().slice(0, NAME_LIMIT);
  return name || fallback;
}

function seat(uid, name, isHost, now) {
  return { id: uid, name: cleanName(name, '玩家'), isHost, isReady: isHost, joinedAt: now };
}

/**
 * @param {{uid: string, roomName: string, maxPlayers: number, playerName: string, now: number}} input
 * @returns {Object} 新房間
 */
export function createRoomData({ uid, roomName, maxPlayers, playerName, now }) {
  const name = String(roomName ?? '').trim().slice(0, NAME_LIMIT);
  if (!name) throw new Error('請輸入房間名稱');
  const limit = Number(maxPlayers);
  if (!Number.isInteger(limit) || limit < MIN_PLAYERS || limit > MAX_PLAYERS) {
    throw new Error('玩家人數需為 2 到 4 人');
  }
  const host = seat(uid, playerName, true, now);
  return {
    name,
    host: uid,
    hostId: uid,
    hostName: host.name,
    maxPlayers: limit,
    status: 'waiting',
    createdAt: now,
    players: { [uid]: host },
  };
}

/** 加入等待中的房間；已在房內時原樣回傳 */
export function joinRoomData(room, uid, playerName, now) {
  const players = room.players || {};
  if (players[uid]) return room;
  if (room.status !== 'waiting') throw new Error('遊戲進行中，無法加入');
  if (Object.keys(players).length >= room.maxPlayers) throw new Error('房間已滿');
  return { ...room, players: { ...players, [uid]: seat(uid, playerName, false, now) } };
}

/**
 * 離開房間：等待中時移交房主，牌局中時移出出牌順序；最後一人離開回傳 null
 * @returns {Object|null}
 */
export function leaveRoomData(room, uid, random = Math.random) {
  const players = { ...(room.players || {}) };
  if (!players[uid]) return room;
  delete players[uid];
  const remaining = Object.keys(players);
  if (remaining.length === 0) return null;

  const next = { ...room, players };
  if (hostOf(room) === uid) {
    const [heir] = remaining.sort((a, b) => (players[a].joinedAt ?? 0) - (players[b].joinedAt ?? 0));
    next.host = heir;
    next.hostId = heir;
    next.hostName = players[heir].name;
    next.players[heir] = { ...players[heir], isHost: true, isReady: true };
  }
  if (room.status === 'playing' && room.gameState) {
    const { state, gameOver } = applyLeave(room.gameState, uid, random);
    next.gameState = state;
    if (gameOver) next.status = 'finished';
  }
  return next;
}

function requireMember(room, uid) {
  const player = room.players?.[uid];
  if (!player) throw new Error('你不在這個房間');
  return player;
}

export function toggleReadyData(room, uid) {
  const player = requireMember(room, uid);
  if (room.status !== 'waiting') throw new Error('遊戲已經開始');
  return { ...room, players: { ...room.players, [uid]: { ...player, isReady: !player.isReady } } };
}

export function startGameData(room, uid, now, random = Math.random) {
  if (hostOf(room) !== uid) throw new Error('只有房主可以開始遊戲');
  if (room.status !== 'waiting') throw new Error('遊戲已經開始');
  const players = Object.values(room.players || {});
  if (players.length < MIN_PLAYERS) throw new Error('至少需要 2 名玩家');
  if (!players.every((p) => p.isReady)) throw new Error('所有玩家都必須準備');
  const ordered = [...players].sort((a, b) => (a.joinedAt ?? 0) - (b.joinedAt ?? 0));
  return {
    ...room,
    status: 'playing',
    startedAt: now,
    gameState: createGameState(ordered.map(({ id, name }) => ({ id, name })), random),
  };
}

/**
 * 再來一局：房主把已結束的房間帶回等待中，座位保留，其他人要重新準備
 * @param {Object} room - 已結束的房間
 * @param {string} uid - 房主
 * @param {string[]} absentIds - 已經坐到別間的玩家，不保留座位
 * @returns {Object} 新房間
 */
export function rematchData(room, uid, absentIds = []) {
  requireMember(room, uid);
  if (hostOf(room) !== uid) throw new Error('只有房主可以再來一局');
  if (room.status !== 'finished') throw new Error('遊戲還沒結束');
  const players = Object.fromEntries(Object.entries(room.players)
    .filter(([id]) => id === uid || !absentIds.includes(id))
    .map(([id, p]) => [id, { ...p, isReady: id === uid }]));
  const next = { ...room, status: 'waiting', players };
  ['gameState', 'startedAt', 'finishedAt'].forEach((key) => delete next[key]);
  return next;
}

function updateGame(room, uid, now, apply) {
  requireMember(room, uid);
  if (room.status !== 'playing' || !room.gameState) throw new Error('遊戲尚未開始');
  const { state, gameOver } = apply(room.gameState);
  return {
    ...room,
    gameState: { ...state, updatedAt: now },
    ...(gameOver ? { status: 'finished', finishedAt: now } : {}),
  };
}

export function drawData(room, uid, now) {
  return updateGame(room, uid, now, (gs) => ({ state: applyDraw(gs, uid), gameOver: false }));
}

export function playData(room, uid, now, { cardIndex, targetId = null, guess = null }, random = Math.random) {
  return updateGame(room, uid, now, (gs) => applyPlay(gs, uid, cardIndex, targetId, guess, random));
}
