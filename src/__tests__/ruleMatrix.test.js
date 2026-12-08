/**
 * L3 規則矩陣：規則書（Love Letter，AEG 2012 英文版）每條規則一列。
 * 每列的 rule 欄寫條文要點；與規則書不同處見 docs/ACCEPTANCE.md「與規則書的差異」。
 */
import { describe, expect, it } from 'vitest';
import { applyDraw, applyPlay } from '../services/onlinePlay';
import {
  createGameState, endTurn, finishRound, tokensToWin,
} from '../services/onlineRound';

const card = (value) => ({ value, name: String(value) });
const seat = (id, values = [], rest = {}) => ({
  id, name: id, hand: values.map(card), discardPile: [], isAlive: true, isProtected: false, score: 0, ...rest,
});
const table = (players, rest = {}) => ({
  players: Object.fromEntries(players.map((p) => [p.id, p])),
  currentPlayerIds: players.map((p) => p.id),
  currentPlayerIndex: 0, round: 1, phase: 'play', deck: [card(1), card(2)], log: [], faceUpCards: [],
  removedCard: card(4), winner: null, ...rest,
});
const fixed = () => 0;
const values = (cards) => cards.map((c) => c.value);
const play = (state, cardIndex, targetId = null, guess = null) => applyPlay(state, 'a', cardIndex, targetId, guess, fixed).state;

const MATRIX = [
  ['R1 準備：16 張牌，蓋掉 1 張；2 人局再公開移除 3 張；每人 1 張', () => {
    [2, 3, 4].forEach((n) => {
      const ids = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `p${i}` }));
      const s = createGameState(ids, fixed);
      expect(s.removedCard).not.toBeNull();
      expect(s.faceUpCards).toHaveLength(n === 2 ? 3 : 0);
      Object.values(s.players).forEach((p) => expect(p.hand).toHaveLength(1));
      expect(s.deck).toHaveLength(16 - 1 - (n === 2 ? 3 : 0) - n);
    });
  }],
  ['R2 回合：先抽 1 張再打 1 張', () => {
    const s = applyDraw(table([seat('a', [3]), seat('b', [2])], { phase: 'draw' }), 'a');
    expect(s.players.a.hand).toHaveLength(2);
    expect(() => applyDraw(s, 'a')).toThrow();
    expect(play(s, 0, 'b').players.a.hand).toHaveLength(1);
  }],
  ['R3 衛兵：猜中對手手牌（非衛兵）則淘汰', () => {
    expect(play(table([seat('a', [1, 2]), seat('b', [5]), seat('c', [3])]), 0, 'b', 5).players.b.isAlive).toBe(false);
    expect(play(table([seat('a', [1, 2]), seat('b', [5]), seat('c', [3])]), 0, 'b', 6).players.b.isAlive).toBe(true);
  }],
  ['R4 衛兵不能猜衛兵', () => {
    expect(() => play(table([seat('a', [1, 2]), seat('b', [1])]), 0, 'b', 1)).toThrow('不能猜衛兵');
  }],
  ['R5 牧師：私下看對手手牌', () => {
    const s = play(table([seat('a', [2, 3]), seat('b', [7])]), 0, 'b');
    expect(s.players.a.peek.card.value).toBe(7);
    expect(s.players.b.peek).toBeUndefined();
  }],
  ['R6 男爵：比手牌，小的淘汰；平手都不淘汰', () => {
    expect(play(table([seat('a', [3, 2]), seat('b', [5]), seat('c', [1])]), 0, 'b').players.a.isAlive).toBe(false);
    const tie = play(table([seat('a', [3, 4]), seat('b', [4]), seat('c', [1])]), 0, 'b');
    expect([tie.players.a.isAlive, tie.players.b.isAlive]).toEqual([true, true]);
  }],
  ['R7 侍女：到自己下一回合前不能被指定', () => {
    const s = play(table([seat('a', [4, 1]), seat('b', [2])]), 0);
    expect(s.players.a.isProtected).toBe(true);
    expect(() => applyPlay(s, 'b', 0, 'a', null)).toThrow();
    const back = applyDraw({ ...s, currentPlayerIndex: 0, phase: 'draw' }, 'a');
    expect(back.players.a.isProtected).toBe(false);
  }],
  ['R8 王子：指定玩家（可為自己）棄牌重抽', () => {
    const s = play(table([seat('a', [5, 3]), seat('b', [6])]), 0, 'b');
    expect(values(s.players.b.discardPile)).toEqual([6]);
    expect(s.players.b.hand).toHaveLength(1);
    const self = play(table([seat('a', [5, 3]), seat('b', [6])]), 0, 'a');
    expect(values(self.players.a.discardPile)).toEqual([5, 3]);
  }],
  ['R9 王子：牌堆空時抽開局蓋掉的那張', () => {
    const s = play(table([seat('a', [5, 3]), seat('b', [6]), seat('c', [2])], { deck: [card(1)] }), 0, 'b');
    expect(s.players.b.hand).toHaveLength(1);
    const empty = applyPlay(table([seat('a', [5, 3]), seat('b', [6])], { deck: [] }), 'a', 0, 'b', null, fixed).state;
    expect(empty.lastRound.reveals.find((r) => r.playerId === 'b').card.value).toBe(4);
  }],
  ['R10 王子逼對手棄公主，對手淘汰', () => {
    expect(play(table([seat('a', [5, 3]), seat('b', [8]), seat('c', [1])]), 0, 'b').players.b.isAlive).toBe(false);
  }],
  ['R11 國王：與對手交換手牌', () => {
    const s = play(table([seat('a', [6, 2]), seat('b', [8]), seat('c', [1])]), 0, 'b');
    expect([values(s.players.a.hand), values(s.players.b.hand)]).toEqual([[8], [2]]);
  }],
  ['R12 伯爵夫人：與國王或王子同手時必須打出；其他時候可自由打出', () => {
    expect(() => play(table([seat('a', [6, 7]), seat('b', [1])]), 0, 'b')).toThrow('必須打出伯爵夫人');
    expect(() => play(table([seat('a', [5, 7]), seat('b', [1])]), 0, 'b')).toThrow('必須打出伯爵夫人');
    expect(play(table([seat('a', [7, 2]), seat('b', [1]), seat('c', [3])]), 0).players.a.isAlive).toBe(true);
  }],
  ['R13 公主：打出或棄掉就淘汰', () => {
    expect(play(table([seat('a', [8, 2]), seat('b', [1]), seat('c', [3])]), 0).players.a.isAlive).toBe(false);
  }],
  ['R14 對手都受保護時，指定牌照打但無效果；王子只能指定自己', () => {
    const guarded = table([seat('a', [1, 3]), seat('b', [2], { isProtected: true }), seat('c', [3])]);
    expect(play({ ...guarded, players: { ...guarded.players, c: seat('c', [3], { isProtected: true }) } }, 0).players.a.discardPile).toHaveLength(1);
    expect(() => play(table([seat('a', [5, 3]), seat('b', [2], { isProtected: true })]), 0, 'b')).toThrow();
    expect(play(table([seat('a', [5, 3]), seat('b', [2], { isProtected: true })]), 0, 'a').players.a.hand).toHaveLength(1);
  }],
  ['R15 不能指定已淘汰的玩家', () => {
    expect(() => play(table([seat('a', [1, 2]), seat('b', [], { isAlive: false }), seat('c', [3])]), 0, 'b', 3)).toThrow();
  }],
  ['R16 淘汰時手牌面朝上棄掉', () => {
    const s = play(table([seat('a', [1, 2]), seat('b', [5]), seat('c', [3])]), 0, 'b', 5);
    expect(values(s.players.b.discardPile)).toEqual([5]);
    expect(s.players.b.hand).toEqual([]);
  }],
  ['R17 輪結束：只剩一人時該人得代幣', () => {
    const s = table([seat('a', [1]), seat('b', [], { isAlive: false })]);
    endTurn(s, fixed);
    expect(s.players.a.score).toBe(1);
  }],
  ['R18 輪結束：牌堆抽完比手牌，同點比棄牌總和', () => {
    const s = table([seat('a', [5], { discardPile: [card(1)] }), seat('b', [5], { discardPile: [card(3)] })], { deck: [] });
    endTurn(s, fixed);
    expect([s.players.a.score, s.players.b.score]).toEqual([0, 1]);
  }],
  ['R19 勝利代幣：2 人 7、3 人 5、4 人 4', () => {
    expect([2, 3, 4].map(tokensToWin)).toEqual([7, 5, 4]);
  }],
  ['R20 上一輪勝者先手', () => {
    const s = table([seat('a'), seat('b'), seat('c')]);
    finishRound(s, ['c'], fixed);
    expect(s.currentPlayerIds[s.currentPlayerIndex]).toBe('c');
  }],
];

describe('L3 規則矩陣（AEG 2012）', () => {
  it.each(MATRIX)('%s', (_, check) => check());
});
