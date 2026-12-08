import React, { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import gsap from 'gsap';
import PropTypes from 'prop-types';
import { cardEnter } from './cardMotion';

const cardData = {
  1: { name: '衛兵', nameEn: 'Guard', value: 1, color: 'card-guard', icon: '⚔️', count: 5 },
  2: { name: '牧師', nameEn: 'Priest', value: 2, color: 'card-priest', icon: '📿', count: 2 },
  3: { name: '男爵', nameEn: 'Baron', value: 3, color: 'card-baron', icon: '🎭', count: 2 },
  4: { name: '侍女', nameEn: 'Handmaid', value: 4, color: 'card-handmaid', icon: '🛡️', count: 2 },
  5: { name: '王子', nameEn: 'Prince', value: 5, color: 'card-prince', icon: '👑', count: 2 },
  6: { name: '國王', nameEn: 'King', value: 6, color: 'card-king', icon: '♔', count: 1 },
  7: { name: '伯爵夫人', nameEn: 'Countess', value: 7, color: 'card-countess', icon: '💎', count: 1 },
  8: { name: '公主', nameEn: 'Princess', value: 8, color: 'card-princess', icon: '👸', count: 1 },
};

const CardComponent = ({ cardType, size = 'medium', isSelected = false, isHidden = false, onPlay }) => {
  const cardRef = useRef(null);
  const card = cardData[cardType];
  const enter = cardEnter(useReducedMotion());

  const sizeClasses = {
    small: 'w-20 h-28',
    medium: 'w-[120px] h-[156px] sm:w-32 sm:h-44',
    large: 'w-36 h-52',
  };

  useEffect(() => {
    if (isSelected && cardRef.current) {
      // 選中卡牌的光暈動畫
      gsap.to(cardRef.current, {
        boxShadow: '0 0 40px rgba(225, 77, 127, 0.8)',
        duration: 0.3,
      });
    }
  }, [isSelected]);

  if (!card && !isHidden) return null;

  if (isHidden) {
    return (
      <motion.div
        className={`${sizeClasses[size]} bg-gradient-to-br from-royal-purple to-primary-600
                   rounded-lg shadow-card border-2 border-royal-gold/50 relative overflow-hidden`}
        whileHover={{ scale: 1.05 }}
        transition={{ type: 'spring', stiffness: 300 }}
      >
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-royal-cream/30 font-display text-6xl opacity-20">
            ❤
          </div>
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
      </motion.div>
    );
  }

  return (
    <motion.div
      ref={cardRef}
      className={`${sizeClasses[size]} relative ${onPlay ? 'cursor-pointer' : ''} transform-3d`}
      role={onPlay ? 'button' : undefined}
      aria-label={`${card.value} ${card.name}`}
      aria-pressed={onPlay ? isSelected : undefined}
      initial={enter.initial}
      animate={enter.animate}
      transition={enter.transition}
      whileHover={{ scale: 1.05, rotateY: 5 }}
      whileTap={{ scale: 0.95 }}
      onClick={onPlay}
    >
      <div className={`w-full h-full bg-gradient-to-br from-${card.color} to-${card.color}/80
                      rounded-lg shadow-card-hover border-2 border-royal-gold/70
                      ${isSelected ? 'ring-4 ring-primary-400 ring-opacity-60' : ''}
                      relative overflow-hidden`}>

        {/* 卡牌背景紋理 */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 left-0 w-full h-full"
               style={{
                 backgroundImage: `repeating-linear-gradient(45deg, transparent, transparent 10px, rgba(255,255,255,0.1) 10px, rgba(255,255,255,0.1) 20px)`
               }}
          />
        </div>

        {/* 卡牌數值 */}
        <div className="absolute top-2 left-2 w-8 h-8 bg-royal-cream/90 rounded-full flex items-center justify-center shadow-md">
          <span className="font-display text-lg font-bold text-ink">
            {card.value}
          </span>
        </div>
        <div className="absolute top-2 right-2 w-8 h-8 bg-royal-cream/90 rounded-full flex items-center justify-center shadow-md">
          <span className="font-display text-lg font-bold text-ink">
            {card.value}
          </span>
        </div>

        {/* 卡牌圖標 */}
        <div className="absolute top-1/3 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
          <motion.div
            animate={{ rotate: [0, 5, -5, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
            className="text-4xl filter drop-shadow-lg"
          >
            {card.icon}
          </motion.div>
        </div>

        {/* 卡牌名稱 */}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/40 to-transparent p-3">
          <div className="text-center">
            <div className="font-display text-royal-cream text-lg leading-tight">
              {card.name}
            </div>
            <div className="font-body text-royal-cream/70 text-xs">
              {card.nameEn}
            </div>
          </div>
        </div>

        {/* 裝飾邊框 */}
        <div className="absolute inset-0 rounded-lg border-2 border-royal-gold/30 pointer-events-none" />

        {/* 選中時的動畫光暈 */}
        {isSelected && (
          <motion.div
            className="absolute inset-0 rounded-lg"
            animate={{ opacity: [0.3, 0.6, 0.3] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            style={{
              background: 'radial-gradient(circle at center, rgba(225, 77, 127, 0.3), transparent)',
            }}
          />
        )}
      </div>
    </motion.div>
  );
};

CardComponent.propTypes = {
  cardType: PropTypes.number,
  size: PropTypes.oneOf(['small', 'medium', 'large']),
  isSelected: PropTypes.bool,
  isHidden: PropTypes.bool,
  onPlay: PropTypes.func,
};

CardComponent.defaultProps = {
  cardType: undefined,
  size: 'medium',
  isSelected: false,
  isHidden: false,
  onPlay: undefined,
};

export default CardComponent;