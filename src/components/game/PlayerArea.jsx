import React from 'react';
import { motion } from 'framer-motion';
import PropTypes from 'prop-types';

/**
 * PlayerArea component - displays opponent player information
 * Shows player name, tokens, card count, and status
 */
const PlayerArea = ({
  player, position, isCurrentPlayer, isProtected, onSelect,
}) => {
  const getPositionStyles = () => {
    const baseStyles = "absolute";
    if (!position) return '';
    switch (position) {
      case 'top':
        return `${baseStyles} flex-col`;
      case 'left':
        return `${baseStyles} flex-row`;
      case 'right':
        return `${baseStyles} flex-row-reverse`;
      default:
        return baseStyles;
    }
  };

  return (
    <motion.div
      whileHover={onSelect ? { scale: 1.05 } : undefined}
      onClick={onSelect}
      className={`${getPositionStyles()} ${onSelect ? 'cursor-pointer' : ''}`}
    >
      <div
        className={`
          bg-parchment/20 backdrop-blur-lg rounded-2xl p-4 border-2
          ${isCurrentPlayer ? 'border-primary-400 shadow-glow' : 'border-royal-gold/30'}
          ${!player.isActive ? 'opacity-50 grayscale' : ''}
          transition-all duration-300
        `}
      >
        {/* Player Avatar and Name */}
        <div className="flex items-center space-x-3 mb-3">
          <div className={`
            w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center
            ${isCurrentPlayer
              ? 'bg-gradient-to-br from-primary-400 to-primary-600 ring-2 ring-primary-300'
              : 'bg-gradient-to-br from-royal-purple/70 to-royal-dark/70'
            }
          `}>
            <span className="text-white font-bold text-sm sm:text-lg">
              {player.name.charAt(0)}
            </span>
          </div>
          <div>
            <p className="font-body text-royal-cream font-bold text-xl">
              {player.name}
            </p>
            <p className="text-base text-primary-200">
              {isCurrentPlayer ? '當前回合' : '等待中'}
            </p>
            {player.isOnline === false && <p className="text-xs text-red-400">離線</p>}
            {isProtected && player.isActive && (
              <p className="mt-1 inline-block rounded-full bg-sky-400/20 px-2 py-0.5 text-xs text-sky-200">
                🛡️ 侍女保護中
              </p>
            )}
          </div>
        </div>

        {/* Card Count */}
        <div className="flex items-center space-x-2 mb-2">
          <div className="w-9 h-11 sm:h-10 bg-gradient-to-br from-royal-purple to-primary-600 rounded border border-royal-gold/50 flex items-center justify-center">
            <span className="text-royal-cream text-base font-bold">
              {player.cards?.length || 0}
            </span>
          </div>
          <span className="text-base text-royal-cream/70">張手牌</span>
        </div>

        {/* Love Tokens */}
        <div className="flex space-x-1">
          {[...Array(player.tokens || 0)].map((_, i) => (
            <motion.div
              key={i}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: i * 0.1 }}
              className="w-6 h-6 bg-gradient-to-br from-primary-400 to-primary-600 rounded-full shadow-md flex items-center justify-center"
            >
              <span className="text-white text-xs">❤</span>
            </motion.div>
          ))}
          {player.tokens === 0 && (
            <span className="text-base sm:text-sm text-royal-cream/50">無代幣</span>
          )}
        </div>

        {player.discardPile?.length > 0 && (
          <p className="mt-2 text-xs text-royal-cream/70">
            棄牌：{player.discardPile.map((card) => card.name).join('、')}
          </p>
        )}

        {/* Status Indicator */}
        {!player.isActive && (
          <div className="mt-2 text-center">
            <span className="text-xs text-red-400 font-body">已淘汰</span>
          </div>
        )}
      </div>
    </motion.div>
  );
};

PlayerArea.propTypes = {
  player: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    name: PropTypes.string.isRequired,
    cards: PropTypes.array,
    tokens: PropTypes.number,
    isActive: PropTypes.bool,
    isOnline: PropTypes.bool,
    discardPile: PropTypes.arrayOf(PropTypes.shape({ name: PropTypes.string })),
  }).isRequired,
  position: PropTypes.oneOf(['top', 'left', 'right']),
  isCurrentPlayer: PropTypes.bool,
  isProtected: PropTypes.bool,
  onSelect: PropTypes.func,
};

PlayerArea.defaultProps = {
  position: undefined,
  isCurrentPlayer: false,
  isProtected: false,
  onSelect: undefined,
};

export default PlayerArea;
