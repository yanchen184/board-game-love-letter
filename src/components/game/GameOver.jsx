import React from 'react';
import PropTypes from 'prop-types';

/** 整場結束：顯示勝者與各玩家代幣；房主可再來一局（同房間回到等待） */
const GameOver = ({
  state, uid, isHost, onExit, onRematch,
}) => {
  const winner = state.players[state.winner];
  // Reason: 落敗的玩家不該看到慶祝符號，只告知勝者是誰
  let headline = '沒有勝者';
  if (winner) headline = state.winner === uid ? '🎉 你贏得遊戲！' : `${winner.name} 贏得遊戲`;
  const ranking = Object.values(state.players).sort((a, b) => b.score - a.score);

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-4">
      <div role="dialog" aria-label="遊戲結束" className="w-full max-w-md rounded-2xl bg-white/95 p-6 text-center shadow-2xl">
        <h2 className="font-display text-3xl text-royal-purple mb-2">遊戲結束</h2>
        <p className="text-ink text-lg mb-4">{headline}</p>
        <ul className="mb-6 space-y-2">
          {ranking.map((p) => (
            <li key={p.id} className="flex justify-between rounded-lg bg-royal-cream px-4 py-2 text-ink">
              <span>{p.name}</span>
              <span>{p.score} 枚代幣</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-3">
          {isHost ? (
            <button
              type="button"
              onClick={onRematch}
              className="min-h-[44px] w-full py-3 bg-gradient-to-r from-primary-500 to-royal-purple text-white font-display rounded-lg active:scale-95 transition"
            >
              再來一局
            </button>
          ) : (
            <p className="text-sm text-ink/60">等待房主決定是否再來一局</p>
          )}
          <button
            type="button"
            onClick={onExit}
            className={`min-h-[44px] w-full py-3 font-display rounded-lg active:scale-95 transition ${
              isHost ? 'bg-royal-cream text-royal-purple' : 'bg-gradient-to-r from-primary-500 to-royal-purple text-white'
            }`}
          >
            返回大廳
          </button>
        </div>
      </div>
    </div>
  );
};

GameOver.propTypes = {
  state: PropTypes.shape({
    winner: PropTypes.string,
    players: PropTypes.object.isRequired,
  }).isRequired,
  uid: PropTypes.string,
  isHost: PropTypes.bool,
  onExit: PropTypes.func.isRequired,
  onRematch: PropTypes.func,
};

GameOver.defaultProps = {
  uid: undefined,
  isHost: false,
  onRematch: undefined,
};

export default GameOver;
