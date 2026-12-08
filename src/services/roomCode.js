/**
 * 房號：伺服器房間 ID（room_<時間戳>_<亂數>）取亂數段前 6 碼轉大寫，給玩家口頭辨認房間。
 * @param {string} [roomId]
 * @returns {string} 房號；沒有 ID 時回空字串
 */
export function roomCode(roomId) {
  if (!roomId) return '';
  const tail = roomId.split('_').pop() || roomId;
  return tail.slice(0, 6).toUpperCase();
}

export default roomCode;
