import { get, ref, remove, set } from 'firebase/database';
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

const roomOf = (client) => client.firebase.getRoom(client.room.currentRoomId);

describe('room-lifecycle', () => {
  it('ROOM-1 加入、準備後房主可以開始遊戲', async () => {
    const id = await openRoom([a], { start: false });
    await b.room.joinRoom(id);
    await expect(a.room.startGame()).rejects.toThrow('所有玩家都必須準備');
    await b.room.toggleReady();
    await expect(b.room.startGame()).rejects.toThrow('只有房主可以開始遊戲');
    await a.room.startGame();
    expect((await roomOf(a)).status).toBe('playing');
    await expect(c.room.joinRoom(id)).rejects.toThrow('遊戲進行中');
  });

  it('ROOM-2 少於兩人不能開始', async () => {
    await openRoom([a], { start: false });
    await expect(a.room.startGame()).rejects.toThrow('至少需要 2 名玩家');
  });

  it('ROOM-3 房間不存在或已滿時不能加入', async () => {
    const id = await openRoom([a, b], { start: false });
    await a.firebase.updateRoom(id, { maxPlayers: 2 });
    await expect(c.room.joinRoom(id)).rejects.toThrow('房間已滿');
    await expect(c.room.joinRoom('missing')).rejects.toThrow('房間不存在');
  });

  it('ROOM-4 GameRoomService 建立的房間通過資料庫規則，其他人可以加入', async () => {
    const id = await a.room.createRoom('房間', 3, '甲');
    await b.room.joinRoom(id, '乙');
    const room = await roomOf(a);
    expect([room.host, room.hostId, room.status]).toEqual([a.uid, a.uid, 'waiting']);
    expect(room.players[b.uid].name).toBe('乙');
  });

  it('ROOM-5 只寫 host 的大廳房間，房主仍可以開始遊戲', async () => {
    const id = await openRoom([a, b], { start: false });
    await a.firebase.updateRoom(id, { hostId: null });
    await a.room.startGame();
    expect((await roomOf(a)).status).toBe('playing');
  });

  it('ROOM-6 房主離開等待室後由最早加入的玩家接任', async () => {
    await openRoom([a, b, c], { start: false });
    await a.room.leaveRoom();
    const room = await roomOf(b);
    expect([room.host, room.hostId]).toEqual([b.uid, b.uid]);
    await b.room.startGame();
    expect((await roomOf(b)).status).toBe('playing');
  });

  it('ROOM-7 輪到的玩家中途離開後，輪到下一位', async () => {
    await openRoom([a, b, c]);
    await seedState([a, b, c], { hands: [[1], [2], [3]], phase: 'draw' });
    await a.room.leaveRoom();
    const state = await readState(b);
    expect(state.players[a.uid]).toBeUndefined();
    expect(state.currentPlayerIds[state.currentPlayerIndex]).toBe(b.uid);
    await b.room.drawCard();
    expect((await readState(b)).phase).toBe('play');
  });
});

describe('data-access', () => {
  it('SEC-1 未登入不能讀取房間', async () => {
    const response = await fetch('http://127.0.0.1:9672/rooms.json?ns=demo-love-letter');
    expect(response.status).toBe(401);
  });

  it('SEC-2 缺口：非房間成員可以讀到所有手牌、牌堆與移除的牌', async () => {
    const id = await openRoom([a, b]);
    await seedState([a, b], { hands: [[8], [5]] });
    const seen = (await get(ref(c.database, `rooms/${id}/gameState`))).val();
    expect(values(seen.players[a.uid].hand)).toEqual([8]);
    expect(values(seen.deck)).toEqual([1, 1, 2]);
    expect(seen.removedCard.value).toBe(3);
  });

  it('SEC-3 缺口：非房間成員可以改分數並刪除房間', async () => {
    const id = await openRoom([a, b]);
    await set(ref(c.database, `rooms/${id}/gameState/players/${a.uid}/score`), 99);
    expect((await readState(a)).players[a.uid].score).toBe(99);
    await remove(ref(c.database, `rooms/${id}`));
    expect(await a.firebase.getRoom(id)).toBeNull();
  });
});
