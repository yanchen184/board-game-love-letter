import React, { useCallback, useState } from 'react';
import PropTypes from 'prop-types';
import gameRoomService from '../../services/GameRoomService';
import authService from '../../services/AuthService';
import useRoom from './useRoom';
import WaitingRoom from './WaitingRoom';
import GameTable from './GameTable';

const SCREEN = 'min-h-screen bg-gradient-to-br from-royal-dark to-royal-purple flex items-center justify-center p-4';

const GameBoardFirebase = ({ gameId, onLeaveGame }) => {
  const { room, error } = useRoom(gameId);
  const [actionError, setActionError] = useState(null);
  const uid = authService.getCurrentUser()?.uid;

  const run = useCallback(async (action) => {
    setActionError(null);
    try {
      await action();
      return true;
    } catch (err) {
      setActionError(err.message);
      return false;
    }
  }, []);

  const leave = useCallback(async () => {
    if (await run(() => gameRoomService.leaveRoom())) onLeaveGame();
  }, [run, onLeaveGame]);

  const confirmLeave = useCallback(() => {
    if (window.confirm('確定要離開遊戲嗎？')) leave();
  }, [leave]);

  if (error && !room) {
    return (
      <div className={SCREEN}>
        <div className="bg-white/90 backdrop-blur rounded-2xl p-8 max-w-md w-full">
          <h2 className="text-2xl font-display text-red-600 mb-4">錯誤</h2>
          <p className="text-ink mb-6">{error}</p>
          <button
            type="button"
            onClick={onLeaveGame}
            className="w-full py-3 px-6 bg-gradient-to-r from-primary-500 to-royal-purple text-white font-display rounded-lg"
          >
            返回大廳
          </button>
        </div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className={SCREEN}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-royal-gold mx-auto mb-4" />
          <p className="text-royal-cream font-display text-xl">載入遊戲中...</p>
        </div>
      </div>
    );
  }

  if (room.status === 'waiting' || !room.gameState) {
    return (
      <WaitingRoom
        room={room}
        roomId={gameId}
        uid={uid}
        error={actionError}
        onReady={() => run(() => gameRoomService.toggleReady())}
        onStart={() => run(() => gameRoomService.startGame())}
        onLeave={confirmLeave}
      />
    );
  }

  return (
    <GameTable
      room={room}
      uid={uid}
      error={actionError}
      onDraw={() => run(() => gameRoomService.drawCard())}
      onPlay={(index, target, guess) => run(() => gameRoomService.playCard(index, target, guess))}
      onLeave={confirmLeave}
      onExit={leave}
      onRematch={() => run(() => gameRoomService.rematch())}
    />
  );
};

GameBoardFirebase.propTypes = {
  gameId: PropTypes.string.isRequired,
  onLeaveGame: PropTypes.func.isRequired,
};

export default GameBoardFirebase;
