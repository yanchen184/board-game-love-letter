import React from 'react';
import { motion } from 'framer-motion';
import PropTypes from 'prop-types';

/**
 * GameStatus component - displays game information and controls
 * Shows round number, turn info, and game actions
 */
const GameStatus = ({ gameState }) => {
  const { currentPlayer, players, round } = gameState;

  return (
    <div className="bg-parchment/10 backdrop-blur-lg rounded-2xl p-4 border border-royal-gold/30 shadow-lg">
      <div className="flex items-center justify-between">
        {/* Left: Game Info */}
        <div className="flex items-center space-x-6">
          {/* Round Counter */}
          <div className="flex items-center space-x-2">
            <div className="w-10 h-10 bg-gradient-to-br from-primary-400 to-primary-600 rounded-full flex items-center justify-center">
              <span className="text-white font-display text-lg">{round}</span>
            </div>
            <div>
              <p className="text-xs text-royal-cream/70">回合</p>
              <p className="font-display text-royal-cream">第 {round} 局</p>
            </div>
          </div>

          {/* Current Turn Indicator */}
          <div className="flex items-center space-x-2">
            <motion.div
              animate={{
                scale: [1, 1.2, 1],
                opacity: [0.5, 1, 0.5],
              }}
              transition={{
                duration: 2,
                repeat: Infinity,
                ease: "easeInOut"
              }}
              className="w-3 h-3 bg-primary-400 rounded-full"
            />
            <div>
              <p className="text-xs text-royal-cream/70">當前玩家</p>
              <p className="font-body text-royal-cream font-semibold">
                {players[currentPlayer]?.name || '未知'}
              </p>
            </div>
          </div>

          {/* Active Players Count */}
          <div className="flex items-center space-x-2">
            <div className="flex -space-x-2">
              {players.filter(p => p.isActive).map((player, idx) => (
                <div
                  key={player.id}
                  className="w-8 h-8 rounded-full bg-gradient-to-br from-royal-purple to-royal-dark border-2 border-parchment flex items-center justify-center"
                  style={{ zIndex: players.length - idx }}
                >
                  <span className="text-white text-xs font-bold">
                    {player.name.charAt(0)}
                  </span>
                </div>
              ))}
            </div>
            <div>
              <p className="text-xs text-royal-cream/70">剩餘玩家</p>
              <p className="font-body text-royal-cream">
                {players.filter(p => p.isActive).length}/{players.length}
              </p>
            </div>
          </div>
        </div>

        {/* Right: Game Controls */}
        <div className="flex items-center space-x-3">
          {/* Settings Button */}
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="p-2 bg-royal-cream/20 hover:bg-royal-cream/30 rounded-lg transition-colors"
            title="設定"
          >
            <svg className="w-6 h-6 text-royal-cream" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </motion.button>

          {/* Leave Game Button */}
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-royal-cream font-body rounded-lg transition-colors border border-red-500/30"
          >
            離開遊戲
          </motion.button>
        </div>
      </div>
    </div>
  );
};

GameStatus.propTypes = {
  gameState: PropTypes.shape({
    currentPlayer: PropTypes.number.isRequired,
    players: PropTypes.arrayOf(
      PropTypes.shape({
        id: PropTypes.number.isRequired,
        name: PropTypes.string.isRequired,
        isActive: PropTypes.bool,
      })
    ).isRequired,
    round: PropTypes.number.isRequired,
  }).isRequired,
};

export default GameStatus;
