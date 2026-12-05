import { describe, expect, it } from 'vitest';
import { GameState } from '../../src/game/GameState.js';
import { Player } from '../../src/game/Player.js';
import { determineRoundWinner } from '../../src/game/rules.js';

/** 建立牌局並指定手牌與牌堆；牌堆最後一張最先被抽 */
function setup(hands, deck) {
  const players = hands.map((hand, i) => Object.assign(new Player(`p${i}`, `P${i}`), { hand: [...hand] }));
  const game = new GameState(players);
  game.deck.cards = [...deck];
  return { game, players };
}

describe('rules-engine', () => {
  it('ENG-1 三人開局移除 1 張並各發 1 張，共 16 張', () => {
    const { game, players } = setup([[], [], []], []);
    game.startNewRound();
    expect(game.removedCards).toHaveLength(1);
    expect(players.map((p) => p.hand.length)).toEqual([1, 1, 1]);
    expect(game.deck.size).toBe(12);
  });

  it.each([5, 6])('ENG-2 伯爵夫人與 %i 同時在手時只能打伯爵夫人', (other) => {
    const { game, players } = setup([[7], [2]], [1, other]);
    expect(() => game.takeTurn({ cardValue: other, target: players[1] })).toThrow('Must discard Countess');
  });

  it('ENG-3 衛兵不能猜衛兵', () => {
    const { game, players } = setup([[1], [1]], [2, 3]);
    expect(() => game.takeTurn({ cardValue: 1, target: players[1], guessValue: 1 })).toThrow('Cannot guess Guard');
  });

  it('ENG-4 侍女保護持續到自己的下一回合開始', () => {
    const { game, players } = setup([[4], [1]], [2, 3]);
    game.takeTurn({ cardValue: 4 });
    expect(players[0].protected).toBe(true);
    game.nextTurn();
    expect(players[0].protected).toBe(true);
    game.nextTurn();
    expect(players[0].protected).toBe(false);
  });

  it('ENG-5 不合法出牌不改變手牌與牌堆，可重試', () => {
    const { game, players } = setup([[1], [2]], [4, 3]);
    expect(() => game.takeTurn({ cardValue: 8 })).toThrow('not in hand');
    expect(players[0].hand).toEqual([1]);
    expect(game.deck.getCards()).toEqual([4, 3]);
    expect(game.takeTurn({ cardValue: 1, target: players[1], guessValue: 2 }).correct).toBe(true);
  });

  it.each([1, 2, 3, 6])('ENG-6 對手全受保護時打出 %i：棄牌、不發動、不需目標與猜測', (cardValue) => {
    const { game, players } = setup([[cardValue], [2]], [1, 4]);
    players[1].setProtection();
    expect(game.takeTurn({ cardValue })).toMatchObject({ effect: 'none', noTarget: true });
    expect(players[0].discardPile).toEqual([cardValue]);
    expect(players[0].hand).toEqual([4]);
    expect(players[1].hand).toEqual([2]);
  });

  it('ENG-7 新一輪由上一輪勝者開始', () => {
    const { game, players } = setup([[2], [8]], []);
    expect(game.endRound().winner).toBe(players[1].id);
    game.startNewRound();
    expect(game.getCurrentPlayer().id).toBe(players[1].id);
  });

  it('ENG-8 手牌與棄牌總和都相同時，只有座位較前的玩家得勝', () => {
    const { players } = setup([[1], [1]], []);
    expect(determineRoundWinner(players).id).toBe('p0');
  });

  it('ENG-9 規則不明（未改）：兩人局只移除 3 張，與線上版 1 暗 + 3 明不同', () => {
    const { game } = setup([[], []], []);
    game.startNewRound();
    expect(game.removedCards).toHaveLength(3);
    expect(game.deck.size).toBe(11);
  });

  it('ENG-10 還原存檔後牌堆內容與順序和存檔時相同', () => {
    const { game } = setup([[1], [2]], [8, 7, 6]);
    const restored = GameState.fromJSON(JSON.parse(JSON.stringify(game.toJSON())));
    expect(restored.deck.getCards()).toEqual([8, 7, 6]);
  });
});
