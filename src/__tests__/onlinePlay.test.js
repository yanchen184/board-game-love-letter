import { describe, expect, it } from 'vitest';
import { applyDraw, applyLeave, applyPlay, validTargets } from '../services/onlinePlay';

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

describe('validTargets', () => {
  it('排除自己、已淘汰與受保護者', () => {
    const state = table([seat('a'), seat('b', [], { isProtected: true }), seat('c', [], { isAlive: false }), seat('d')]);
    expect(validTargets(state, 'a', 1)).toEqual(['d']);
  });

  it('王子可以指定自己', () => {
    const state = table([seat('a'), seat('b', [], { isProtected: true })]);
    expect(validTargets(state, 'a', 5)).toEqual(['a']);
  });
});

describe('applyDraw', () => {
  it('抽牌並解除侍女保護與查看紀錄', () => {
    const before = table([seat('a', [3], { isProtected: true, peek: {} }), seat('b', [2])], { phase: 'draw' });
    const state = applyDraw(before, 'a');
    expect(state.players.a.hand.map((c) => c.value)).toEqual([3, 2]);
    expect(state.players.a.isProtected).toBe(false);
    expect(state.players.a.peek).toBeUndefined();
    expect(state.phase).toBe('play');
    expect(before.players.a.hand).toHaveLength(1);
  });

  it('不是自己的回合或階段不對時拒絕', () => {
    const state = table([seat('a', [3]), seat('b', [2])], { phase: 'draw' });
    expect(() => applyDraw(state, 'b')).toThrow('不是你的回合');
    expect(() => applyDraw({ ...state, phase: 'play' }, 'a')).toThrow('當前無法抽牌');
    expect(() => applyDraw({ ...state, phase: 'end' }, 'a')).toThrow('遊戲已結束');
  });

  it('牌堆空了時拒絕抽牌', () => {
    const state = table([seat('a', [3]), seat('b', [2])], { phase: 'draw', deck: [] });
    expect(() => applyDraw(state, 'a')).toThrow('牌堆已空');
  });
});

describe('applyPlay 驗證', () => {
  it('持伯爵夫人與國王或王子時必須打出伯爵夫人', () => {
    expect(() => applyPlay(table([seat('a', [6, 7]), seat('b', [1])]), 'a', 0, 'b')).toThrow('伯爵夫人');
    expect(() => applyPlay(table([seat('a', [7, 5]), seat('b', [1])]), 'a', 1, 'b')).toThrow('伯爵夫人');
  });

  it('衛兵不能猜衛兵，有目標時必須指定', () => {
    const state = table([seat('a', [1, 4]), seat('b', [3])]);
    expect(() => applyPlay(state, 'a', 0, 'b', 1)).toThrow('不能猜衛兵');
    expect(() => applyPlay(state, 'a', 0, null)).toThrow('請選擇目標');
    expect(() => applyPlay(state, 'a', 5, 'b', 3)).toThrow('沒有這張牌');
  });

  it('不能指定受保護的玩家；沒有可指定的人時效果不發生', () => {
    const state = table([seat('a', [3, 4]), seat('b', [8], { isProtected: true })]);
    expect(() => applyPlay(state, 'a', 0, 'b')).toThrow('不能指定');
    const { state: next } = applyPlay(state, 'a', 0, null);
    expect(next.players.b.isAlive).toBe(true);
    expect(next.log.at(-1).message).toBe('沒有可指定的玩家，效果不發生');
  });
});

describe('applyPlay 效果', () => {
  it('衛兵猜中淘汰對手並結算本輪', () => {
    const { state } = applyPlay(table([seat('a', [1, 4]), seat('b', [3])]), 'a', 0, 'b', 3, fixed);
    expect(state.players.a.score).toBe(1);
    expect(state.round).toBe(2);
  });

  it('衛兵猜錯不淘汰', () => {
    const { state } = applyPlay(table([seat('a', [1, 4]), seat('b', [3])]), 'a', 0, 'b', 5);
    expect(state.players.b.isAlive).toBe(true);
    expect(state.currentPlayerIndex).toBe(1);
  });

  it('牧師記錄看到的牌', () => {
    const { state } = applyPlay(table([seat('a', [2, 4]), seat('b', [6])]), 'a', 0, 'b');
    expect(state.players.a.peek).toMatchObject({ targetId: 'b', card: { value: 6 } });
  });

  it('男爵點小者淘汰，平手都留下', () => {
    const lose = applyPlay(table([seat('a', [3, 2]), seat('b', [5]), seat('c', [1])]), 'a', 0, 'b').state;
    expect(lose.players.a.isAlive).toBe(false);
    const tie = applyPlay(table([seat('a', [3, 5]), seat('b', [5])]), 'a', 0, 'b').state;
    expect(tie.players.a.isAlive && tie.players.b.isAlive).toBe(true);
  });

  it('侍女給予保護', () => {
    const { state } = applyPlay(table([seat('a', [4, 1]), seat('b', [2])]), 'a', 0);
    expect(state.players.a.isProtected).toBe(true);
  });

  it('王子讓目標棄牌重抽；棄掉公主即淘汰', () => {
    const redraw = applyPlay(table([seat('a', [5, 1]), seat('b', [3]), seat('c', [1])]), 'a', 0, 'b').state;
    expect(redraw.players.b.hand.map((c) => c.value)).toEqual([2]);
    const princess = applyPlay(table([seat('a', [5, 1]), seat('b', [8]), seat('c', [1])]), 'a', 0, 'b').state;
    expect(princess.players.b.isAlive).toBe(false);
  });

  it('牌堆空時王子的目標抽開局移除的牌', () => {
    const state = table([seat('a', [5, 1]), seat('b', [3]), seat('c', [1])], { deck: [] });
    const next = applyPlay(state, 'a', 0, 'b', null, fixed).state;
    expect(next.log.some((e) => e.message === 'b 棄掉了 3 並重抽一張牌')).toBe(true);
    // Reason: 重抽到移除的 4 後牌堆已空，比牌由 b 勝出
    expect(next.roundWinners).toEqual(['b']);
  });

  it('國王交換手牌', () => {
    const { state } = applyPlay(table([seat('a', [6, 2]), seat('b', [8])]), 'a', 0, 'b');
    expect(state.players.a.hand[0].value).toBe(8);
    expect(state.players.b.hand[0].value).toBe(2);
  });

  it('打出公主自己淘汰', () => {
    const { state } = applyPlay(table([seat('a', [8, 1]), seat('b', [2]), seat('c', [3])]), 'a', 0);
    expect(state.players.a.isAlive).toBe(false);
  });
});

describe('applyLeave', () => {
  it('剩一人時該玩家贏得整場', () => {
    const { state, gameOver } = applyLeave(table([seat('a', [1]), seat('b', [2])]), 'a');
    expect(gameOver).toBe(true);
    expect(state).toMatchObject({ winner: 'b', phase: 'end' });
  });

  it('輪到離座者時換下一位', () => {
    const { state } = applyLeave(table([seat('a', [1]), seat('b', [2]), seat('c', [3])]), 'a');
    expect(state.currentPlayerIds).toEqual(['b', 'c']);
    expect(state.players[state.currentPlayerIds[state.currentPlayerIndex]].id).toBe('b');
  });

  it('不在牌局中的玩家離座不改變牌局', () => {
    const { gameOver } = applyLeave(table([seat('a'), seat('b')]), 'x');
    expect(gameOver).toBe(false);
  });

  it('牌堆已空時輪到者離座，剩下的人比牌結算本輪', () => {
    const before = table([seat('a', [1, 2]), seat('b', [3]), seat('c', [5])], { deck: [] });
    const { state, gameOver } = applyLeave(before, 'a', fixed);
    expect(gameOver).toBe(false);
    expect(state.players.c.score).toBe(1);
    expect(state.round).toBe(2);
  });

  it('牌堆已空時非輪到者離座，輪到者照常出牌', () => {
    const before = table([seat('a', [1, 2]), seat('b', [3]), seat('c', [5])], { deck: [] });
    const { state } = applyLeave(before, 'b', fixed);
    expect([state.round, state.phase, state.currentPlayerIds[state.currentPlayerIndex]]).toEqual([1, 'play', 'a']);
  });
});
