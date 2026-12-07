/**
 * 大廳房間列表與牌桌的即時畫面，資料來自對局伺服器的推播（gameClient）。
 */

import gameClient from './gameClient';

/**
 * 監聽大廳房間摘要；已有資料時立即回呼一次
 * @param {(rooms: Object[]) => void} callback
 * @returns {Function} 取消監聽
 */
export function onRoomsChange(callback) {
  if (gameClient.rooms) callback(gameClient.rooms);
  return gameClient.on('lobby', callback);
}

/**
 * 監聽自己看得到的房間（公開資料＋自己的手牌＋在線狀態）
 * @param {string} roomId
 * @param {(room: Object|null) => void} callback - 不是成員或房間已刪除時收到 null
 * @param {(error: Error) => void} [onError] - 開始觀看失敗
 * @returns {Function} 取消監聽
 */
export function onTableChange(roomId, callback, onError = () => {}) {
  const off = gameClient.on('table', (message) => {
    if (message.roomId === roomId) callback(message.room);
  });
  gameClient.watch(roomId).catch(onError);
  return () => {
    off();
    if (gameClient.watching === roomId) {
      gameClient.watching = null;
      gameClient.request('WATCH', { roomId: null }).catch(() => {});
    }
  };
}
