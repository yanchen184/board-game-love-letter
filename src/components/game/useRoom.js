import { useEffect, useState } from 'react';
import gameRoomService from '../../services/GameRoomService';
import { onTableChange } from '../../services/roomFeed';

/**
 * 訂閱自己看得到的房間（公開資料＋自己的手牌＋在線狀態）
 * @param {string} gameId - 房間 ID
 * @returns {{room: Object|null, error: string|null}}
 */
export default function useRoom(gameId) {
  const [room, setRoom] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    gameRoomService.currentRoomId = gameId;
    return onTableChange(gameId, (next) => {
      if (!next) {
        setError('房間不存在或你已不在房間中');
        return;
      }
      setError(null);
      setRoom(next);
    }, (err) => setError(err.message));
  }, [gameId]);

  return { room, error };
}
