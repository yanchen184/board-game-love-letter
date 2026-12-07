import { useEffect, useState } from 'react';
import authService from '../../services/AuthService';

/**
 * 頁面載入時還原大廳帳號登入；若玩家仍在某個房間，回傳該房間 ID 以便直接回到牌桌
 * @returns {{restoring: boolean, session: {playerName: string, roomId: string|null}|null}}
 */
export default function useRestoreSession() {
  const [state, setState] = useState({ restoring: true, session: null });

  useEffect(() => {
    let active = true;
    authService.restore()
      .then((user) => {
        if (!active) return;
        setState({ restoring: false, session: user ? { playerName: user.displayName, roomId: user.roomId } : null });
      })
      .catch((error) => {
        // Reason: 連不上大廳或對局伺服器時停在登入頁，由登入頁顯示原因
        console.warn('還原登入失敗', error);
        if (active) setState({ restoring: false, session: null });
      });
    return () => {
      active = false;
    };
  }, []);

  return state;
}
