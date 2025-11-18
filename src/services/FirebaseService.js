/**
 * Firebase Service
 * Handles all Firebase Realtime Database operations for the Love Letter game
 */

import { database } from '../config/firebase';
import {
  ref,
  set,
  get,
  update,
  remove,
  onValue,
  off,
  push,
  serverTimestamp,
  onDisconnect
} from 'firebase/database';

class FirebaseService {
  constructor() {
    this.listeners = new Map(); // 儲存所有監聽器
  }

  // ==================== 房間管理 ====================

  /**
   * 創建新遊戲房間
   * @param {string} roomId - 房間 ID
   * @param {Object} roomData - 房間資料
   */
  async createRoom(roomId, roomData) {
    const roomRef = ref(database, `rooms/${roomId}`);
    const newRoom = {
      ...roomData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      status: 'waiting', // waiting, playing, finished
    };

    await set(roomRef, newRoom);
    console.log(`✅ Room created: ${roomId}`);
    return roomId;
  }

  /**
   * 獲取所有房間列表
   */
  async getRooms() {
    const roomsRef = ref(database, 'rooms');
    const snapshot = await get(roomsRef);

    if (snapshot.exists()) {
      const rooms = [];
      snapshot.forEach((childSnapshot) => {
        rooms.push({
          id: childSnapshot.key,
          ...childSnapshot.val()
        });
      });
      return rooms;
    }

    return [];
  }

  /**
   * 監聽房間列表變化
   * @param {Function} callback - 回調函數
   */
  onRoomsChange(callback) {
    const roomsRef = ref(database, 'rooms');

    const listener = onValue(roomsRef, (snapshot) => {
      const rooms = [];
      if (snapshot.exists()) {
        snapshot.forEach((childSnapshot) => {
          rooms.push({
            id: childSnapshot.key,
            ...childSnapshot.val()
          });
        });
      }
      callback(rooms);
    });

    this.listeners.set('rooms', { ref: roomsRef, listener });
    return () => off(roomsRef, 'value', listener);
  }

  /**
   * 獲取特定房間資料
   * @param {string} roomId - 房間 ID
   */
  async getRoom(roomId) {
    const roomRef = ref(database, `rooms/${roomId}`);
    const snapshot = await get(roomRef);

    if (snapshot.exists()) {
      return {
        id: roomId,
        ...snapshot.val()
      };
    }

    return null;
  }

  /**
   * 監聽特定房間變化
   * @param {string} roomId - 房間 ID
   * @param {Function} callback - 回調函數
   */
  onRoomChange(roomId, callback) {
    const roomRef = ref(database, `rooms/${roomId}`);

    const listener = onValue(roomRef, (snapshot) => {
      if (snapshot.exists()) {
        callback({
          id: roomId,
          ...snapshot.val()
        });
      } else {
        callback(null);
      }
    });

    this.listeners.set(`room-${roomId}`, { ref: roomRef, listener });
    return () => off(roomRef, 'value', listener);
  }

  /**
   * 更新房間資料
   * @param {string} roomId - 房間 ID
   * @param {Object} updates - 要更新的資料
   */
  async updateRoom(roomId, updates) {
    const roomRef = ref(database, `rooms/${roomId}`);
    await update(roomRef, {
      ...updates,
      updatedAt: serverTimestamp()
    });
    console.log(`✅ Room updated: ${roomId}`);
  }

  /**
   * 刪除房間
   * @param {string} roomId - 房間 ID
   */
  async deleteRoom(roomId) {
    const roomRef = ref(database, `rooms/${roomId}`);
    await remove(roomRef);
    console.log(`✅ Room deleted: ${roomId}`);
  }

  // ==================== 玩家管理 ====================

  /**
   * 玩家加入房間
   * @param {string} roomId - 房間 ID
   * @param {Object} playerData - 玩家資料
   */
  async joinRoom(roomId, playerData) {
    const playerRef = ref(database, `rooms/${roomId}/players/${playerData.id}`);

    await set(playerRef, {
      ...playerData,
      joinedAt: serverTimestamp(),
      isOnline: true
    });

    // 設定離線處理
    const onDisconnectRef = onDisconnect(playerRef);
    await onDisconnectRef.update({ isOnline: false });

    console.log(`✅ Player ${playerData.name} joined room ${roomId}`);
  }

  /**
   * 玩家離開房間
   * @param {string} roomId - 房間 ID
   * @param {string} playerId - 玩家 ID
   */
  async leaveRoom(roomId, playerId) {
    const playerRef = ref(database, `rooms/${roomId}/players/${playerId}`);
    await remove(playerRef);
    console.log(`✅ Player ${playerId} left room ${roomId}`);
  }

  /**
   * 更新玩家狀態
   * @param {string} roomId - 房間 ID
   * @param {string} playerId - 玩家 ID
   * @param {Object} updates - 要更新的資料
   */
  async updatePlayer(roomId, playerId, updates) {
    const playerRef = ref(database, `rooms/${roomId}/players/${playerId}`);
    await update(playerRef, updates);
  }

  // ==================== 遊戲狀態管理 ====================

  /**
   * 更新遊戲狀態
   * @param {string} roomId - 房間 ID
   * @param {Object} gameState - 遊戲狀態
   */
  async updateGameState(roomId, gameState) {
    const gameStateRef = ref(database, `rooms/${roomId}/gameState`);
    await set(gameStateRef, {
      ...gameState,
      updatedAt: serverTimestamp()
    });
    console.log(`✅ Game state updated for room ${roomId}`);
  }

  /**
   * 監聽遊戲狀態變化
   * @param {string} roomId - 房間 ID
   * @param {Function} callback - 回調函數
   */
  onGameStateChange(roomId, callback) {
    const gameStateRef = ref(database, `rooms/${roomId}/gameState`);

    const listener = onValue(gameStateRef, (snapshot) => {
      if (snapshot.exists()) {
        callback(snapshot.val());
      } else {
        callback(null);
      }
    });

    this.listeners.set(`gameState-${roomId}`, { ref: gameStateRef, listener });
    return () => off(gameStateRef, 'value', listener);
  }

  /**
   * 執行遊戲動作
   * @param {string} roomId - 房間 ID
   * @param {Object} action - 動作資料
   */
  async performAction(roomId, action) {
    const actionsRef = ref(database, `rooms/${roomId}/actions`);
    const newActionRef = push(actionsRef);

    await set(newActionRef, {
      ...action,
      timestamp: serverTimestamp()
    });

    console.log(`✅ Action performed in room ${roomId}:`, action.type);
  }

  /**
   * 監聽遊戲動作
   * @param {string} roomId - 房間 ID
   * @param {Function} callback - 回調函數
   */
  onActionPerformed(roomId, callback) {
    const actionsRef = ref(database, `rooms/${roomId}/actions`);

    const listener = onValue(actionsRef, (snapshot) => {
      if (snapshot.exists()) {
        const actions = [];
        snapshot.forEach((childSnapshot) => {
          actions.push({
            id: childSnapshot.key,
            ...childSnapshot.val()
          });
        });
        callback(actions);
      }
    });

    this.listeners.set(`actions-${roomId}`, { ref: actionsRef, listener });
    return () => off(actionsRef, 'value', listener);
  }

  // ==================== 聊天功能 ====================

  /**
   * 發送訊息
   * @param {string} roomId - 房間 ID
   * @param {Object} message - 訊息資料
   */
  async sendMessage(roomId, message) {
    const messagesRef = ref(database, `rooms/${roomId}/messages`);
    const newMessageRef = push(messagesRef);

    await set(newMessageRef, {
      ...message,
      timestamp: serverTimestamp()
    });
  }

  /**
   * 監聽聊天訊息
   * @param {string} roomId - 房間 ID
   * @param {Function} callback - 回調函數
   */
  onMessagesChange(roomId, callback) {
    const messagesRef = ref(database, `rooms/${roomId}/messages`);

    const listener = onValue(messagesRef, (snapshot) => {
      const messages = [];
      if (snapshot.exists()) {
        snapshot.forEach((childSnapshot) => {
          messages.push({
            id: childSnapshot.key,
            ...childSnapshot.val()
          });
        });
      }
      callback(messages);
    });

    this.listeners.set(`messages-${roomId}`, { ref: messagesRef, listener });
    return () => off(messagesRef, 'value', listener);
  }

  // ==================== 清理功能 ====================

  /**
   * 移除特定監聽器
   * @param {string} key - 監聽器的 key
   */
  removeListener(key) {
    const listener = this.listeners.get(key);
    if (listener) {
      off(listener.ref, 'value', listener.listener);
      this.listeners.delete(key);
      console.log(`🗑️ Listener removed: ${key}`);
    }
  }

  /**
   * 移除所有監聽器
   */
  removeAllListeners() {
    this.listeners.forEach((listener, key) => {
      off(listener.ref, 'value', listener.listener);
      console.log(`🗑️ Listener removed: ${key}`);
    });
    this.listeners.clear();
  }
}

// 創建單例實例
const firebaseService = new FirebaseService();

export default firebaseService;
