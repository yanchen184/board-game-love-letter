import { beforeAll, describe, expect, it } from 'vitest';
import { createClient, openRoom, readState, seedState, values } from './client.js';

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
    const room = await a.firebase.getRoom(a.room.currentRoomId);
    expect([room.status, room.gameState.winner]).toEqual(['finished', a.uid]);
  });
});

describe('online-play 缺口', () => {
  it('PLAY-8 缺口：正常開局後第一次出牌就失敗，牌局停在出牌階段', async () => {
    const [first, second] = await openInTurnOrder([a, b]);
    await first.room.drawCard();
    await expect(first.room.playCard(0, second.uid, 8)).rejects.toThrow("reading 'push'");
    const state = await readState(first);
    expect([state.phase, state.players[first.uid].hand.length]).toEqual(['play', 2]);
  });

  it('PLAY-9 缺口：牌堆抽完後下一位玩家抽牌失敗，本輪不會結束', async () => {
    await table({ hands: [[1], [2]], deck: [4], phase: 'draw' }, [a, b]);
    await a.room.drawCard();
    await a.room.playCard(1);
    await expect(b.room.drawCard()).rejects.toThrow("reading 'length'");
    expect((await readState(a)).round).toBe(1);
  });

  it('PLAY-10 缺口：牌堆抽完後打出王子失敗，目標拿不到移除的牌', async () => {
    await table({ hands: [[5, 1], [4], [3]], deck: [] });
    await expect(a.room.playCard(0, b.uid)).rejects.toThrow("reading 'length'");
  });

  it('PLAY-11 缺口：侍女保護在換下一位玩家時就消失', async () => {
    await table({ hands: [[4, 1], [2], [3]] });
    await a.room.playCard(0);
    expect((await player(a)).isProtected).toBe(false);
  });

  it('PLAY-12 缺口：持有國王與伯爵夫人時可以打出國王', async () => {
    await table({ hands: [[6, 7], [2], [3]] });
    await a.room.playCard(0, b.uid);
    expect(values((await player(b)).hand)).toEqual([7]);
  });

  it('PLAY-13 缺口：衛兵可以猜衛兵', async () => {
    await table({ hands: [[1, 2], [1], [3]] });
    await a.room.playCard(0, b.uid, 1);
    expect((await player(b)).isAlive).toBe(false);
  });

  it('PLAY-14 缺口：可以指定已淘汰的玩家', async () => {
    await table({ hands: [[1, 2], [8], [3]] });
    await a.room.playCard(0, b.uid, 8);
    await b.firebase.updateRoom(b.room.currentRoomId, {
      'gameState/currentPlayerIndex': 0,
      'gameState/phase': 'play',
      [`gameState/players/${a.uid}/hand`]: [{ value: 6, name: 'card6' }, { value: 2, name: 'card2' }],
    });
    await a.room.playCard(0, b.uid);
    expect(values((await player(a)).hand)).toEqual([8]);
  });

  it('PLAY-15 缺口：需要目標的牌可以不指定目標，效果不發生', async () => {
    await table({ hands: [[3, 8], [2], [4]] });
    await a.room.playCard(0);
    const state = await readState(a);
    expect(Object.values(state.players).every((p) => p.isAlive)).toBe(true);
    expect(state.currentPlayerIndex).toBe(1);
  });

  it('PLAY-16 缺口：兩人局只移除 1 張牌', async () => {
    await openRoom([a, b]);
    expect((await readState(a)).deck).toHaveLength(13);
  });

  it('PLAY-17 缺口：新一輪不是由上一輪勝者開始', async () => {
    await table({ hands: [[8, 1], [2]] }, [a, b]);
    await a.room.playCard(0);
    const state = await readState(a);
    expect(state.players[b.uid].score).toBe(1);
    expect(state.currentPlayerIds[state.currentPlayerIndex]).toBe(a.uid);
  });

  it('PLAY-18 缺口：結束遊戲的最後一次出牌沒有寫入牌局', async () => {
    await table({ hands: [[1, 2], [5]], scores: [6, 0] }, [a, b]);
    await a.room.playCard(0, b.uid, 5);
    const state = await readState(a);
    expect(values(state.players[a.uid].hand)).toEqual([1, 2]);
    expect(state.players[b.uid].isAlive).toBe(true);
  });
});
