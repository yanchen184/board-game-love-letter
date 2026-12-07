import { createRoot } from 'react-dom/client';
import GameBoard from '../../src/components/game/GameBoardFirebase';
import authService from '../../src/services/AuthService';
import '../../src/styles/index.css';
import '../../src/styles/theme.css';

// 測試在 Node 端以 owner 身分布置牌局後，由此頁登入並開啟正式的牌桌元件
window.board = {
  signIn: async (name) => {
    const user = await authService.signInAnonymous(name);
    return { uid: user.uid };
  },
  open: (id) => createRoot(document.getElementById('root')).render(
    <GameBoard gameId={id} playerName="" onLeaveGame={() => {}} />,
  ),
};
