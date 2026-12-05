import { useEffect, useState } from 'react';
import gameRoomService from '../../services/GameRoomService';
import firebaseService from '../../services/FirebaseService';

/**
 * 訂閱房間資料，並把 gameRoomService 指到這個房間
 * @param {string} gameId - 房間 ID
 * @returns {{room: Object|null, error: string|null}}
 */
export default function useRoom(gameId) {
  const [room, setRoom] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    gameRoomService.currentRoomId = gameId;
    const unsubscribe = firebaseService.onRoomChange(gameId, (next) => {
      if (!next) {
        setError('房間不存在');
        return;
      }
      setError(null);
      setRoom(next);
    });
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [gameId]);

  return { room, error };
}
