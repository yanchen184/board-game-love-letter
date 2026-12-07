import { beforeAll, describe, expect, it } from 'vitest';
import { createClient, openRoom, readState, seedState, values } from './client.js';
import { patchRoom, readRoom } from './owner.js';

let a;
let b;
let c;

beforeAll(async () => {
  a = await createClient('A');
  b = await createClient('B');
  c = await createClient('C');
});

/** 三人牌局，A 待出牌 */
async function table(state, players = [a, b, c]) {
  await openRoom(players);
  await seedState(players, state);
}

/** 正常開局後依出牌順序排列的玩家；順序由隨機產生的 uid 決定 */
async function openInTurnOrder(players) {
  await openRoom(players);
  const { currentPlayerIds } = await readState(players[0]);
  return currentPlayerIds.map((uid) => players.find((p) => p.uid === uid));
}

async function player(client) {
  return (await readState(client)).players[client.uid];
}

describe('online-play 基本流程', () => {
  it('PLAY-1 輪到的玩家抽牌後有兩張手牌，其他人不能抽', async () => {
    const [first, second] = await openInTurnOrder([a, b]);
    await expect(second.room.drawCard()).rejects.toThrow('不是你的回合');
    await first.room.drawCard();
    expect((await player(first)).hand).toHaveLength(2);
    expect((await readState(first)).phase).toBe('play');
  });

  it('PLAY-2 衛兵猜中對手手牌會淘汰對手', async () => {
    await table({ hands: [[1, 2], [5], [3]] });
    await a.room.playCard(0, b.uid, 5);
    expect((await player(b)).isAlive).toBe(false);
  });

  it('PLAY-3 男爵比牌，較小者淘汰；同點無人淘汰', async () => {
    await table({ hands: [[3, 6], [5], [2]] });
    await a.room.playCard(0, b.uid);
    expect((await player(b)).isAlive).toBe(false);
    await table({ hands: [[3, 5], [5], [2]] });
    await a.room.playCard(0, b.uid);
    expect([(await player(a)).isAlive, (await player(b)).isAlive]).toEqual([true, true]);
  });

  it('PLAY-4 國王交換手牌', async () => {
    await table({ hands: [[6, 2], [5], [3]] });
    await a.room.playCard(0, b.uid);
    expect([values((await player(a)).hand), values((await player(b)).hand)]).toEqual([[5], [2]]);
  });

  it('PLAY-5 王子讓目標棄牌重抽，棄到公主則淘汰', async () => {
    await table({ hands: [[5, 1], [4], [3]], deck: [1, 1, 2] });
    await a.room.playCard(0, b.uid);
    expect(values((await player(b)).hand)).toEqual([2]);
    await table({ hands: [[5, 1], [8], [3]] });
    await a.room.playCard(0, b.uid);
    expect((await player(b)).isAlive).toBe(false);
  });

  it('PLAY-6 打出公主的玩家淘汰，剩一人時該玩家得一分並開始新一輪', async () => {
    await table({ hands: [[8, 1], [2]] }, [a, b]);
    await a.room.playCard(0);
    const state = await readState(a);
    expect(state.players[b.uid].score).toBe(1);
    expect([state.round, state.phase]).toEqual([2, 'draw']);
  });

  it('PLAY-7 兩人局拿到第 7 分時遊戲結束', async () => {
    await table({ hands: [[1, 2], [5]], scores: [6, 0] }, [a, b]);
    await a.room.playCard(0, b.uid, 5);
    const room = await readRoom(a.room.currentRoomId);
    expect([room.status, room.gameState.winner]).toEqual(['finished', a.uid]);
  });
});

describe('online-play 規則回歸', () => {
  it('PLAY-8 正常開局後抽牌、出牌都會寫回並換下一位', async () => {
    const [first, second] = await openInTurnOrder([a, b]);
    await first.room.drawCard();
    await patchRoom(first.room.currentRoomId, {
      [`gameState/players/${first.uid}/hand`]: [{ value: 4, name: '侍女' }, { value: 1, name: '衛兵' }],
    });
    await first.room.playCard(0);
    const state = await readState(first);
    expect(values(state.players[first.uid].discardPile)).toEqual([4]);
    expect(state.currentPlayerIds[state.currentPlayerIndex]).toBe(second.uid);
    expect(state.phase).toBe('draw');
  });

  it('PLAY-9 牌堆抽完後比手牌，較大者得分並開下一輪', async () => {
    await table({ hands: [[1], [2]], deck: [4], phase: 'draw' }, [a, b]);
    await a.room.drawCard();
    await a.room.playCard(1);
    const state = await readState(a);
    expect(state.players[b.uid].score).toBe(1);
    expect(state.round).toBe(2);
  });

  it('PLAY-10 牌堆抽完時王子的目標改拿開局移除的牌', async () => {
    await table({ hands: [[5, 1], [4], [2]], deck: [] });
    await a.room.playCard(0, b.uid);
    const state = await readState(a);
    expect(state.log.some((e) => e.message.includes('棄掉了 card4 並重抽'))).toBe(true);
    expect(state.players[b.uid].score).toBe(1);
  });

  it('PLAY-11 侍女保護持續到自己的下一回合，期間不能被指定', async () => {
    await table({ hands: [[4, 1], [2], [3]] });
    await a.room.playCard(0);
    expect((await player(a)).isProtected).toBe(true);
    await b.room.drawCard();
    const hand = (await player(b)).hand;
    await expect(b.room.playCard(hand.findIndex((x) => x.value === 2), a.uid))
      .rejects.toThrow('不能指定這位玩家');
  });

  it('PLAY-12 持有國王與伯爵夫人時必須打出伯爵夫人', async () => {
    await table({ hands: [[6, 7], [2], [3]] });
    await expect(a.room.playCard(0, b.uid)).rejects.toThrow('必須打出伯爵夫人');
    expect(values((await player(a)).hand)).toEqual([6, 7]);
  });

  it('PLAY-13 衛兵不能猜衛兵', async () => {
    await table({ hands: [[1, 2], [1], [3]] });
    await expect(a.room.playCard(0, b.uid, 1)).rejects.toThrow('不能猜衛兵');
    expect((await player(b)).isAlive).toBe(true);
  });

  it('PLAY-14 不能指定已淘汰的玩家', async () => {
    await table({ hands: [[1, 2], [8], [3]] });
    await a.room.playCard(0, b.uid, 8);
    await patchRoom(a.room.currentRoomId, {
      'gameState/currentPlayerIndex': 0,
      'gameState/phase': 'play',
      [`gameState/players/${a.uid}/hand`]: [{ value: 6, name: 'card6' }, { value: 2, name: 'card2' }],
    });
    await expect(a.room.playCard(0, b.uid)).rejects.toThrow('不能指定這位玩家');
  });

  it('PLAY-15 有可指定玩家時必須指定；其他人都受保護時效果不發生', async () => {
    await table({ hands: [[3, 8], [2], [4]] });
    await expect(a.room.playCard(0)).rejects.toThrow('請選擇目標玩家');
    await patchRoom(a.room.currentRoomId, {
      [`gameState/players/${b.uid}/isProtected`]: true,
      [`gameState/players/${c.uid}/isProtected`]: true,
    });
    await a.room.playCard(0);
    const state = await readState(a);
    expect(Object.values(state.players).every((p) => p.isAlive)).toBe(true);
    expect(state.currentPlayerIndex).toBe(1);
  });

  it('PLAY-16 兩人局移除 1 張面朝下與 3 張面朝上', async () => {
    await openRoom([a, b]);
    const state = await readState(a);
    expect(state.deck).toHaveLength(10);
    expect(state.faceUpCards).toHaveLength(3);
    expect(state.removedCard).toBeTruthy();
  });

  it('PLAY-17 新一輪由上一輪勝者先手', async () => {
    await table({ hands: [[8, 1], [2]] }, [a, b]);
    await a.room.playCard(0);
    const state = await readState(a);
    expect(state.players[b.uid].score).toBe(1);
    expect(state.currentPlayerIds[state.currentPlayerIndex]).toBe(b.uid);
  });

  it('PLAY-18 結束遊戲的最後一次出牌會寫入牌局', async () => {
    await table({ hands: [[1, 2], [5]], scores: [6, 0] }, [a, b]);
    await a.room.playCard(0, b.uid, 5);
    const state = await readState(a);
    expect(values(state.players[a.uid].hand)).toEqual([2]);
    expect(state.players[b.uid].isAlive).toBe(false);
  });

  it('PLAY-19 輪到者抽完最後一張後離座，剩下的人直接比牌', async () => {
    await table({ hands: [[1, 2], [3], [5]], deck: [] });
    await a.room.leaveRoom();
    const state = await readState(b);
    expect(state.players[c.uid].score).toBe(1);
    expect(state.round).toBe(2);
    expect(Object.values(state.players).every((p) => p.hand.every(Boolean))).toBe(true);
  });

  it('PLAY-20 牌堆空了時不能抽牌', async () => {
    await table({ hands: [[1], [3], [5]], deck: [], phase: 'draw' });
    await expect(a.room.drawCard()).rejects.toThrow('牌堆已空');
    expect((await player(a)).hand).toHaveLength(1);
  });
});
