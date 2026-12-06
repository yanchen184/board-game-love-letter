import { beforeAll, describe, expect, it } from 'vitest';
import { createClient, openRoom, readState, seedState } from './client.js';
import { patchRoom, readRoom } from './owner.js';

let a;
let b;
let c;

beforeAll(async () => {
  a = await createClient('A');
  b = await createClient('B');
  c = await createClient('C');
});

const fulfilled = (results) => results.filter((r) => r.status === 'fulfilled').length;

describe('同時送出操作', () => {
  it('CONC-1 兩人同時搶最後一個座位，只有一人加入', async () => {
    const id = await openRoom([a], { start: false });
    await patchRoom(id, { maxPlayers: 2 });
    const results = await Promise.allSettled([b.room.joinRoom(id), c.room.joinRoom(id)]);
    expect(fulfilled(results)).toBe(1);
    expect(results.find((r) => r.status === 'rejected').reason.message).toContain('房間已滿');
    expect(Object.keys((await readRoom(id)).players)).toHaveLength(2);
  });

  it('CONC-2 同一位玩家同時送出兩次出牌，只結算一次', async () => {
    await openRoom([a, b, c]);
    await seedState([a, b, c], { hands: [[4, 4], [2], [3]] });
    const results = await Promise.allSettled([a.room.playCard(0), a.room.playCard(0)]);
    expect(fulfilled(results)).toBe(1);
    const state = await readState(a);
    expect(state.players[a.uid].hand).toHaveLength(1);
    expect(state.players[a.uid].discardPile).toHaveLength(2);
    expect(state.currentPlayerIds[state.currentPlayerIndex]).toBe(b.uid);
  });

  it('CONC-3 同時送出兩次抽牌，只抽一張', async () => {
    await openRoom([a, b, c]);
    await seedState([a, b, c], { hands: [[1], [2], [3]], deck: [1, 2, 5], phase: 'draw' });
    const results = await Promise.allSettled([a.room.drawCard(), a.room.drawCard()]);
    expect(fulfilled(results)).toBe(1);
    const state = await readState(a);
    expect(state.players[a.uid].hand).toHaveLength(2);
    expect(state.deck).toHaveLength(2);
  });

  it('CONC-4 房主開局與玩家離開同時發生，房間與牌局的玩家一致', async () => {
    const id = await openRoom([a, b, c], { start: false });
    await Promise.allSettled([a.room.startGame(), c.room.leaveRoom()]);
    const room = await readRoom(id);
    const members = Object.keys(room.players).sort();
    expect(members).toEqual([a.uid, b.uid].sort());
    if (room.gameState) {
      expect([...room.gameState.currentPlayerIds].sort()).toEqual(members);
      expect(room.gameState.players[c.uid]).toBeUndefined();
    }
  });
});
