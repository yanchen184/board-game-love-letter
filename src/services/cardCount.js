/**
 * 記牌：從玩家視角算出每種牌還有幾張沒現身。
 */

import { CARD_DATA } from '../game/constants';

/**
 * 還沒現身的牌：總數扣掉公開移除、所有棄牌與自己的手牌
 * @param {Object} view - 玩家視角牌局（faceUpCards、players[].discardPile）
 * @param {string} [uid] - 自己的玩家 ID；觀戰者不扣手牌
 * @returns {Object<string, number>} 牌值 → 未現身張數
 */
export function unseenCounts(view, uid) {
  const counts = Object.fromEntries(Object.entries(CARD_DATA).map(([v, d]) => [v, d.count]));
  const seen = [
    ...(view.faceUpCards ?? []),
    ...Object.values(view.players).flatMap((p) => p.discardPile ?? []),
    ...(view.players[uid]?.hand ?? []),
  ];
  seen.forEach((c) => { counts[c.value] -= 1; });
  return counts;
}
