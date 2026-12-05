/**
 * Game Room Service - 遊戲房間操作
 * 每個操作都呼叫 Cloud Function，由伺服器在交易裡驗證並寫入；規則在 onlineRoom.js。
 */

import firebaseService from './FirebaseService';
import authService from './AuthService';

function requireUser() {
  const user = authService.getCurrentUser();
  if (!user) throw new Error('請先登入');
  return user;
}

class GameRoomService {
  constructor() {
    this.currentRoomId = null;
  }

  requireRoom() {
    if (!this.currentRoomId) throw new Error('未在房間中');
    return this.currentRoomId;
  }

  async call(name, data = {}) {
    requireUser();
    return firebaseService.call(name, { roomId: this.currentRoomId, ...data });
  }

  /**
   * 創建遊戲房間，建立者成為房主
   * @param {string} roomName - 房間名稱
   * @param {number} maxPlayers - 2 到 4
   * @param {string} [playerName] - 顯示名稱
   * @returns {Promise<string>} 房間 ID
   */
  async createRoom(roomName, maxPlayers = 4, playerName = '') {
    const { roomId } = await this.call('createRoom', { roomName, maxPlayers, playerName });
    this.currentRoomId = roomId;
    return roomId;
  }

  /**
   * 加入等待中的房間；已在房內時直接回到房間
   * @param {string} roomId - 房間 ID
   * @param {string} [playerName] - 顯示名稱
   */
  async joinRoom(roomId, playerName = '') {
    await this.call('joinRoom', { roomId, playerName });
    this.currentRoomId = roomId;
  }

  /** 離開房間；最後一人離開時伺服器刪除房間 */
  async leaveRoom() {
    if (!this.currentRoomId || !authService.getCurrentUser()) return;
    await this.call('leaveRoom');
    this.currentRoomId = null;
  }

  async toggleReady() {
    this.requireRoom();
    await this.call('toggleReady');
  }

  async startGame() {
    this.requireRoom();
    await this.call('startGame');
  }

  async drawCard() {
    this.requireRoom();
    await this.call('drawCard');
  }

  /**
   * 出牌
   * @param {number} cardIndex - 手牌位置
   * @param {string|null} targetId - 目標玩家
   * @param {number|null} guess - 衛兵猜的牌值
   */
  async playCard(cardIndex, targetId = null, guess = null) {
    this.requireRoom();
    await this.call('playCard', { cardIndex, targetId, guess });
  }
}

const gameRoomService = new GameRoomService();

export default gameRoomService;
