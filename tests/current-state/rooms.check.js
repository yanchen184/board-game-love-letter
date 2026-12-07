import { get, ref, remove, set } from 'firebase/database';
import { beforeAll, describe, expect, it } from 'vitest';
import { createClient, openRoom, readState, seedState, values } from './client.js';
import { NAMESPACE, patchRoom, readRoom } from './owner.js';

let a;
let b;
let c;

beforeAll(async () => {
  a = await createClient('A');
  b = await createClient('B');
  c = await createClient('C');
});

const roomOf = (client) => readRoom(client.room.currentRoomId);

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
    await patchRoom(id, { maxPlayers: 2 });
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
    await patchRoom(id, { hostId: null });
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
  const denied = (promise) => expect(promise).rejects.toThrow(/permission.denied/i);
  const read = (client, path) => get(ref(client.database, path)).then((s) => s.val());
  const unauthenticated = (path) => fetch(`http://127.0.0.1:9672/${path}.json?ns=${NAMESPACE}`);

  it('SEC-1 未登入不能讀取牌桌、大廳或玩家資料', async () => {
    const id = await openRoom([a, b]);
    const statuses = await Promise.all(
      [`games/${id}`, `games/${id}/public`, 'lobby', `users/${a.uid}`].map(async (p) => (await unauthenticated(p)).status),
    );
    expect(statuses).toEqual([401, 401, 401, 401]);
  });

  it('SEC-2 非成員讀不到牌桌；成員只讀得到公開資料與自己的手牌', async () => {
    const id = await openRoom([a, b]);
    await seedState([a, b], { hands: [[8, 1], [5]] });
    await denied(read(c, `games/${id}/public`));
    await denied(read(c, `games/${id}/hands/${a.uid}`));
    await denied(read(c, `games/${id}/secret`));
    await denied(read(b, `games/${id}/hands/${a.uid}`));
    await denied(read(b, `games/${id}/secret`));
    await denied(read(b, `games/${id}`));

    const visible = await read(b, `games/${id}/public`);
    expect(visible.gameState.players[a.uid].handCount).toBe(2);
    expect(visible.gameState.deckCount).toBe(3);
    const text = JSON.stringify(visible);
    expect(text).not.toMatch(/"hand"|"deck"|"removedCard"|"peek"/);
    expect(values((await read(b, `games/${id}/hands/${b.uid}`)).cards)).toEqual([5]);
  });

  it('SEC-3 牧師看到的牌只有出牌者讀得到', async () => {
    const id = await openRoom([a, b, c]);
    await seedState([a, b, c], { hands: [[2, 1], [7], [3]] });
    await a.room.playCard(0, b.uid);
    const peek = (await read(a, `games/${id}/hands/${a.uid}`)).peek;
    expect([peek.targetId, peek.card.value]).toEqual([b.uid, 7]);
    await denied(read(b, `games/${id}/hands/${a.uid}`));
    await denied(read(c, `games/${id}/hands/${a.uid}`));
    const shared = JSON.stringify(await read(c, `games/${id}/public`));
    expect(shared).not.toMatch(/"peek"/);
    expect(shared).not.toContain('"value":7');
  });

  it('SEC-4 客戶端不能直接寫牌桌、大廳或玩家所在房間', async () => {
    const id = await openRoom([a, b]);
    await denied(set(ref(a.database, `games/${id}/public/gameState/players/${a.uid}/score`), 99));
    await denied(set(ref(c.database, `games/${id}/public/name`), 'x'));
    await denied(remove(ref(c.database, `games/${id}`)));
    await denied(set(ref(a.database, `lobby/${id}/playerCount`), 1));
    await denied(set(ref(a.database, `users/${a.uid}/room`), 'room_x'));
    expect((await readState(a)).players[a.uid].score).toBe(0);
  });

  it('SEC-5 非成員不能用 Cloud Functions 改房，也不能寫在線狀態', async () => {
    const id = await openRoom([a, b], { start: false });
    c.room.currentRoomId = id;
    await expect(c.room.toggleReady()).rejects.toThrow('你不在這個房間');
    await expect(c.room.startGame()).rejects.toThrow('只有房主可以開始遊戲');
    await denied(set(ref(c.database, `presence/${id}/${c.uid}`), true));
    await denied(set(ref(b.database, `presence/${id}/${a.uid}`), true));
    await denied(read(c, `presence/${id}`));
    await a.room.startGame();
    await expect(c.room.drawCard()).rejects.toThrow('你不在這個房間');
    await expect(c.room.leaveRoom()).resolves.toBeUndefined();
    expect(Object.keys((await readRoom(id)).players).sort()).toEqual([a.uid, b.uid].sort());
  });

  it('SEC-6 成員可以寫自己的在線狀態並讀到其他人的', async () => {
    const id = await openRoom([a, b], { start: false });
    await set(ref(a.database, `presence/${id}/${a.uid}`), true);
    expect(await read(b, `presence/${id}`)).toEqual({ [a.uid]: true });
  });
});
