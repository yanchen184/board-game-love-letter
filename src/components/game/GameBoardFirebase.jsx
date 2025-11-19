import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import gsap from 'gsap';
import gameRoomService from '../../services/GameRoomService';
import firebaseService from '../../services/FirebaseService';
import authService from '../../services/AuthService';
import CardComponent from './CardComponent';
import PlayerArea from './PlayerArea';
import GameStatus from './GameStatus';

const GameBoardFirebase = ({ gameId, playerName, onLeaveGame }) => {
  const boardRef = useRef(null);
  const [selectedCard, setSelectedCard] = useState(null);
  const [targetPlayer, setTargetPlayer] = useState(null);
  const [roomData, setRoomData] = useState(null);
  const [gameState, setGameState] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isMyTurn, setIsMyTurn] = useState(false);

  // 初始化
  useEffect(() => {
    const user = authService.getCurrentUser();
    setCurrentUser(user);

    gameRoomService.currentRoomId = gameId;

    // 監聽房間變化
    const unsubscribeRoom = firebaseService.onRoomChange(gameId, (room) => {
      if (!room) {
        setError('房間不存在');
        return;
      }

      setRoomData(room);
      setGameState(room.gameState);
      setIsLoading(false);

      // 檢查是否為當前玩家的回合
      if (room.gameState) {
        const currentPlayerId = room.gameState.currentPlayerIds[room.gameState.currentPlayerIndex];
        setIsMyTurn(currentPlayerId === user?.uid);
      }

      console.log('📡 房間狀態更新:', room);
    });

    // 動畫初始化
    setTimeout(() => {
      const tl = gsap.timeline();
      tl.from('.game-element', {
        scale: 0,
        opacity: 0,
        duration: 0.5,
        stagger: 0.1,
        ease: 'back.out(1.7)',
      });

      gsap.to('.current-player', {
        boxShadow: '0 0 30px rgba(225, 77, 127, 0.6)',
        duration: 1.5,
        repeat: -1,
        yoyo: true,
        ease: 'power1.inOut',
      });
    }, 100);

    // 清理
    return () => {
      if (unsubscribeRoom) unsubscribeRoom();
      gameRoomService.currentRoomId = null;
    };
  }, [gameId]);

  // 處理準備/取消準備
  const handleToggleReady = async () => {
    try {
      await gameRoomService.toggleReady();
    } catch (err) {
      console.error('切換準備狀態失敗:', err);
      alert(err.message);
    }
  };

  // 處理開始遊戲（房主）
  const handleStartGame = async () => {
    try {
      await gameRoomService.startGame();
    } catch (err) {
      console.error('開始遊戲失敗:', err);
      alert(err.message);
    }
  };

  // 處理抽牌
  const handleDrawCard = async () => {
    if (!isMyTurn) {
      alert('不是你的回合！');
      return;
    }

    try {
      await gameRoomService.drawCard();
    } catch (err) {
      console.error('抽牌失敗:', err);
      alert(err.message);
    }
  };

  // 處理出牌
  const handlePlayCard = async (cardIndex) => {
    if (!isMyTurn) {
      alert('不是你的回合！');
      return;
    }

    try {
      await gameRoomService.playCard(cardIndex, targetPlayer);
      setSelectedCard(null);
      setTargetPlayer(null);
    } catch (err) {
      console.error('出牌失敗:', err);
      alert(err.message);
    }
  };

  // 處理離開遊戲
  const handleLeave = async () => {
    if (confirm('確定要離開遊戲嗎？')) {
      await gameRoomService.leaveRoom();
      onLeaveGame();
    }
  };

  // 載入中
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-royal-dark to-royal-purple flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-royal-gold mx-auto mb-4"></div>
          <p className="text-royal-cream font-display text-xl">載入遊戲中...</p>
        </div>
      </div>
    );
  }

  // 錯誤狀態
  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-royal-dark to-royal-purple flex items-center justify-center">
        <div className="bg-white/90 backdrop-blur rounded-2xl p-8 max-w-md">
          <h2 className="text-2xl font-display text-red-600 mb-4">錯誤</h2>
          <p className="text-ink mb-6">{error}</p>
          <button
            onClick={onLeaveGame}
            className="w-full py-3 px-6 bg-gradient-to-r from-primary-500 to-royal-purple text-white font-display rounded-lg"
          >
            返回大廳
          </button>
        </div>
      </div>
    );
  }

  // 等待中（遊戲未開始）
  if (roomData.status === 'waiting') {
    const players = Object.values(roomData.players);
    const isHost = roomData.hostId === currentUser?.uid;
    const currentPlayer = roomData.players[currentUser?.uid];

    return (
      <div className="min-h-screen bg-gradient-to-br from-royal-dark via-royal-purple/90 to-primary-700 relative overflow-hidden">
        <div className="relative z-10 container mx-auto p-8">
          <div className="max-w-4xl mx-auto">
            {/* 房間標題 */}
            <div className="bg-white/90 backdrop-blur rounded-2xl p-6 mb-6 shadow-2xl">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="font-display text-3xl text-royal-purple mb-2">{roomData.name}</h1>
                  <p className="text-ink/60">房間 ID: {gameId.slice(0, 12)}...</p>
                </div>
                <button
                  onClick={handleLeave}
                  className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-all"
                >
                  離開房間
                </button>
              </div>
            </div>

            {/* 玩家列表 */}
            <div className="bg-white/90 backdrop-blur rounded-2xl p-6 mb-6 shadow-2xl">
              <h2 className="font-display text-2xl text-ink mb-4">
                玩家列表 ({players.length}/{roomData.maxPlayers})
              </h2>
              <div className="space-y-3">
                {players.map((player) => (
                  <div
                    key={player.id}
                    className="flex items-center justify-between p-4 bg-royal-cream rounded-lg"
                  >
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary-400 to-royal-purple flex items-center justify-center text-white font-display text-lg">
                        {player.name[0].toUpperCase()}
                      </div>
                      <div>
                        <p className="font-display text-lg text-ink">{player.name}</p>
                        {player.isHost && (
                          <p className="text-xs text-royal-purple">房主</p>
                        )}
                      </div>
                    </div>
                    <div>
                      {player.isReady ? (
                        <span className="px-3 py-1 bg-green-500 text-white rounded-full text-sm">
                          ✓ 已準備
                        </span>
                      ) : (
                        <span className="px-3 py-1 bg-gray-300 text-gray-600 rounded-full text-sm">
                          等待中
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 操作按鈕 */}
            <div className="flex gap-4">
              {!isHost && (
                <button
                  onClick={handleToggleReady}
                  className={`flex-1 py-4 px-6 font-display text-lg rounded-lg transition-all ${
                    currentPlayer?.isReady
                      ? 'bg-gray-400 hover:bg-gray-500 text-white'
                      : 'bg-gradient-to-r from-primary-500 to-royal-purple text-white hover:shadow-xl'
                  }`}
                >
                  {currentPlayer?.isReady ? '取消準備' : '準備'}
                </button>
              )}

              {isHost && (
                <button
                  onClick={handleStartGame}
                  disabled={players.length < 2 || !players.every(p => p.isReady)}
                  className="flex-1 py-4 px-6 bg-gradient-to-r from-green-500 to-green-600 text-white font-display text-lg rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-xl transition-all"
                >
                  開始遊戲
                </button>
              )}
            </div>

            {isHost && players.length < 2 && (
              <p className="text-center text-royal-cream mt-4">
                至少需要 2 名玩家才能開始遊戲
              </p>
            )}

            {isHost && players.length >= 2 && !players.every(p => p.isReady) && (
              <p className="text-center text-royal-cream mt-4">
                等待所有玩家準備...
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 遊戲進行中
  const myPlayer = gameState?.players[currentUser?.uid];
  const otherPlayers = gameState ? Object.values(gameState.players).filter(p => p.id !== currentUser?.uid) : [];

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
        <div className="game-element mb-4">
          <div className="bg-white/90 backdrop-blur rounded-xl p-4 flex items-center justify-between">
            <div className="flex items-center space-x-6">
              <div>
                <p className="text-sm text-ink/60">回合</p>
                <p className="text-2xl font-display text-royal-purple">{gameState?.round || 1}</p>
              </div>
              <div>
                <p className="text-sm text-ink/60">牌堆</p>
                <p className="text-2xl font-display text-royal-purple">{gameState?.deck?.length || 0}</p>
              </div>
              <div>
                <p className="text-sm text-ink/60">當前階段</p>
                <p className="text-lg font-display text-ink">{gameState?.phase === 'draw' ? '抽牌' : '出牌'}</p>
              </div>
            </div>

            {isMyTurn && (
              <div className="px-6 py-2 bg-gradient-to-r from-primary-500 to-royal-purple text-white font-display rounded-lg animate-pulse">
                輪到你了！
              </div>
            )}

            <button
              onClick={handleLeave}
              className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600"
            >
              離開遊戲
            </button>
          </div>
        </div>

        {/* 遊戲桌面 */}
        <div className="flex-1 flex items-center justify-center">
          <div className="relative w-full max-w-6xl">
            {/* 其他玩家 */}
            {otherPlayers.map((player, index) => (
              <div
                key={player.id}
                className={`absolute ${
                  index === 0 ? '-top-20 left-1/2 transform -translate-x-1/2' :
                  index === 1 ? 'left-0 top-1/2 transform -translate-y-1/2 -translate-x-32' :
                  'right-0 top-1/2 transform -translate-y-1/2 translate-x-32'
                }`}
              >
                <PlayerArea
                  player={player}
                  position={index === 0 ? 'top' : index === 1 ? 'left' : 'right'}
                  isCurrentPlayer={gameState.currentPlayerIds[gameState.currentPlayerIndex] === player.id}
                  onSelect={() => setTargetPlayer(player.id)}
                  isSelected={targetPlayer === player.id}
                />
              </div>
            ))}

            {/* 中央區域 - 我的手牌 */}
            <div className="game-element bg-parchment/10 backdrop-blur-md rounded-3xl p-8 border-2 border-royal-gold/30 shadow-2xl">
              <div className="mb-6">
                <h3 className="text-center font-display text-2xl text-royal-cream mb-2">{myPlayer?.name}</h3>
                <p className="text-center text-royal-cream/80">你的手牌</p>
              </div>

              <div className="flex justify-center items-center space-x-4 min-h-[200px]">
                {myPlayer?.hand?.map((card, index) => (
                  <CardComponent
                    key={index}
                    card={card}
                    isSelected={selectedCard === index}
                    onClick={() => {
                      if (gameState.phase === 'play' && isMyTurn) {
                        setSelectedCard(index);
                      }
                    }}
                  />
                ))}
              </div>

              {/* 操作按鈕 */}
              <div className="mt-6 flex justify-center gap-4">
                {gameState?.phase === 'draw' && isMyTurn && (
                  <button
                    onClick={handleDrawCard}
                    className="px-8 py-3 bg-gradient-to-r from-primary-500 to-royal-purple text-white font-display text-lg rounded-lg hover:shadow-xl transition-all"
                  >
                    抽牌
                  </button>
                )}

                {gameState?.phase === 'play' && isMyTurn && selectedCard !== null && (
                  <button
                    onClick={() => handlePlayCard(selectedCard)}
                    className="px-8 py-3 bg-gradient-to-r from-green-500 to-green-600 text-white font-display text-lg rounded-lg hover:shadow-xl transition-all"
                  >
                    打出此牌
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 遊戲日誌 */}
        <div className="game-element mt-4 bg-black/30 backdrop-blur rounded-xl p-4 max-h-32 overflow-y-auto">
          {gameState?.log?.slice(-5).reverse().map((entry, index) => (
            <p key={index} className="text-royal-cream text-sm mb-1">
              {entry.message}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
};

export default GameBoardFirebase;
