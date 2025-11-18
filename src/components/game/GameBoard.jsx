import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import gsap from 'gsap';
import CardComponent from './CardComponent';
import PlayerArea from './PlayerArea';
import GameStatus from './GameStatus';

const GameBoard = () => {
  const boardRef = useRef(null);
  const [selectedCard, setSelectedCard] = useState(null);
  const [targetPlayer, setTargetPlayer] = useState(null);
  const [gameState, setGameState] = useState({
    currentPlayer: 0,
    players: [
      { id: 0, name: '玩家1', cards: [1], tokens: 2, isActive: true },
      { id: 1, name: '玩家2', cards: [1], tokens: 1, isActive: true },
      { id: 2, name: '玩家3', cards: [1], tokens: 0, isActive: true },
      { id: 3, name: '玩家4', cards: [1], tokens: 3, isActive: false },
    ],
    deck: 12,
    discardPile: [],
    round: 3,
  });

  useEffect(() => {
    // 初始化遊戲桌面動畫
    const tl = gsap.timeline();
    tl.from('.game-element', {
      scale: 0,
      opacity: 0,
      duration: 0.5,
      stagger: 0.1,
      ease: 'back.out(1.7)',
    });

    // 當前回合玩家高亮動畫
    gsap.to('.current-player', {
      boxShadow: '0 0 30px rgba(225, 77, 127, 0.6)',
      duration: 1.5,
      repeat: -1,
      yoyo: true,
      ease: 'power1.inOut',
    });
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-royal-dark via-royal-purple/90 to-primary-700 relative overflow-hidden">
      {/* 背景紋理 */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute inset-0 bg-repeat"
             style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")` }}
        />
      </div>

      {/* 主遊戲區域 */}
      <div ref={boardRef} className="relative z-10 container mx-auto p-4 h-screen flex flex-col">
        {/* 頂部狀態欄 */}
        <div className="game-element">
          <GameStatus gameState={gameState} />
        </div>

        {/* 遊戲桌面 */}
        <div className="flex-1 flex items-center justify-center py-8">
          <div className="relative w-full max-w-6xl">
            {/* 對手區域 - 頂部 */}
            <div className="absolute -top-20 left-1/2 transform -translate-x-1/2">
              <PlayerArea
                player={gameState.players[2]}
                position="top"
                isCurrentPlayer={gameState.currentPlayer === 2}
                onSelect={() => setTargetPlayer(2)}
              />
            </div>

            {/* 對手區域 - 左側 */}
            <div className="absolute left-0 top-1/2 transform -translate-y-1/2 -translate-x-32">
              <PlayerArea
                player={gameState.players[1]}
                position="left"
                isCurrentPlayer={gameState.currentPlayer === 1}
                onSelect={() => setTargetPlayer(1)}
              />
            </div>

            {/* 對手區域 - 右側 */}
            <div className="absolute right-0 top-1/2 transform -translate-y-1/2 translate-x-32">
              <PlayerArea
                player={gameState.players[3]}
                position="right"
                isCurrentPlayer={gameState.currentPlayer === 3}
                onSelect={() => setTargetPlayer(3)}
              />
            </div>

            {/* 中央遊戲區 */}
            <div className="game-element bg-parchment/10 backdrop-blur-md rounded-3xl p-8 border-2 border-royal-gold/30 shadow-2xl">
              <div className="flex justify-center items-center space-x-8">
                {/* 牌堆 */}
                <motion.div
                  whileHover={{ scale: 1.05 }}
                  className="relative"
                >
                  <div className="w-32 h-44 bg-gradient-to-br from-royal-purple to-primary-600 rounded-xl shadow-xl flex items-center justify-center border-2 border-royal-gold/50">
                    <div className="text-center">
                      <div className="font-display text-4xl text-royal-cream mb-2">
                        {gameState.deck}
                      </div>
                      <div className="font-japanese text-sm text-primary-200">
                        剩餘牌數
                      </div>
                    </div>
                  </div>
                  {/* 牌背裝飾 */}
                  <div className="absolute inset-0 rounded-xl overflow-hidden opacity-30">
                    <div className="w-full h-full bg-repeat-space"
                         style={{ backgroundImage: 'url("/assets/card-back-pattern.svg")' }}
                    />
                  </div>
                </motion.div>

                {/* 棄牌堆 */}
                <div className="relative">
                  <div className="w-32 h-44 border-2 border-dashed border-royal-gold/30 rounded-xl flex items-center justify-center">
                    <AnimatePresence>
                      {gameState.discardPile.length > 0 ? (
                        <motion.div
                          initial={{ scale: 0, rotate: -180 }}
                          animate={{ scale: 1, rotate: 0 }}
                          exit={{ scale: 0, rotate: 180 }}
                          className="absolute"
                        >
                          <CardComponent
                            cardType={gameState.discardPile[gameState.discardPile.length - 1]}
                            size="medium"
                          />
                        </motion.div>
                      ) : (
                        <div className="text-royal-gold/50 font-body">
                          棄牌堆
                        </div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              {/* 回合指示器 */}
              <div className="mt-6 flex justify-center">
                <div className="bg-royal-purple/20 backdrop-blur rounded-full px-6 py-2 border border-royal-gold/30">
                  <span className="font-display text-royal-cream">
                    第 {gameState.round} 回合
                  </span>
                </div>
              </div>
            </div>

            {/* 玩家手牌區域 - 底部 */}
            <div className="absolute -bottom-32 left-1/2 transform -translate-x-1/2">
              <motion.div
                className={`game-element ${gameState.currentPlayer === 0 ? 'current-player' : ''}`}
                initial={{ y: 100, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.5 }}
              >
                <div className="bg-parchment/20 backdrop-blur-lg rounded-2xl p-6 border-2 border-royal-gold/40">
                  <div className="flex space-x-4">
                    {/* 玩家手牌 */}
                    <AnimatePresence>
                      {[1, 5].map((card, index) => (
                        <motion.div
                          key={index}
                          initial={{ scale: 0, y: 50 }}
                          animate={{ scale: 1, y: 0 }}
                          exit={{ scale: 0, y: -50 }}
                          transition={{ delay: index * 0.1 }}
                          whileHover={{ y: -20, scale: 1.1 }}
                          onClick={() => setSelectedCard(card)}
                          className="cursor-pointer"
                        >
                          <CardComponent
                            cardType={card}
                            size="large"
                            isSelected={selectedCard === card}
                          />
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>

                  {/* 玩家資訊 */}
                  <div className="mt-4 flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <div className="w-10 h-10 bg-gradient-to-br from-primary-400 to-primary-600 rounded-full flex items-center justify-center">
                        <span className="text-white font-bold">你</span>
                      </div>
                      <span className="font-body text-royal-cream">
                        {gameState.players[0].name}
                      </span>
                    </div>
                    <div className="flex space-x-2">
                      {/* 愛情代幣 */}
                      {[...Array(gameState.players[0].tokens)].map((_, i) => (
                        <motion.div
                          key={i}
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ delay: 0.8 + i * 0.1 }}
                          className="w-8 h-8 bg-gradient-to-br from-primary-400 to-primary-600 rounded-full shadow-glow flex items-center justify-center"
                        >
                          <span className="text-white text-xs">❤</span>
                        </motion.div>
                      ))}
                    </div>
                  </div>

                  {/* 行動按鈕 */}
                  {gameState.currentPlayer === 0 && selectedCard && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-4 flex justify-center"
                    >
                      <button
                        className="px-8 py-3 bg-gradient-to-r from-primary-500 to-royal-purple
                                 text-white font-display rounded-lg shadow-lg
                                 hover:shadow-xl transform transition-all duration-300
                                 hover:scale-105 active:scale-95"
                      >
                        出牌
                      </button>
                    </motion.div>
                  )}
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GameBoard;