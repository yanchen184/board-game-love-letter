/**
 * Game Room Service - 遊戲房間操作
 * 每個操作都送到對局伺服器，由伺服器驗證身分與規則後寫入；規則在 onlineRoom.js。
 */

import gameClient from './gameClient';

class GameRoomService {
  constructor() {
    this.currentRoomId = null;
  }

  requireRoom() {
    if (!this.currentRoomId) throw new Error('未在房間中');
    return this.currentRoomId;
  }

  call(type, data = {}) {
    return gameClient.request(type, { roomId: this.currentRoomId, ...data });
  }

  /**
   * 創建遊戲房間，建立者成為房主；玩家名稱由伺服器取自大廳帳號
   * @param {string} roomName - 房間名稱
   * @param {number} maxPlayers - 2 到 4
   * @returns {Promise<string>} 房間 ID
   */
  async createRoom(roomName, maxPlayers = 4) {
    const { roomId } = await gameClient.request('CREATE_ROOM', { roomName, maxPlayers });
    this.currentRoomId = roomId;
    return roomId;
  }

  /**
   * 加入等待中的房間；已在房內時直接回到房間
   * @param {string} roomId - 房間 ID
   */
  async joinRoom(roomId) {
    await gameClient.request('JOIN_ROOM', { roomId });
    this.currentRoomId = roomId;
  }

  /** 離開房間；最後一人離開時伺服器刪除房間 */
  async leaveRoom() {
    if (!this.currentRoomId || !gameClient.user) return;
    await this.call('LEAVE_ROOM');
    this.currentRoomId = null;
  }

  async toggleReady() {
    this.requireRoom();
    await this.call('TOGGLE_READY');
  }

  async startGame() {
    this.requireRoom();
    await this.call('START_GAME');
  }

  /** 房主在整場結束後把同一房間重置回等待，留下仍在房內的玩家 */
  async rematch() {
    this.requireRoom();
    await this.call('REMATCH');
  }

  async drawCard() {
    this.requireRoom();
    await this.call('DRAW_CARD');
  }

  /**
   * 出牌
   * @param {number} cardIndex - 手牌位置
   * @param {string|null} targetId - 目標玩家
   * @param {number|null} guess - 衛兵猜的牌值
   */
  async playCard(cardIndex, targetId = null, guess = null) {
    this.requireRoom();
    await this.call('PLAY_CARD', { cardIndex, targetId, guess });
  }
}

const gameRoomService = new GameRoomService();

export default gameRoomService;
