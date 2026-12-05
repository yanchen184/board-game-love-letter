import { useEffect, useState } from 'react';
import gameRoomService from '../../services/GameRoomService';
import firebaseService from '../../services/FirebaseService';
import authService from '../../services/AuthService';

/**
 * 訂閱自己看得到的房間（公開資料＋自己的手牌），連線期間標記在線
 * @param {string} gameId - 房間 ID
 * @returns {{room: Object|null, error: string|null}}
 */
export default function useRoom(gameId) {
  const [room, setRoom] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const uid = authService.getCurrentUser()?.uid;
    if (!uid) {
      setError('請先登入');
      return undefined;
    }
    gameRoomService.currentRoomId = gameId;
    let stopPresence = null;
    const unsubscribe = firebaseService.onTableChange(gameId, uid, (next) => {
      if (!next) {
        setError('房間不存在或你已不在房間中');
        return;
      }
      setError(null);
      setRoom(next);
      if (!stopPresence) {
        stopPresence = firebaseService.keepOnline(gameId, uid, (e) => console.warn('在線狀態更新失敗', e));
      }
    });
    return () => {
      unsubscribe();
      if (stopPresence) stopPresence();
    };
  }, [gameId]);

  return { room, error };
}
