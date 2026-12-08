import { describe, expect, it } from 'vitest';
import {
  advanceTurn, createDeck, createGameState, endTurn, finishRound, normalizeState,
  showdownWinners, shuffle, tokensToWin,
} from '../services/onlineRound';

const seeded = (seed = 1) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

const card = (value) => ({ value, name: String(value) });
const seat = (id, rest = {}) => ({
  id, name: id, hand: [], discardPile: [], isAlive: true, isProtected: false, score: 0, ...rest,
});
const table = (players, rest = {}) => ({
  players: Object.fromEntries(players.map((p) => [p.id, p])),
  currentPlayerIds: players.map((p) => p.id),
  currentPlayerIndex: 0, round: 1, phase: 'play', deck: [card(1)], log: [], faceUpCards: [],
  removedCard: card(2), winner: null, ...rest,
});

describe('createDeck / shuffle', () => {
  it('建立 2012 版 16 張牌', () => {
    const counts = createDeck().reduce((m, c) => ({ ...m, [c.value]: (m[c.value] ?? 0) + 1 }), {});
    expect(counts).toEqual({ 1: 5, 2: 2, 3: 2, 4: 2, 5: 2, 6: 1, 7: 1, 8: 1 });
  });

  it('洗牌不改動原陣列，且同一種子結果相同', () => {
    const deck = createDeck();
    const a = shuffle(deck, seeded(7));
    expect(shuffle(deck, seeded(7))).toEqual(a);
    expect(deck).toEqual(createDeck());
    expect(a).toHaveLength(16);
  });
});

describe('tokensToWin', () => {
  it('2/3/4 人分別需要 7/5/4 枚', () => {
    expect([2, 3, 4].map(tokensToWin)).toEqual([7, 5, 4]);
  });

  it('其他人數預設 4 枚', () => {
    expect(tokensToWin(5)).toBe(4);
  });
});

describe('normalizeState', () => {
  it('補回 RTDB 省略的空陣列與 null，且不改動輸入', () => {
    const raw = { players: { a: { id: 'a', isAlive: true } } };
    const state = normalizeState(raw);
    expect(state).toMatchObject({ deck: [], log: [], faceUpCards: [], removedCard: null, currentPlayerIds: ['a'] });
    expect(state.players.a).toMatchObject({ hand: [], discardPile: [], score: 0, isProtected: false });
    expect(raw.players.a.hand).toBeUndefined();
  });
});

describe('createGameState', () => {
  it('2 人局：1 張蓋牌移除、3 張公開移除、各發 1 張、剩 10 張', () => {
    const state = createGameState([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], seeded(3));
    expect(state.removedCard).toBeTruthy();
    expect(state.faceUpCards).toHaveLength(3);
    expect(state.players.a.hand).toHaveLength(1);
    expect(state.players.b.hand).toHaveLength(1);
    expect(state.deck).toHaveLength(10);
    expect(state).toMatchObject({ phase: 'draw', round: 1, currentPlayerIndex: 0 });
  });

  it('3 人局沒有公開移除', () => {
    const state = createGameState(['a', 'b', 'c'].map((id) => ({ id, name: id })), seeded(3));
    expect(state.faceUpCards).toEqual([]);
    expect(state.deck).toHaveLength(12);
  });
});

describe('advanceTurn', () => {
  it('跳過已淘汰玩家並回到抽牌階段', () => {
    const state = table([seat('a'), seat('b', { isAlive: false }), seat('c')]);
    advanceTurn(state);
    expect(state.currentPlayerIndex).toBe(2);
    expect(state.phase).toBe('draw');
  });
});

describe('showdownWinners', () => {
  it('手牌大者勝', () => {
    const state = table([seat('a', { hand: [card(3)] }), seat('b', { hand: [card(5)] })]);
    expect(showdownWinners(state)).toEqual(['b']);
  });

  it('手牌同點比棄牌總和', () => {
    const state = table([
      seat('a', { hand: [card(5)], discardPile: [card(4)] }),
      seat('b', { hand: [card(5)], discardPile: [card(1), card(1)] }),
    ]);
    expect(showdownWinners(state)).toEqual(['a']);
  });

  it('兩項都同分時全部列為勝者', () => {
    const state = table([seat('a', { hand: [card(5)] }), seat('b', { hand: [card(5)] })]);
    expect(showdownWinners(state)).toEqual(['a', 'b']);
  });
});

describe('finishRound / endTurn', () => {
  it('勝者得代幣，由勝者先手開下一輪', () => {
    const state = table([seat('a'), seat('b')]);
    expect(finishRound(state, ['b'], seeded(5))).toBe(false);
    expect(state.players.b.score).toBe(1);
    expect(state.round).toBe(2);
    expect(state.currentPlayerIndex).toBe(1);
  });

  it('達到代幣數時整場結束', () => {
    const state = table([seat('a', { score: 6 }), seat('b')]);
    expect(finishRound(state, ['a'])).toBe(true);
    expect(state).toMatchObject({ winner: 'a', phase: 'end' });
  });

  it('整場結束的紀錄所有人都看得到，不帶慶祝符號', () => {
    const state = table([seat('a', { score: 6 }), seat('b')]);
    finishRound(state, ['a']);
    const end = state.log.find((entry) => entry.type === 'game_end');
    expect(end.message).toBe(`${state.players.a.name} 贏得遊戲！`);
  });

  it('牌堆空時比牌結算', () => {
    const state = table([seat('a', { hand: [card(8)] }), seat('b', { hand: [card(2)] })], { deck: [] });
    expect(endTurn(state, seeded(2))).toBe(false);
    expect(state.players.a.score).toBe(1);
  });

  it('只剩一人時該玩家勝', () => {
    const state = table([seat('a', { isAlive: false }), seat('b', { hand: [card(1)] })]);
    endTurn(state, seeded(2));
    expect(state.players.b.score).toBe(1);
  });

  it('其他情況換下一位', () => {
    const state = table([seat('a', { hand: [card(1)] }), seat('b', { hand: [card(2)] })]);
    expect(endTurn(state)).toBe(false);
    expect(state.currentPlayerIndex).toBe(1);
  });
});

describe('finishRound 的 lastRound 結算紀錄', () => {
  it('比牌時揭示存活者手牌、棄牌總和與移除牌', () => {
    const state = table([
      seat('a', { hand: [card(5)], discardPile: [card(1), card(4)] }),
      seat('b', { hand: [card(5)], discardPile: [card(2)] }),
      seat('c', { isAlive: false, discardPile: [card(3)] }),
    ], { deck: [], round: 3 });
    endTurn(state, seeded(3));
    expect(state.lastRound).toEqual({
      round: 3,
      reason: 'showdown',
      winnerIds: ['a'],
      reveals: [
        { playerId: 'a', name: 'a', card: card(5), discardTotal: 5 },
        { playerId: 'b', name: 'b', card: card(5), discardTotal: 2 },
      ],
      removedCard: card(2),
    });
  });

  it('只剩一人時不揭示勝者手牌', () => {
    const state = table([seat('a', { isAlive: false }), seat('b', { hand: [card(1)] })]);
    endTurn(state, seeded(2));
    expect(state.lastRound).toMatchObject({ round: 1, reason: 'last-standing', winnerIds: ['b'], reveals: [] });
  });

  it('整場結束時也留下最後一輪紀錄', () => {
    const state = table([seat('a', { score: 6, hand: [card(8)] }), seat('b', { hand: [card(1)] })], { deck: [] });
    expect(endTurn(state)).toBe(true);
    expect(state.lastRound.winnerIds).toEqual(['a']);
  });
});
