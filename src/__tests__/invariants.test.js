import { describe, expect, it } from 'vitest';
import { CARD_DATA } from '../game/constants';
import { randomBot, smartBot } from '../services/bots';
import { currentPlayerId } from '../services/onlineRound';
import { playGame } from '../services/selfPlay';
import { splitRoom } from '../services/onlineTable';

const seeded = (seed) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

const FULL_DECK = Object.fromEntries(Object.entries(CARD_DATA).map(([v, d]) => [v, d.count]));

function cardCounts(state) {
  const cards = [
    ...state.deck,
    ...state.faceUpCards,
    ...(state.removedCard ? [state.removedCard] : []),
    ...Object.values(state.players).flatMap((p) => [...p.hand, ...p.discardPile]),
  ];
  return cards.reduce((m, c) => ({ ...m, [c.value]: (m[c.value] ?? 0) + 1 }), {});
}

function checkStep(prev, next, violations) {
  const state = next.gameState;
  const fail = (rule) => violations.push({ rule, round: state.round, phase: state.phase });
  if (JSON.stringify(cardCounts(state)) !== JSON.stringify(FULL_DECK)) fail('16 張牌守恆');

  const players = Object.values(state.players);
  if (state.phase !== 'end') {
    const current = state.players[currentPlayerId(state)];
    if (!current?.isAlive) fail('當前玩家必須存活');
    players.forEach((p) => {
      const expected = !p.isAlive ? 0 : (p.id === current.id && state.phase === 'play' ? 2 : 1);
      if (p.hand.length !== expected) fail('手牌張數');
    });
  }
  players.forEach((p) => {
    if (p.score < prev.gameState.players[p.id].score) fail('代幣只增不減');
    if (!p.isAlive && p.isProtected) fail('淘汰者不受保護');
  });

  const pub = splitRoom(next).public.gameState;
  if ('deck' in pub || 'removedCard' in pub) fail('公開資料不含牌堆與移除牌');
  if (Object.values(pub.players).some((p) => 'hand' in p || 'peek' in p)) fail('公開資料不含手牌');
}

function selfPlay(games, botFor) {
  const violations = [];
  let rounds = 0;
  for (let g = 0; g < games; g += 1) {
    const playerCount = 2 + (g % 3);
    const random = seeded(1000 + g);
    const result = playGame({
      playerCount,
      bots: Array.from({ length: playerCount }, (_, i) => botFor(i)),
      random,
      onStep: (prev, next) => checkStep(prev, next, violations),
    });
    const tokens = Object.values(result.room.gameState.players).reduce((s, p) => s + p.score, 0);
    const awarded = result.rounds.reduce((s, r) => s + r.winners.length, 0);
    if (tokens !== awarded) violations.push({ rule: '代幣總數 = 各輪勝者數總和', game: g });
    if (result.room.gameState.players[result.winner].score < { 2: 7, 3: 5, 4: 4 }[playerCount]) {
      violations.push({ rule: '冠軍代幣達標', game: g });
    }
    rounds += result.rounds.length;
  }
  return { violations, rounds };
}

describe('L1 不變量：固定種子自我對戰', () => {
  it('隨機玩家 300 場（2／3／4 人輪替）每一步都守住不變量', () => {
    const { violations, rounds } = selfPlay(300, () => randomBot);
    expect(violations).toEqual([]);
    expect(rounds).toBeGreaterThan(1500);
  });

  it('記牌玩家對隨機玩家 150 場每一步都守住不變量', () => {
    const { violations } = selfPlay(150, (i) => (i === 0 ? smartBot : randomBot));
    expect(violations).toEqual([]);
  });
});
