import { vi } from 'vitest';

/** 建立一位真的匿名登入模擬器的玩家，各自有獨立的服務實例 */
export async function createClient(name) {
  vi.resetModules();
  const { default: auth } = await import('../../src/services/AuthService.js');
  const { default: firebase } = await import('../../src/services/FirebaseService.js');
  const { default: room } = await import('../../src/services/GameRoomService.js');
  const { database } = await import('./firebase.js');
  const user = await auth.signInAnonymous(name);
  return { uid: user.uid, name, firebase, room, database };
}

const card = (value) => ({ value, name: `card${value}`, nameEn: `card${value}` });

/** 同時寫入 host 與 hostId 的房間；應用程式自己的兩條建房路徑都只寫其中一個 */
export async function openRoom(players, { start = true } = {}) {
  const roomId = `room_${crypto.randomUUID()}`;
  const [host] = players;
  await host.firebase.createRoom(roomId, {
    name: '測試房',
    host: host.uid,
    hostId: host.uid,
    maxPlayers: 4,
    players: Object.fromEntries(players.map((p, i) => [p.uid, {
      id: p.uid, name: p.name, isHost: i === 0, isReady: true, isOnline: true, joinedAt: i,
    }])),
  });
  players.forEach((p) => { p.room.currentRoomId = roomId; });
  if (start) await host.room.startGame();
  return roomId;
}

export async function readState(client) {
  return (await client.firebase.getRoom(client.room.currentRoomId)).gameState;
}

/**
 * 直接寫入牌局，第一位玩家待出牌。棄牌堆預設各有一張衛兵，
 * 因為空的棄牌堆存不進資料庫，會讓出牌直接失敗。
 */
export async function seedState(players, { hands, discards, deck = [1, 1, 2], scores = [], ...rest }) {
  await players[0].firebase.updateGameState(players[0].room.currentRoomId, {
    players: Object.fromEntries(players.map((p, i) => [p.uid, {
      id: p.uid,
      name: p.name,
      hand: hands[i].map(card),
      discardPile: (discards?.[i] ?? [1]).map(card),
      isAlive: true,
      isProtected: false,
      score: scores[i] ?? 0,
    }])),
    deck: deck.map(card),
    removedCard: card(3),
    currentPlayerIds: players.map((p) => p.uid),
    currentPlayerIndex: 0,
    round: 1,
    phase: 'play',
    log: [{ type: 'seed', message: 'seed' }],
    ...rest,
  });
}

export const values = (cards) => (cards ?? []).map((c) => c.value);
