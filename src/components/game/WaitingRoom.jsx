import React from 'react';
import PropTypes from 'prop-types';
import { roomCode } from '../../services/roomCode';
import ActionError from './ActionError';

const PANEL = 'bg-white/90 backdrop-blur rounded-2xl p-4 sm:p-6 mb-6 shadow-2xl';

/** 等待開局的房間：玩家列表、準備與開始 */
const WaitingRoom = ({
  room, roomId, uid, error, onReady, onStart, onLeave,
}) => {
  const code = roomCode(roomId ?? room.id);
  const players = Object.values(room.players || {});
  const isHost = (room.host ?? room.hostId) === uid;
  const me = room.players?.[uid];
  const allReady = players.length >= 2 && players.every((p) => p.isReady);

  return (
    <div className="min-h-screen bg-gradient-to-br from-royal-dark via-royal-purple/90 to-primary-700 p-4 sm:p-8">
      <div className="max-w-4xl mx-auto">
        <div className={`${PANEL} flex items-center justify-between gap-4`}>
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl text-royal-purple mb-1 truncate">{room.name}</h1>
            {code && (
              <p className="text-ink/70 text-base">
                房號 <span data-testid="room-code" className="font-mono font-bold tracking-wider text-royal-purple">{code}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onLeave}
            className="shrink-0 min-h-[44px] px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 active:scale-95 transition"
          >
            離開房間
          </button>
        </div>

        <ActionError message={error} />

        <div className={PANEL}>
          <h2 className="font-display text-2xl text-ink mb-4">
            玩家列表 ({players.length}/{room.maxPlayers})
          </h2>
          <ul className="space-y-3">
            {players.map((player) => (
              <li key={player.id} className="flex items-center justify-between p-4 bg-royal-cream rounded-lg">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary-400 to-royal-purple flex items-center justify-center text-white font-display text-lg">
                    {(player.name || '?')[0].toUpperCase()}
                  </div>
                  <div>
                    <p className="font-display text-lg text-ink">{player.name}</p>
                    {player.id === (room.host ?? room.hostId) && <p className="text-xs text-royal-purple">房主</p>}
                    {player.isOnline === false && <p className="text-xs text-red-600">離線</p>}
                  </div>
                </div>
                {player.isReady ? (
                  <span className="px-3 py-1 bg-green-500 text-white rounded-full text-sm">✓ 已準備</span>
                ) : (
                  <span className="px-3 py-1 bg-gray-300 text-gray-600 rounded-full text-sm">等待中</span>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex gap-4">
          {!isHost && (
            <button
              type="button"
              onClick={onReady}
              className={`flex-1 py-4 px-6 font-display text-lg rounded-lg active:scale-[0.98] transition ${
                me?.isReady
                  ? 'bg-gray-400 hover:bg-gray-500 text-white'
                  : 'bg-gradient-to-r from-primary-500 to-royal-purple text-white hover:shadow-xl'
              }`}
            >
              {me?.isReady ? '取消準備' : '準備'}
            </button>
          )}
          {isHost && (
            <button
              type="button"
              onClick={onStart}
              disabled={!allReady}
              className="flex-1 py-4 px-6 bg-gradient-to-r from-green-500 to-green-600 text-white font-display text-lg rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-xl active:scale-[0.98] transition"
            >
              開始遊戲
            </button>
          )}
        </div>

        {isHost && !allReady && (
          <p className="text-center text-royal-cream mt-4">
            {players.length < 2 ? '至少需要 2 名玩家才能開始遊戲' : '等待所有玩家準備...'}
          </p>
        )}
      </div>
    </div>
  );
};

WaitingRoom.propTypes = {
  room: PropTypes.shape({
    id: PropTypes.string,
    name: PropTypes.string,
    host: PropTypes.string,
    hostId: PropTypes.string,
    maxPlayers: PropTypes.number,
    players: PropTypes.objectOf(PropTypes.object),
  }).isRequired,
  roomId: PropTypes.string,
  uid: PropTypes.string,
  error: PropTypes.string,
  onReady: PropTypes.func.isRequired,
  onStart: PropTypes.func.isRequired,
  onLeave: PropTypes.func.isRequired,
};

WaitingRoom.defaultProps = {
  roomId: undefined,
  uid: undefined,
  error: null,
};

export default WaitingRoom;
