/**
 * 自我對戰用的電腦玩家（純函式）。
 * 輸入是玩家視角的牌局（只有自己的手牌與牧師看到的牌，見 onlineTable.viewRoom），
 * 輸出是 { cardIndex, targetId, guess }。
 */

import { CARD_DATA, CARD_TYPES } from '../game/constants';
import { validTargets } from './onlinePlay';

const GUESSABLE = [2, 3, 4, 5, 6, 7, 8];

/**
 * 列出所有合法出牌（伯爵夫人強制規則、目標、衛兵猜測都已套用）
 * @param {Object} view - 玩家視角牌局
 * @param {string} uid - 出牌玩家
 * @returns {Array<{cardIndex: number, targetId: string|null, guess: number|null}>}
 */
export function legalMoves(view, uid) {
  const hand = view.players[uid].hand;
  const values = hand.map((c) => c.value);
  const mustCountess = values.includes(CARD_TYPES.COUNTESS)
    && (values.includes(CARD_TYPES.KING) || values.includes(CARD_TYPES.PRINCE));
  return hand.flatMap((card, cardIndex) => {
    if (mustCountess && card.value !== CARD_TYPES.COUNTESS) return [];
    if (!CARD_DATA[card.value].requiresTarget) return [{ cardIndex, targetId: null, guess: null }];
    const targets = validTargets(view, uid, card.value);
    if (targets.length === 0) return [{ cardIndex, targetId: null, guess: null }];
    return targets.flatMap((targetId) => (card.value === CARD_TYPES.GUARD
      ? GUESSABLE.map((guess) => ({ cardIndex, targetId, guess }))
      : [{ cardIndex, targetId, guess: null }]));
  });
}

/** 隨機玩家：在合法出牌中均勻挑一個 */
export function randomBot(view, uid, random = Math.random) {
  const moves = legalMoves(view, uid);
  return moves[Math.floor(random() * moves.length)];
}

/** 還沒現身的牌：總數扣掉公開移除、所有棄牌與自己的手牌 */
export function unseenCounts(view, uid) {
  const counts = Object.fromEntries(Object.entries(CARD_DATA).map(([v, d]) => [v, d.count]));
  const seen = [
    ...view.faceUpCards,
    ...Object.values(view.players).flatMap((p) => p.discardPile),
    ...view.players[uid].hand,
  ];
  seen.forEach((c) => { counts[c.value] -= 1; });
  return counts;
}

function bestGuess(view, uid, targetId) {
  const peek = view.players[uid].peek;
  if (peek?.targetId === targetId && peek.card.value !== CARD_TYPES.GUARD) return peek.card.value;
  const counts = unseenCounts(view, uid);
  // Reason: 張數相同時猜點數大的，大牌留在手上的機率較高
  return GUESSABLE.reduce((best, v) => (counts[v] >= counts[best] ? v : best), 2);
}

function knownCard(view, uid, targetId) {
  const peek = view.players[uid].peek;
  return peek?.targetId === targetId ? peek.card.value : null;
}

function moveScore(view, uid, move) {
  const hand = view.players[uid].hand;
  const card = hand[move.cardIndex];
  const kept = hand[1 - move.cardIndex];
  const known = move.targetId ? knownCard(view, uid, move.targetId) : null;
  switch (card.value) {
    case CARD_TYPES.PRINCESS: return -100;
    case CARD_TYPES.GUARD: return known && known !== CARD_TYPES.GUARD ? 50 : 6;
    case CARD_TYPES.PRIEST: return 5;
    case CARD_TYPES.BARON: {
      if (!move.targetId) return 4;
      if (known) return kept.value > known ? 40 : -40;
      return kept.value >= 5 ? 7 : -10;
    }
    case CARD_TYPES.HANDMAID: return 6;
    case CARD_TYPES.PRINCE: {
      if (move.targetId === uid) return kept.value <= 2 ? 1 : -30;
      return known === CARD_TYPES.PRINCESS ? 60 : 3;
    }
    case CARD_TYPES.KING: return kept.value <= 3 ? 2 : -20;
    case CARD_TYPES.COUNTESS: return kept.value === CARD_TYPES.PRINCESS ? 8 : 2;
    default: return 0;
  }
}

/**
 * 記牌玩家：用牧師看過的牌、場上已現身的牌推理；保留大牌、不送公主
 * @param {Object} view - 玩家視角牌局
 * @param {string} uid - 出牌玩家
 * @param {Function} random - 同分時打破平手
 */
export function smartBot(view, uid, random = Math.random) {
  const moves = legalMoves(view, uid).map((m) => (m.guess === null ? m : { ...m, guess: bestGuess(view, uid, m.targetId) }));
  const unique = [...new Map(moves.map((m) => [`${m.cardIndex}|${m.targetId}|${m.guess}`, m])).values()];
  const scored = unique.map((m) => ({ m, score: moveScore(view, uid, m) + random() * 0.5 }));
  return scored.reduce((best, x) => (x.score > best.score ? x : best)).m;
}
