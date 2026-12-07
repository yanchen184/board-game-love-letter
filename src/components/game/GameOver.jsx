import React from 'react';
import PropTypes from 'prop-types';

/** 整場結束：顯示勝者與各玩家代幣 */
const GameOver = ({ state, onExit }) => {
  const winner = state.players[state.winner];
  const ranking = Object.values(state.players).sort((a, b) => b.score - a.score);

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-4">
      <div role="dialog" aria-label="遊戲結束" className="w-full max-w-md rounded-2xl bg-white/95 p-6 text-center shadow-2xl">
        <h2 className="font-display text-3xl text-royal-purple mb-2">遊戲結束</h2>
        <p className="text-ink text-lg mb-4">{winner ? `🎉 ${winner.name} 贏得遊戲！` : '沒有勝者'}</p>
        <ul className="mb-6 space-y-2">
          {ranking.map((p) => (
            <li key={p.id} className="flex justify-between rounded-lg bg-royal-cream px-4 py-2 text-ink">
              <span>{p.name}</span>
              <span>{p.score} 枚代幣</span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={onExit}
          className="w-full py-3 bg-gradient-to-r from-primary-500 to-royal-purple text-white font-display rounded-lg active:scale-95 transition"
        >
          返回大廳
        </button>
      </div>
    </div>
  );
};

GameOver.propTypes = {
  state: PropTypes.shape({
    winner: PropTypes.string,
    players: PropTypes.object.isRequired,
  }).isRequired,
  onExit: PropTypes.func.isRequired,
};

export default GameOver;
