/**
 * Firebase 讀取與 Cloud Functions 呼叫
 * 客戶端只讀 lobby、自己可見的牌桌與 presence；所有房間與牌局寫入都走 Cloud Functions。
 */

import { database, functions } from '../config/firebase';
import {
  get, onDisconnect, onValue, ref, set,
} from 'firebase/database';
import { httpsCallable } from 'firebase/functions';
import { viewRoom } from './onlineTable';

class FirebaseService {
  constructor() {
    this.listeners = new Map();
  }

  /**
   * 呼叫 Cloud Function
   * @param {string} name - 函式名稱
   * @param {Object} data - 參數
   * @returns {Promise<Object>} 函式回傳值
   */
  async call(name, data) {
    const result = await httpsCallable(functions, name)(data);
    return result.data;
  }

  /**
   * 監聽大廳房間摘要
   * @param {(rooms: Object[]) => void} callback
   * @param {(error: Error) => void} [onError]
   * @returns {Function} 取消監聽
   */
  onRoomsChange(callback, onError) {
    const unsubscribe = onValue(ref(database, 'lobby'), (snapshot) => {
      const rooms = Object.entries(snapshot.val() || {}).map(([id, room]) => ({ id, ...room }));
      callback(rooms.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)));
    }, onError);
    return this.track('lobby', unsubscribe);
  }

  /**
   * 監聽玩家看得到的房間：公開資料、自己的手牌與在線狀態
   * @param {string} roomId
   * @param {string} uid
   * @param {(room: Object|null) => void} callback - 不是成員或房間已刪除時收到 null
   * @returns {Function} 取消監聽
   */
  onTableChange(roomId, uid, callback) {
    const parts = { public: undefined, hand: null, presence: null };
    const emit = () => {
      if (parts.public === undefined) return;
      callback(parts.public ? viewRoom(parts.public, parts.hand, uid, parts.presence) : null);
    };
    const gone = () => {
      parts.public = null;
      emit();
    };
    const subs = [
      onValue(ref(database, `games/${roomId}/public`), (s) => { parts.public = s.val(); emit(); }, gone),
      onValue(ref(database, `games/${roomId}/hands/${uid}`), (s) => { parts.hand = s.val(); emit(); }, () => {}),
      onValue(ref(database, `presence/${roomId}`), (s) => { parts.presence = s.val(); emit(); }, () => {}),
    ];
    return this.track(`table:${roomId}`, () => subs.forEach((unsubscribe) => unsubscribe()));
  }

  /**
   * 連線期間標記在線；每次重新連上都重設，斷線時由伺服器移除
   * @param {string} roomId
   * @param {string} uid
   * @param {(error: Error) => void} [onError]
   * @returns {Function} 停止標記
   */
  keepOnline(roomId, uid, onError = () => {}) {
    const presence = ref(database, `presence/${roomId}/${uid}`);
    const unsubscribe = onValue(ref(database, '.info/connected'), (snapshot) => {
      if (!snapshot.val()) return;
      onDisconnect(presence).remove()
        .then(() => set(presence, true))
        .catch(onError);
    });
    return this.track(`presence:${roomId}`, unsubscribe);
  }

  /**
   * 目前玩家所在的房間（重新整理或重新連線後用來回到牌桌）
   * @param {string} uid
   * @returns {Promise<string|null>}
   */
  async getUserRoom(uid) {
    return (await get(ref(database, `users/${uid}/room`))).val();
  }

  track(key, unsubscribe) {
    this.removeListener(key);
    this.listeners.set(key, unsubscribe);
    return () => {
      if (this.listeners.get(key) === unsubscribe) this.listeners.delete(key);
      unsubscribe();
    };
  }

  removeListener(key) {
    const unsubscribe = this.listeners.get(key);
    if (unsubscribe) {
      unsubscribe();
      this.listeners.delete(key);
    }
  }

  removeAllListeners() {
    this.listeners.forEach((unsubscribe) => unsubscribe());
    this.listeners.clear();
  }
}

const firebaseService = new FirebaseService();

export default firebaseService;
