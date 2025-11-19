/**
 * Game Room Service - 遊戲房間管理服務
 * 處理即時多人遊戲邏輯和狀態同步
 */

import firebaseService from './FirebaseService';
import authService from './AuthService';
import { CARD_DATA, CARD_TYPES } from '../game/constants';

class GameRoomService {
  constructor() {
    this.currentRoomId = null;
    this.currentPlayer = null;
    this.gameStateListener = null;
  }

  /**
   * 創建遊戲房間
   */
  async createRoom(roomName, maxPlayers = 4) {
    const user = authService.getCurrentUser();
    if (!user) throw new Error('請先登入');

    const roomId = `room_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const roomData = {
      name: roomName,
      hostId: user.uid,
      hostName: user.displayName,
      maxPlayers: maxPlayers,
      status: 'waiting', // waiting, playing, finished
      createdAt: Date.now(),
      players: {
        [user.uid]: {
          id: user.uid,
          name: user.displayName,
          isHost: true,
          isReady: true,
          isOnline: true,
          joinedAt: Date.now()
        }
      },
      gameState: null
    };

    await firebaseService.createRoom(roomId, roomData);
    console.log('✅ 遊戲房間創建成功:', roomId);

    this.currentRoomId = roomId;
    return roomId;
  }

  /**
   * 加入遊戲房間
   */
  async joinRoom(roomId) {
    const user = authService.getCurrentUser();
    if (!user) throw new Error('請先登入');

    const room = await firebaseService.getRoom(roomId);
    if (!room) throw new Error('房間不存在');

    const playerCount = room.players ? Object.keys(room.players).length : 0;
    if (playerCount >= room.maxPlayers) {
      throw new Error('房間已滿');
    }

    if (room.status === 'playing') {
      throw new Error('遊戲進行中，無法加入');
    }

    await firebaseService.joinRoom(roomId, {
      id: user.uid,
      name: user.displayName,
      isHost: false,
      isReady: false,
      isOnline: true,
      joinedAt: Date.now()
    });

    this.currentRoomId = roomId;
    console.log('✅ 成功加入房間:', roomId);
  }

  /**
   * 離開房間
   */
  async leaveRoom() {
    if (!this.currentRoomId) return;

    const user = authService.getCurrentUser();
    if (!user) return;

    await firebaseService.leaveRoom(this.currentRoomId, user.uid);

    // 清理監聽器
    if (this.gameStateListener) {
      this.gameStateListener();
      this.gameStateListener = null;
    }

    this.currentRoomId = null;
    console.log('✅ 已離開房間');
  }

  /**
   * 準備/取消準備
   */
  async toggleReady() {
    if (!this.currentRoomId) throw new Error('未在房間中');

    const user = authService.getCurrentUser();
    if (!user) throw new Error('請先登入');

    const room = await firebaseService.getRoom(this.currentRoomId);
    const player = room.players[user.uid];

    await firebaseService.updatePlayer(this.currentRoomId, user.uid, {
      isReady: !player.isReady
    });

    console.log(`✅ ${player.isReady ? '取消準備' : '已準備'}`);
  }

  /**
   * 開始遊戲（房主）
   */
  async startGame() {
    if (!this.currentRoomId) throw new Error('未在房間中');

    const user = authService.getCurrentUser();
    if (!user) throw new Error('請先登入');

    const room = await firebaseService.getRoom(this.currentRoomId);

    // 檢查是否為房主
    if (room.hostId !== user.uid) {
      throw new Error('只有房主可以開始遊戲');
    }

    // 檢查玩家數量
    const players = Object.values(room.players);
    if (players.length < 2) {
      throw new Error('至少需要 2 名玩家');
    }

    // 檢查所有玩家是否準備
    const allReady = players.every(p => p.isReady);
    if (!allReady) {
      throw new Error('所有玩家都必須準備');
    }

    // 初始化遊戲狀態
    const gameState = this.initializeGameState(players);

    // 更新房間狀態
    await firebaseService.updateRoom(this.currentRoomId, {
      status: 'playing',
      gameState: gameState,
      startedAt: Date.now()
    });

    console.log('✅ 遊戲開始！');
    return gameState;
  }

  /**
   * 初始化遊戲狀態
   */
  initializeGameState(players) {
    // 創建牌堆
    const deck = this.createDeck();
    const shuffledDeck = this.shuffleDeck(deck);

    // 移除一張牌（面朝下）
    const removedCard = shuffledDeck.pop();

    // 給每個玩家發一張牌
    const playerIds = players.map(p => p.id);
    const gamePlayers = {};

    playerIds.forEach(playerId => {
      const player = players.find(p => p.id === playerId);
      gamePlayers[playerId] = {
        id: playerId,
        name: player.name,
        hand: [shuffledDeck.pop()],
        isAlive: true,
        isProtected: false,
        score: 0,
        discardPile: []
      };
    });

    return {
      players: gamePlayers,
      deck: shuffledDeck,
      removedCard: removedCard,
      currentPlayerIndex: 0,
      currentPlayerIds: playerIds,
      round: 1,
      phase: 'draw', // draw, play, effect, end
      winner: null,
      log: [{
        type: 'game_start',
        message: '遊戲開始！',
        timestamp: Date.now()
      }]
    };
  }

  /**
   * 創建牌堆
   */
  createDeck() {
    const deck = [];

    // 根據 Love Letter 規則創建牌堆 (使用 CARD_DATA)
    Object.entries(CARD_DATA).forEach(([value, cardData]) => {
      const numValue = parseInt(value);
      for (let i = 0; i < cardData.count; i++) {
        deck.push({
          value: numValue,
          name: cardData.name,
          nameEn: cardData.nameEn
        });
      }
    });

    return deck;
  }

  /**
   * 洗牌
   */
  shuffleDeck(deck) {
    const shuffled = [...deck];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  /**
   * 抽牌
   */
  async drawCard() {
    if (!this.currentRoomId) throw new Error('未在房間中');

    const user = authService.getCurrentUser();
    if (!user) throw new Error('請先登入');

    const room = await firebaseService.getRoom(this.currentRoomId);
    const gameState = room.gameState;

    // 檢查是否為當前玩家
    const currentPlayerId = gameState.currentPlayerIds[gameState.currentPlayerIndex];
    if (currentPlayerId !== user.uid) {
      throw new Error('不是你的回合');
    }

    // 檢查遊戲階段
    if (gameState.phase !== 'draw') {
      throw new Error('當前無法抽牌');
    }

    // 檢查牌堆是否還有牌
    if (gameState.deck.length === 0) {
      // 本輪結束，比較手牌大小
      await this.endRound();
      return;
    }

    // 抽牌
    const drawnCard = gameState.deck.pop();
    gameState.players[user.uid].hand.push(drawnCard);
    gameState.phase = 'play';

    // 記錄日誌
    gameState.log.push({
      type: 'draw',
      playerId: user.uid,
      playerName: gameState.players[user.uid].name,
      message: `${gameState.players[user.uid].name} 抽了一張牌`,
      timestamp: Date.now()
    });

    // 更新遊戲狀態
    await firebaseService.updateGameState(this.currentRoomId, gameState);
    console.log('✅ 抽牌成功');
  }

  /**
   * 出牌
   */
  async playCard(cardIndex, targetPlayerId = null, guessedCard = null) {
    if (!this.currentRoomId) throw new Error('未在房間中');

    const user = authService.getCurrentUser();
    if (!user) throw new Error('請先登入');

    const room = await firebaseService.getRoom(this.currentRoomId);
    const gameState = room.gameState;

    // 檢查是否為當前玩家
    const currentPlayerId = gameState.currentPlayerIds[gameState.currentPlayerIndex];
    if (currentPlayerId !== user.uid) {
      throw new Error('不是你的回合');
    }

    // 檢查遊戲階段
    if (gameState.phase !== 'play') {
      throw new Error('當前無法出牌');
    }

    const player = gameState.players[user.uid];
    const playedCard = player.hand[cardIndex];

    // 移除手牌並加入棄牌堆
    player.hand.splice(cardIndex, 1);
    player.discardPile.push(playedCard);

    // 記錄日誌
    gameState.log.push({
      type: 'play',
      playerId: user.uid,
      playerName: player.name,
      card: playedCard,
      message: `${player.name} 打出了 ${playedCard.name}`,
      timestamp: Date.now()
    });

    // 執行卡牌效果
    await this.executeCardEffect(gameState, user.uid, playedCard, targetPlayerId, guessedCard);

    // 檢查是否有玩家獲勝
    const alivePlayers = Object.values(gameState.players).filter(p => p.isAlive);
    if (alivePlayers.length === 1) {
      // 只剩一人，該玩家獲勝
      await this.endRound(alivePlayers[0].id);
      return;
    }

    // 下一位玩家
    this.nextPlayer(gameState);

    // 更新遊戲狀態
    await firebaseService.updateGameState(this.currentRoomId, gameState);
    console.log('✅ 出牌成功');
  }

  /**
   * 執行卡牌效果
   */
  async executeCardEffect(gameState, playerId, card, targetPlayerId, guessedCard) {
    const player = gameState.players[playerId];
    const target = targetPlayerId ? gameState.players[targetPlayerId] : null;

    // 檢查目標是否被保護
    if (target && target.isProtected && card.value !== CARD_TYPES.PRINCE) {
      gameState.log.push({
        type: 'effect',
        message: `${target.name} 受到侍女保護，無法被指定為目標`,
        timestamp: Date.now()
      });
      return;
    }

    switch(card.value) {
      case CARD_TYPES.GUARD: // 1 - 衛兵
        if (target && guessedCard) {
          const correct = target.hand[0].value === guessedCard;
          if (correct) {
            target.isAlive = false;
            gameState.log.push({
              type: 'eliminate',
              message: `${player.name} 猜中了！${target.name} 被淘汰了！`,
              timestamp: Date.now()
            });
          } else {
            gameState.log.push({
              type: 'effect',
              message: `${player.name} 猜測失敗`,
              timestamp: Date.now()
            });
          }
        }
        break;

      case CARD_TYPES.PRIEST: // 2 - 牧師
        if (target) {
          gameState.log.push({
            type: 'effect',
            message: `${player.name} 查看了 ${target.name} 的手牌`,
            timestamp: Date.now()
          });
          // 可以在這裡添加私密訊息顯示給當前玩家
        }
        break;

      case CARD_TYPES.BARON: // 3 - 男爵
        if (target) {
          const playerCard = player.hand[0].value;
          const targetCard = target.hand[0].value;

          if (playerCard > targetCard) {
            target.isAlive = false;
            gameState.log.push({
              type: 'eliminate',
              message: `${player.name} (${CARD_DATA[playerCard].name}) vs ${target.name} (${CARD_DATA[targetCard].name})，${target.name} 被淘汰了！`,
              timestamp: Date.now()
            });
          } else if (targetCard > playerCard) {
            player.isAlive = false;
            gameState.log.push({
              type: 'eliminate',
              message: `${player.name} (${CARD_DATA[playerCard].name}) vs ${target.name} (${CARD_DATA[targetCard].name})，${player.name} 被淘汰了！`,
              timestamp: Date.now()
            });
          } else {
            gameState.log.push({
              type: 'effect',
              message: `${player.name} 和 ${target.name} 的牌相同，平手！`,
              timestamp: Date.now()
            });
          }
        }
        break;

      case CARD_TYPES.HANDMAID: // 4 - 侍女
        player.isProtected = true;
        gameState.log.push({
          type: 'effect',
          message: `${player.name} 受到侍女保護，直到下個回合開始`,
          timestamp: Date.now()
        });
        break;

      case CARD_TYPES.PRINCE: // 5 - 王子
        if (target) {
          const discardedCard = target.hand[0];
          target.discardPile.push(discardedCard);

          // 如果棄掉公主，玩家淘汰
          if (discardedCard.value === CARD_TYPES.PRINCESS) {
            target.isAlive = false;
            target.hand = [];
            gameState.log.push({
              type: 'eliminate',
              message: `${target.name} 棄掉了公主，被淘汰了！`,
              timestamp: Date.now()
            });
          } else {
            // 抽一張新牌
            let newCard;
            if (gameState.deck.length > 0) {
              newCard = gameState.deck.pop();
            } else if (gameState.removedCard) {
              newCard = gameState.removedCard;
              gameState.removedCard = null;
            }

            if (newCard) {
              target.hand = [newCard];
              gameState.log.push({
                type: 'effect',
                message: `${target.name} 棄掉了 ${discardedCard.name} 並抽了一張新牌`,
                timestamp: Date.now()
              });
            }
          }
        }
        break;

      case CARD_TYPES.KING: // 6 - 國王
        if (target) {
          const playerCard = player.hand[0];
          const targetCard = target.hand[0];

          player.hand = [targetCard];
          target.hand = [playerCard];

          gameState.log.push({
            type: 'effect',
            message: `${player.name} 和 ${target.name} 交換了手牌`,
            timestamp: Date.now()
          });
        }
        break;

      case CARD_TYPES.COUNTESS: // 7 - 伯爵夫人
        gameState.log.push({
          type: 'effect',
          message: `${player.name} 打出了伯爵夫人`,
          timestamp: Date.now()
        });
        // 伯爵夫人沒有特殊效果
        break;

      case CARD_TYPES.PRINCESS: // 8 - 公主
        // 打出公主會直接淘汰（這通常不會發生，因為打出前會檢查）
        player.isAlive = false;
        gameState.log.push({
          type: 'eliminate',
          message: `${player.name} 打出了公主，被淘汰了！`,
          timestamp: Date.now()
        });
        break;

      default:
        break;
    }
  }

  /**
   * 下一位玩家
   */
  nextPlayer(gameState) {
    let nextIndex = (gameState.currentPlayerIndex + 1) % gameState.currentPlayerIds.length;

    // 跳過已淘汰的玩家
    let attempts = 0;
    while (!gameState.players[gameState.currentPlayerIds[nextIndex]].isAlive && attempts < gameState.currentPlayerIds.length) {
      nextIndex = (nextIndex + 1) % gameState.currentPlayerIds.length;
      attempts++;
    }

    gameState.currentPlayerIndex = nextIndex;
    gameState.phase = 'draw';

    // 清除保護狀態
    Object.values(gameState.players).forEach(p => {
      p.isProtected = false;
    });
  }

  /**
   * 結束本輪
   */
  async endRound(winnerId = null) {
    if (!this.currentRoomId) throw new Error('未在房間中');

    const room = await firebaseService.getRoom(this.currentRoomId);
    const gameState = room.gameState;

    let roundWinner = winnerId;

    // 如果沒有指定勝者，比較存活玩家的手牌大小
    if (!roundWinner) {
      const alivePlayers = Object.values(gameState.players).filter(p => p.isAlive);

      if (alivePlayers.length === 0) {
        // 沒有存活玩家，本輪平手
        gameState.log.push({
          type: 'round_end',
          message: '本輪平手！',
          timestamp: Date.now()
        });
      } else if (alivePlayers.length === 1) {
        // 只有一人存活
        roundWinner = alivePlayers[0].id;
      } else {
        // 多人存活，比較手牌
        let maxValue = 0;
        let winners = [];

        alivePlayers.forEach(player => {
          const handValue = player.hand[0]?.value || 0;
          if (handValue > maxValue) {
            maxValue = handValue;
            winners = [player];
          } else if (handValue === maxValue) {
            winners.push(player);
          }
        });

        if (winners.length === 1) {
          roundWinner = winners[0].id;
        } else {
          // 比較棄牌堆總和
          let maxDiscard = 0;
          winners.forEach(player => {
            const discardSum = player.discardPile.reduce((sum, card) => sum + card.value, 0);
            if (discardSum > maxDiscard) {
              maxDiscard = discardSum;
              roundWinner = player.id;
            }
          });
        }
      }
    }

    // 更新勝者分數
    if (roundWinner) {
      gameState.players[roundWinner].score += 1;
      gameState.log.push({
        type: 'round_end',
        message: `${gameState.players[roundWinner].name} 贏得本輪！目前分數：${gameState.players[roundWinner].score}`,
        timestamp: Date.now()
      });

      // 檢查是否達到勝利條件（根據玩家數量）
      const playerCount = Object.keys(gameState.players).length;
      const winTokens = {
        2: 7,
        3: 5,
        4: 4
      }[playerCount] || 4;

      if (gameState.players[roundWinner].score >= winTokens) {
        // 遊戲結束
        gameState.winner = roundWinner;
        gameState.phase = 'end';
        gameState.log.push({
          type: 'game_end',
          message: `🎉 ${gameState.players[roundWinner].name} 贏得遊戲！`,
          timestamp: Date.now()
        });

        await firebaseService.updateRoom(this.currentRoomId, {
          status: 'finished',
          gameState: gameState,
          finishedAt: Date.now()
        });

        return;
      }
    }

    // 開始新一輪
    gameState.round += 1;

    // 重置玩家狀態
    Object.values(gameState.players).forEach(player => {
      player.isAlive = true;
      player.isProtected = false;
      player.hand = [];
      player.discardPile = [];
    });

    // 重新洗牌
    const deck = this.createDeck();
    const shuffledDeck = this.shuffleDeck(deck);

    // 移除一張牌
    gameState.removedCard = shuffledDeck.pop();

    // 發牌
    gameState.currentPlayerIds.forEach(playerId => {
      gameState.players[playerId].hand = [shuffledDeck.pop()];
    });

    gameState.deck = shuffledDeck;
    gameState.phase = 'draw';

    gameState.log.push({
      type: 'round_start',
      message: `第 ${gameState.round} 輪開始！`,
      timestamp: Date.now()
    });

    await firebaseService.updateGameState(this.currentRoomId, gameState);
    console.log('✅ 新一輪開始');
  }

  /**
   * 監聽遊戲狀態變化
   */
  onGameStateChange(callback) {
    if (!this.currentRoomId) {
      console.warn('⚠️ 未在房間中，無法監聽遊戲狀態');
      return;
    }

    this.gameStateListener = firebaseService.onGameStateChange(this.currentRoomId, callback);
    return this.gameStateListener;
  }
}

// 創建單例
const gameRoomService = new GameRoomService();

export default gameRoomService;
