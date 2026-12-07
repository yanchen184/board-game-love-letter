import React, { useEffect, useState } from 'react';
import gameClient from '../../services/gameClient';

const MESSAGES = {
  reconnecting: '與對局伺服器的連線中斷，正在重新連線…',
  offline: '與對局伺服器的連線已中斷，請重新整理頁面。',
};

/** 對局伺服器斷線時在畫面頂端提示；連線正常時不顯示 */
const ConnectionBanner = () => {
  const [status, setStatus] = useState('online');

  useEffect(() => gameClient.on('status', setStatus), []);

  if (!MESSAGES[status]) return null;
  return (
    <div
      role="status"
      data-testid="connection-banner"
      data-status={status}
      className="fixed top-0 inset-x-0 z-50 px-4 py-2 text-center text-sm font-body bg-yellow-100 text-yellow-900 shadow"
    >
      {MESSAGES[status]}
    </div>
  );
};

export default ConnectionBanner;
