import { createRoot } from 'react-dom/client';
import GameBoard from '../../src/components/game/GameBoardFirebase';
import authService from '../../src/services/AuthService';
import firebaseService from '../../src/services/FirebaseService';
import '../../src/styles/index.css';
import '../../src/styles/theme.css';

// 大廳目前進不了牌桌，測試由此頁直接開啟正式的牌桌元件
window.board = {
  signIn: (name) => authService.signInAnonymous(name),
  createRoom: (id, data) => firebaseService.createRoom(id, data),
  updateRoom: (id, data) => firebaseService.updateRoom(id, data),
  open: (id) => createRoot(document.getElementById('root')).render(
    <GameBoard gameId={id} playerName="" onLeaveGame={() => {}} />,
  ),
};
