/**
 * 線上牌局的抽牌、出牌與離座（純函式，不碰 Firebase）
 * 每個函式都先複製牌局、驗證合法後才修改，驗證失敗時拋出錯誤且不留下半套狀態。
 */

import { CARD_DATA, CARD_TYPES } from '../game/constants';
import {
  addLog, advanceTurn, alivePlayerIds, currentPlayerId, eliminate, endTurn,
  finishRound, normalizeState, showdownWinners,
} from './onlineRound';

function assertTurn(state, playerId, phase) {
  if (state.phase === 'end') throw new Error('遊戲已結束');
  if (currentPlayerId(state) !== playerId) throw new Error('不是你的回合');
  if (state.phase !== phase) throw new Error(phase === 'draw' ? '當前無法抽牌' : '當前無法出牌');
}

/**
 * 可被指定的玩家：存活且沒有侍女保護；王子可以指定自己
 * @returns {string[]} 玩家 ID
 */
export function validTargets(state, playerId, cardValue) {
  const others = alivePlayerIds(state)
    .filter((id) => id !== playerId && !state.players[id].isProtected);
  return cardValue === CARD_TYPES.PRINCE ? [...others, playerId] : others;
}

/**
 * 回合開始：解除自己的侍女保護並抽一張牌
 * @returns {Object} 新牌局
 */
export function applyDraw(gameState, playerId) {
  const state = normalizeState(gameState);
  assertTurn(state, playerId, 'draw');
  if (state.deck.length === 0) throw new Error('牌堆已空');
  const player = state.players[playerId];
  // Reason: 侍女保護持續到自己的下一回合開始
  player.isProtected = false;
  delete player.peek;
  player.hand = [...player.hand, state.deck.pop()];
  state.phase = 'play';
  addLog(state, 'draw', `${player.name} 抽了一張牌`, { playerId });
  return state;
}

function validatePlay(state, playerId, card, otherCard, targetId, guess) {
  const forcedCountess = otherCard?.value === CARD_TYPES.COUNTESS
    && [CARD_TYPES.KING, CARD_TYPES.PRINCE].includes(card.value);
  if (forcedCountess) throw new Error('持有伯爵夫人與國王或王子時，必須打出伯爵夫人');
  if (!CARD_DATA[card.value].requiresTarget) return null;

  const targets = validTargets(state, playerId, card.value);
  if (!targetId) {
    if (targets.length > 0) throw new Error('請選擇目標玩家');
    return null;
  }
  if (!targets.includes(targetId)) throw new Error('不能指定這位玩家');
  if (card.value === CARD_TYPES.GUARD) {
    const isValidGuess = Number.isInteger(guess) && guess >= 2 && guess <= 8;
    if (!isValidGuess) throw new Error('衛兵要猜 2 到 8 的牌，不能猜衛兵');
  }
  return targetId;
}

function princeDiscard(state, target) {
  const [discarded] = target.hand;
  target.hand = [];
  target.discardPile = [...target.discardPile, discarded];
  if (discarded.value === CARD_TYPES.PRINCESS) {
    eliminate(state, target.id, `${target.name} 棄掉了公主，被淘汰了！`);
    return;
  }
  // Reason: 牌堆空了時改抽開局移除的那張牌
  let next;
  if (state.deck.length > 0) {
    next = state.deck.pop();
  } else {
    next = state.removedCard;
    state.removedCard = null;
  }
  target.hand = [next];
  addLog(state, 'effect', `${target.name} 棄掉了 ${discarded.name} 並重抽一張牌`);
}

function resolveEffect(state, player, card, target, guess) {
  const value = card.value;
  if (value === CARD_TYPES.HANDMAID) {
    player.isProtected = true;
    addLog(state, 'effect', `${player.name} 受到侍女保護，直到自己的下一回合`);
  } else if (value === CARD_TYPES.PRINCESS) {
    eliminate(state, player.id, `${player.name} 棄掉了公主，被淘汰了！`);
  } else if (!target) {
    if (CARD_DATA[value].requiresTarget) addLog(state, 'effect', '沒有可指定的玩家，效果不發生');
  } else if (value === CARD_TYPES.GUARD) {
    const hit = target.hand[0].value === guess;
    const guessName = CARD_DATA[guess].name;
    if (hit) eliminate(state, target.id, `${player.name} 猜中 ${guessName}！${target.name} 被淘汰了！`);
    else addLog(state, 'effect', `${player.name} 猜 ${target.name} 是 ${guessName}，猜錯了`);
  } else if (value === CARD_TYPES.PRIEST) {
    player.peek = { targetId: target.id, targetName: target.name, card: target.hand[0] };
    addLog(state, 'effect', `${player.name} 查看了 ${target.name} 的手牌`);
  } else if (value === CARD_TYPES.BARON) {
    const mine = player.hand[0].value;
    const theirs = target.hand[0].value;
    if (mine === theirs) addLog(state, 'effect', `${player.name} 和 ${target.name} 比牌平手`);
    else {
      const loser = mine < theirs ? player : target;
      eliminate(state, loser.id, `${player.name} 和 ${target.name} 比牌，${loser.name} 被淘汰了！`);
    }
  } else if (value === CARD_TYPES.PRINCE) {
    princeDiscard(state, target);
  } else if (value === CARD_TYPES.KING) {
    [player.hand, target.hand] = [target.hand, player.hand];
    addLog(state, 'effect', `${player.name} 和 ${target.name} 交換了手牌`);
  }
}

/**
 * 出牌並結算效果；本輪或整場結束時一併結算
 * @param {Object} gameState - 目前牌局
 * @param {string} playerId - 出牌玩家
 * @param {number} cardIndex - 手牌位置
 * @param {string|null} targetId - 目標玩家
 * @param {number|null} guess - 衛兵猜的牌值
 * @returns {{state: Object, gameOver: boolean}}
 */
export function applyPlay(gameState, playerId, cardIndex, targetId = null, guess = null, random = Math.random) {
  const state = normalizeState(gameState);
  assertTurn(state, playerId, 'play');
  const player = state.players[playerId];
  const card = player.hand[cardIndex];
  if (!card) throw new Error('沒有這張牌');
  const otherCard = player.hand[1 - cardIndex];
  const target = validatePlay(state, playerId, card, otherCard, targetId, guess);

  player.hand = player.hand.filter((_, i) => i !== cardIndex);
  player.discardPile = [...player.discardPile, card];
  addLog(state, 'play', `${player.name} 打出了 ${card.name}`, { playerId, card, targetId: target });
  resolveEffect(state, player, card, target && state.players[target], guess);
  return { state, gameOver: endTurn(state, random) };
}

/**
 * 玩家在牌局中離座：移出出牌順序，輪到他就換人，剩一人時結算
 * @returns {{state: Object, gameOver: boolean}}
 */
export function applyLeave(gameState, playerId, random = Math.random) {
  const state = normalizeState(gameState);
  if (!state.players[playerId] || state.phase === 'end') return { state, gameOver: false };
  const wasCurrent = currentPlayerId(state) === playerId;
  const leaver = state.players[playerId];
  const index = state.currentPlayerIds.indexOf(playerId);
  state.currentPlayerIds = state.currentPlayerIds.filter((id) => id !== playerId);
  delete state.players[playerId];
  if (index < state.currentPlayerIndex) {
    state.currentPlayerIndex = (state.currentPlayerIndex - 1 + state.currentPlayerIds.length)
      % state.currentPlayerIds.length;
  }
  addLog(state, 'leave', `${leaver.name} 離開了牌局`, { playerId });

  const alive = alivePlayerIds(state);
  if (state.currentPlayerIds.length < 2) {
    state.winner = state.currentPlayerIds[0] ?? null;
    state.phase = 'end';
    if (state.winner) addLog(state, 'game_end', `🎉 ${state.players[state.winner].name} 贏得遊戲！`);
    return { state, gameOver: true };
  }
  if (alive.length <= 1) return { state, gameOver: finishRound(state, alive, random) };
  // Reason: 牌堆已空時輪到者一離座，本輪就沒有人能再抽牌，照牌堆抽完的規則比牌
  if (wasCurrent && state.deck.length === 0) {
    return { state, gameOver: finishRound(state, showdownWinners(state), random) };
  }
  if (wasCurrent) {
    // Reason: 移除後 currentPlayerIndex 指向原本的下一位，先退一格再交給 advanceTurn
    state.currentPlayerIndex = (state.currentPlayerIndex - 1 + state.currentPlayerIds.length)
      % state.currentPlayerIds.length;
    advanceTurn(state);
  }
  return { state, gameOver: false };
}
