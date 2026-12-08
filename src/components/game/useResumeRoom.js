import { useEffect } from 'react';
import gameClient from '../../services/gameClient';

/**
 * 斷線自動重連成功後，伺服器回報玩家仍在某個房間時呼叫 onResume(roomId)
 * @param {(roomId: string) => void} onResume
 */
export default function useResumeRoom(onResume) {
  useEffect(() => gameClient.on('resumed', (result) => {
    if (result?.roomId) onResume(result.roomId);
  }), [onResume]);
}
