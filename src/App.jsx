import React, { useCallback, useEffect, useState } from 'react';
import ConnectionBanner from './components/common/ConnectionBanner';
import LoginPage from './components/auth/LoginPage';
import useRestoreSession from './components/auth/useRestoreSession';
import GameLobby from './components/lobby/GameLobbyFirebase';
import GameBoard from './components/game/GameBoardFirebase';
import useResumeRoom from './components/game/useResumeRoom';

/**
 * Main App component - handles routing between game screens
 * Uses simple state-based routing (can upgrade to React Router if needed)
 */
function App() {
  const [currentScreen, setCurrentScreen] = useState('login'); // 'login' | 'lobby' | 'game'
  const [playerName, setPlayerName] = useState('');
  const [gameId, setGameId] = useState(null);
  const { restoring, session } = useRestoreSession();

  // 重新整理或重新連線後，已登入的玩家回到大廳，仍在房內的直接回到牌桌
  useEffect(() => {
    if (!session) return;
    setPlayerName(session.playerName);
    setGameId(session.roomId);
    setCurrentScreen(session.roomId ? 'game' : 'lobby');
  }, [session]);

  // 斷線自動重連後，伺服器記得玩家仍在房內就回到那一局（登出後不跳轉）
  const resumeRoom = useCallback((roomId) => {
    setGameId(roomId);
    setCurrentScreen((screen) => (screen === 'login' ? screen : 'game'));
  }, []);
  useResumeRoom(resumeRoom);

  // Handle successful login
  const handleLogin = (name) => {
    setPlayerName(name);
    setCurrentScreen('lobby');
  };

  // Handle joining/creating a game
  const handleJoinGame = (id) => {
    setGameId(id);
    setCurrentScreen('game');
  };

  // Handle leaving game back to lobby
  const handleLeaveGame = () => {
    setGameId(null);
    setCurrentScreen('lobby');
  };

  // Handle logout back to login screen
  const handleLogout = () => {
    setPlayerName('');
    setGameId(null);
    setCurrentScreen('login');
  };

  // Render appropriate screen based on state
  const renderScreen = () => {
    if (restoring) {
      return <div className="min-h-screen flex items-center justify-center text-white/80" role="status">連線中…</div>;
    }
    switch (currentScreen) {
      case 'login':
        return <LoginPage onLogin={handleLogin} />;

      case 'lobby':
        return (
          <GameLobby
            playerName={playerName}
            onJoinGame={handleJoinGame}
            onLogout={handleLogout}
          />
        );

      case 'game':
        return (
          <GameBoard
            gameId={gameId}
            playerName={playerName}
            onLeaveGame={handleLeaveGame}
          />
        );

      default:
        return <LoginPage onLogin={handleLogin} />;
    }
  };

  return (
    <div className="app-container min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900">
      <ConnectionBanner />
      {renderScreen()}
    </div>
  );
}

export default App;
