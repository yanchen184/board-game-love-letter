import { useEffect, useState } from 'react';
import authService from '../../services/AuthService';
import firebaseService from '../../services/FirebaseService';

/**
 * 頁面載入時還原匿名登入；若玩家仍在某個房間，回傳該房間 ID 以便直接回到牌桌
 * @returns {{restoring: boolean, session: {playerName: string, roomId: string|null}|null}}
 */
export default function useRestoreSession() {
  const [state, setState] = useState({ restoring: true, session: null });

  useEffect(() => {
    let active = true;
    let unsubscribe = null;
    let settled = false;
    unsubscribe = authService.onAuthStateChange(async (user) => {
      if (settled) return;
      settled = true;
      unsubscribe?.();
      if (!user) {
        if (active) setState({ restoring: false, session: null });
        return;
      }
      let roomId = null;
      try {
        roomId = await firebaseService.getUserRoom(user.uid);
      } catch (error) {
        console.warn('讀取所在房間失敗', error);
      }
      if (active) setState({ restoring: false, session: { playerName: user.displayName || '玩家', roomId } });
    });
    if (settled) unsubscribe();
    return () => {
      active = false;
      if (!settled) unsubscribe();
    };
  }, []);

  return state;
}
