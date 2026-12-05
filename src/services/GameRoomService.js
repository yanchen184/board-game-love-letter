/**
 * Game Room Service - 遊戲房間管理服務
 * 房間與牌局的寫入都經由 Firebase 交易；規則在 onlineRound.js / onlinePlay.js。
 */

import firebaseService from './FirebaseService';
import authService from './AuthService';
import { createGameState } from './onlineRound';
import { applyDraw, applyLeave, applyPlay } from './onlinePlay';

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 4;

const hostOf = (room) => room.host ?? room.hostId;

function requireUser() {
  const user = authService.getCurrentUser();
  if (!user) throw new Error('請先登入');
  return user;
}

function seat(user, name, isHost) {
  return {
    id: user.uid,
    name: name || user.displayName || '玩家',
    isHost,
    isReady: isHost,
    isOnline: true,
    joinedAt: Date.now(),
  };
}

class GameRoomService {
  constructor() {
    this.currentRoomId = null;
    this.gameStateListener = null;
  }

  requireRoom() {
    if (!this.currentRoomId) throw new Error('未在房間中');
    return this.currentRoomId;
  }

  /**
   * 創建遊戲房間，建立者成為房主
   * @param {string} roomName - 房間名稱
   * @param {number} maxPlayers - 2 到 4
   * @param {string} [playerName] - 顯示名稱
   * @returns {Promise<string>} 房間 ID
   */
  async createRoom(roomName, maxPlayers = MAX_PLAYERS, playerName = '') {
    const user = requireUser();
    const name = String(roomName ?? '').trim();
    if (!name) throw new Error('請輸入房間名稱');
    const limit = Number(maxPlayers);
    if (!Number.isInteger(limit) || limit < MIN_PLAYERS || limit > MAX_PLAYERS) {
      throw new Error('玩家人數需為 2 到 4 人');
    }

    const roomId = `room_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
    const host = seat(user, playerName, true);
    await firebaseService.createRoom(roomId, {
      name,
      host: user.uid,
      hostId: user.uid,
      hostName: host.name,
      maxPlayers: limit,
      players: { [user.uid]: host },
    });
    await firebaseService.markOfflineOnDisconnect(roomId, user.uid);
    this.currentRoomId = roomId;
    return roomId;
  }

  /**
   * 加入等待中的房間；已在房內時直接回到房間
   * @param {string} roomId - 房間 ID
   * @param {string} [playerName] - 顯示名稱
   */
  async joinRoom(roomId, playerName = '') {
    const user = requireUser();
    await firebaseService.transactRoom(roomId, (room) => {
      const players = room.players || {};
      if (players[user.uid]) return room;
      if (room.status !== 'waiting') throw new Error('遊戲進行中，無法加入');
      if (Object.keys(players).length >= room.maxPlayers) throw new Error('房間已滿');
      return { ...room, players: { ...players, [user.uid]: seat(user, playerName, false) } };
    });
    await firebaseService.markOfflineOnDisconnect(roomId, user.uid);
    this.currentRoomId = roomId;
  }

  /**
   * 離開房間：等待中時移交房主，牌局中時移出出牌順序；最後一人離開就刪除房間
   */
  async leaveRoom() {
    if (!this.currentRoomId) return;
    const user = authService.getCurrentUser();
    if (!user) return;

    await firebaseService.transactRoom(this.currentRoomId, (room) => {
      const players = { ...(room.players || {}) };
      if (!players[user.uid]) return room;
      delete players[user.uid];
      const remaining = Object.keys(players);
      if (remaining.length === 0) return null;

      const next = { ...room, players };
      if (hostOf(room) === user.uid) {
        const [heir] = remaining.sort((a, b) => (players[a].joinedAt ?? 0) - (players[b].joinedAt ?? 0));
        next.host = heir;
        next.hostId = heir;
        next.hostName = players[heir].name;
        next.players[heir] = { ...players[heir], isHost: true, isReady: true };
      }
      if (room.status === 'playing' && room.gameState) {
        const { state, gameOver } = applyLeave(room.gameState, user.uid);
        next.gameState = state;
        if (gameOver) next.status = 'finished';
      }
      return next;
    });

    if (this.gameStateListener) {
      this.gameStateListener();
      this.gameStateListener = null;
    }
    this.currentRoomId = null;
  }

  /**
   * 準備/取消準備
   */
  async toggleReady() {
    const roomId = this.requireRoom();
    const user = requireUser();
    const room = await firebaseService.getRoom(roomId);
    const player = room?.players?.[user.uid];
    if (!player) throw new Error('你不在這個房間');
    await firebaseService.updatePlayer(roomId, user.uid, { isReady: !player.isReady });
  }

  /**
   * 開始遊戲（房主）
   * @returns {Promise<Object>} 新牌局
   */
  async startGame() {
    const roomId = this.requireRoom();
    const user = requireUser();
    const room = await firebaseService.transactRoom(roomId, (current) => {
      if (hostOf(current) !== user.uid) throw new Error('只有房主可以開始遊戲');
      if (current.status !== 'waiting') throw new Error('遊戲已經開始');
      const players = Object.values(current.players || {});
      if (players.length < MIN_PLAYERS) throw new Error('至少需要 2 名玩家');
      if (!players.every((p) => p.isReady)) throw new Error('所有玩家都必須準備');
      return {
        ...current,
        status: 'playing',
        startedAt: Date.now(),
        gameState: createGameState(players.map(({ id, name }) => ({ id, name }))),
      };
    });
    return room.gameState;
  }

  /**
   * 對牌局套用一次操作並寫回；整場結束時把房間標為 finished
   */
  async updateGame(apply) {
    const roomId = this.requireRoom();
    await firebaseService.transactRoom(roomId, (room) => {
      if (room.status !== 'playing' || !room.gameState) throw new Error('遊戲尚未開始');
      const { state, gameOver } = apply(room.gameState);
      return {
        ...room,
        gameState: { ...state, updatedAt: Date.now() },
        ...(gameOver ? { status: 'finished', finishedAt: Date.now() } : {}),
      };
    });
  }

  /**
   * 抽牌
   */
  async drawCard() {
    const user = requireUser();
    await this.updateGame((gameState) => ({ state: applyDraw(gameState, user.uid), gameOver: false }));
  }

  /**
   * 出牌
   * @param {number} cardIndex - 手牌位置
   * @param {string|null} targetPlayerId - 目標玩家
   * @param {number|null} guessedCard - 衛兵猜的牌值
   */
  async playCard(cardIndex, targetPlayerId = null, guessedCard = null) {
    const user = requireUser();
    await this.updateGame((gameState) => applyPlay(gameState, user.uid, cardIndex, targetPlayerId, guessedCard));
  }

  /**
   * 監聽遊戲狀態變化
   */
  onGameStateChange(callback) {
    if (!this.currentRoomId) return undefined;
    this.gameStateListener = firebaseService.onGameStateChange(this.currentRoomId, callback);
    return this.gameStateListener;
  }
}

const gameRoomService = new GameRoomService();

export default gameRoomService;
