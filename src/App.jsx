import React, { useState } from 'react';
import LoginPage from './components/auth/LoginPage';
import GameLobby from './components/lobby/GameLobbyFirebase';
import GameBoard from './components/game/GameBoardFirebase';

/**
 * Main App component - handles routing between game screens
 * Uses simple state-based routing (can upgrade to React Router if needed)
 */
function App() {
  const [currentScreen, setCurrentScreen] = useState('login'); // 'login' | 'lobby' | 'game'
  const [playerName, setPlayerName] = useState('');
  const [gameId, setGameId] = useState(null);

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
      {renderScreen()}
    </div>
  );
}

export default App;
