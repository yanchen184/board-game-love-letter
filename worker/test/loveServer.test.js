import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'vitest';
import { createLobbyVerifier } from '../lobbyTicket.js';
import {
  AUTH_TIMEOUT_MS, FINISHED_ROOM_TTL_MS, IDLE_ROOM_TTL_MS, MAX_MESSAGE_BYTES, RATE_BURST, createLoveServer,
} from '../loveServer.js';
import { ISSUER, claims, createSigner, nowSeconds } from './tickets.js';

const signer = await createSigner();

/** 與 Durable Object storage 相同介面的記憶體版本 */
function memoryStorage() {
  const data = new Map();
  return {
    data,
    get: async (key) => structuredClone(data.get(key)),
    put: async (key, value) => { data.set(key, structuredClone(value)); },
    delete: async (keys) => { (Array.isArray(keys) ? keys : [keys]).forEach((key) => data.delete(key)); },
    list: async ({ prefix = '', limit = Infinity } = {}) => new Map([...data.entries()]
      .filter(([key]) => key.startsWith(prefix))
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(0, limit)
      .map(([key, value]) => [key, structuredClone(value)])),
  };
}

function harness() {
  const storage = memoryStorage();
  const conns = [];
  const sockets = {
    all: () => conns.filter((c) => c.open).map((c) => ({ ws: c, session: c.session })),
    send: (ws, message) => ws.inbox.push(message),
    setSession: (ws, session) => { ws.session = session; },
    close: (ws, code) => { ws.open = false; ws.closeCode = code; },
  };
  let seq = 0;
  let roll = 0;
  let clock = Date.now();
  const server = createLoveServer({
    storage,
    sockets,
    now: () => clock,
    verify: createLobbyVerifier({ origin: ISSUER, fetcher: async () => ({ ok: true, json: async () => ({ keys: [signer.jwk] }) }) }),
    random: () => {
      roll = (roll + 0.137) % 1;
      return roll;
    },
  });
  const advance = (ms) => { clock += ms; };
  const connect = () => {
    const ws = { open: true, session: { connectedAt: clock }, inbox: [] };
    conns.push(ws);
    return ws;
  };
  const request = async (ws, type, data = {}) => {
    seq += 1;
    const id = seq;
    await server.receive(ws, ws.session, JSON.stringify({ id, type, ...data }));
    return ws.inbox.find((m) => m.type === 'REPLY' && m.id === id);
  };
  const login = async (sub, name = sub) => {
    const ws = connect();
    const reply = await request(ws, 'AUTH', { ticket: await signer.sign(claims({ sub, name })) });
    assert.equal(reply.ok, true, reply.error);
    return ws;
  };
  const lastTable = (ws) => ws.inbox.filter((m) => m.type === 'TABLE').at(-1)?.room;
  const close = async (ws) => {
    ws.open = false;
    await server.disconnect(ws, ws.session);
  };
  return { storage, server, connect, request, login, lastTable, close, advance };
}

describe('loveServer 登入', () => {
  let h;
  beforeEach(() => { h = harness(); });

  it('有效票證登入，uid 為 lobby-<大廳帳號>，並收到大廳房間列表', async () => {
    const ws = h.connect();
    const reply = await h.request(ws, 'AUTH', { ticket: await signer.sign(claims({ sub: 'user-a', name: '阿明' })) });
    assert.deepEqual(reply.data, { user: { uid: 'lobby-user-a', name: '阿明' }, roomId: null });
    assert.deepEqual(ws.inbox.find((m) => m.type === 'LOBBY').rooms, []);
  });

  it('同一張票證只能用一次，第二次拒絕並關閉連線', async () => {
    const ticket = await signer.sign(claims());
    assert.equal((await h.request(h.connect(), 'AUTH', { ticket })).ok, true);
    const ws = h.connect();
    const reply = await h.request(ws, 'AUTH', { ticket });
    assert.equal(reply.error, '票證已使用過');
    assert.equal(ws.closeCode, 4401);
  });

  it('不是給情書的票證拒絕', async () => {
    const ws = h.connect();
    const reply = await h.request(ws, 'AUTH', { ticket: await signer.sign(claims({ aud: 'ball-sort' })) });
    assert.equal(reply.error, '票證不是給這款遊戲的');
    assert.equal(ws.open, false);
  });

  it('沒登入不能操作房間', async () => {
    const reply = await h.request(h.connect(), 'CREATE_ROOM', { roomName: 'x', maxPlayers: 2 });
    assert.equal(reply.error, '請先登入');
  });

  it('登入後不能再換帳號', async () => {
    const ws = await h.login('user-a');
    const reply = await h.request(ws, 'AUTH', { ticket: await signer.sign(claims({ sub: 'user-b' })) });
    assert.equal(reply.error, '已經登入');
    assert.equal(ws.session.uid, 'lobby-user-a');
  });

  it('過期的 jti 紀錄會被清掉', async () => {
    await h.storage.put('jti:old', nowSeconds() - 3600);
    await h.login('user-a');
    assert.equal(h.storage.data.has('jti:old'), false);
    assert.equal([...h.storage.data.keys()].filter((k) => k.startsWith('jti:')).length, 1);
  });

  it('過大的訊息直接關閉連線', async () => {
    const ws = h.connect();
    await h.server.receive(ws, null, 'x'.repeat(MAX_MESSAGE_BYTES + 1));
    assert.equal(ws.closeCode, 1009);
  });

  it('PING 回 PONG，壞掉的 JSON 忽略', async () => {
    const ws = h.connect();
    await h.server.receive(ws, null, JSON.stringify({ type: 'PING' }));
    await h.server.receive(ws, null, '{');
    assert.deepEqual(ws.inbox, [{ type: 'PONG' }]);
  });
});

describe('loveServer 房間與牌局', () => {
  let h;
  let a;
  let b;
  let roomId;

  beforeEach(async () => {
    h = harness();
    a = await h.login('user-a', '阿明');
    b = await h.login('user-b', '小美');
    roomId = (await h.request(a, 'CREATE_ROOM', { roomName: '測試房', maxPlayers: 2, playerName: '冒名' })).data.roomId;
  });

  it('建房用大廳暱稱，不採用客戶端送來的名字；大廳列表即時更新', async () => {
    const room = h.storage.data.get(`room:${roomId}`);
    assert.equal(room.players['lobby-user-a'].name, '阿明');
    const lobby = b.inbox.filter((m) => m.type === 'LOBBY').at(-1).rooms;
    assert.deepEqual(lobby.map((r) => [r.id, r.playerCount, r.hostName]), [[roomId, 1, '阿明']]);
  });

  it('非成員觀看房間收到 null', async () => {
    await h.request(b, 'WATCH', { roomId });
    assert.equal(h.lastTable(b), null);
  });

  it('兩人開局後只看得到自己的手牌，牌堆不外流', async () => {
    await h.request(a, 'WATCH', { roomId });
    assert.equal((await h.request(b, 'JOIN_ROOM', { roomId })).ok, true);
    await h.request(b, 'WATCH', { roomId });
    await h.request(b, 'TOGGLE_READY', { roomId });
    assert.equal((await h.request(a, 'START_GAME', { roomId })).ok, true);

    const viewA = h.lastTable(a);
    assert.equal(viewA.status, 'playing');
    assert.ok(Array.isArray(viewA.gameState.players['lobby-user-a'].hand));
    assert.equal(viewA.gameState.players['lobby-user-b'].hand, undefined);
    assert.equal(typeof viewA.gameState.players['lobby-user-b'].handCount, 'number');
    assert.equal(viewA.gameState.deck, undefined);
    assert.equal(typeof viewA.gameState.deckCount, 'number');
    assert.equal(viewA.players['lobby-user-b'].isOnline, true);
    assert.ok(Array.isArray(h.lastTable(b).gameState.players['lobby-user-b'].hand));
  });

  it('規則錯誤回傳原因：非房主不能開始', async () => {
    await h.request(b, 'JOIN_ROOM', { roomId });
    const reply = await h.request(b, 'START_GAME', { roomId });
    assert.equal(reply.error, '只有房主可以開始遊戲');
  });

  it('重新連線時帶回所在房間；斷線時同房玩家看到離線', async () => {
    await h.request(b, 'JOIN_ROOM', { roomId });
    await h.request(a, 'WATCH', { roomId });
    await h.close(b);
    assert.equal(h.lastTable(a).players['lobby-user-b'].isOnline, false);

    const again = h.connect();
    const reply = await h.request(again, 'AUTH', { ticket: await signer.sign(claims({ sub: 'user-b' })) });
    assert.equal(reply.data.roomId, roomId);
    assert.equal(h.lastTable(a).players['lobby-user-b'].isOnline, true);
  });

  it('最後一人離開時刪除房間並清掉所在房間', async () => {
    assert.equal((await h.request(a, 'LEAVE_ROOM', { roomId })).ok, true);
    assert.equal(h.storage.data.has(`room:${roomId}`), false);
    assert.equal(h.storage.data.has('user:lobby-user-a'), false);
  });

  it('房間 ID 格式不符或不存在都回「房間不存在」', async () => {
    assert.equal((await h.request(b, 'JOIN_ROOM', { roomId: '../x' })).error, '房間不存在');
    assert.equal((await h.request(b, 'JOIN_ROOM', { roomId: 'room_nope' })).error, '房間不存在');
  });

  it('還坐在未結束的房間時不能建房或加入別間；離開或房間結束後可以', async () => {
    const other = (await h.request(b, 'CREATE_ROOM', { roomName: '另一房', maxPlayers: 2 })).data.roomId;
    assert.equal((await h.request(a, 'CREATE_ROOM', { roomName: '第二間', maxPlayers: 2 })).error, '你已在其他房間中，請先離開');
    assert.equal((await h.request(a, 'JOIN_ROOM', { roomId: other })).error, '你已在其他房間中，請先離開');
    assert.equal((await h.request(a, 'JOIN_ROOM', { roomId })).error === '你已在其他房間中，請先離開', false);

    h.storage.data.set(`room:${roomId}`, { ...h.storage.data.get(`room:${roomId}`), status: 'finished' });
    assert.equal((await h.request(a, 'JOIN_ROOM', { roomId: other })).ok, true);
    assert.equal(h.storage.data.get('user:lobby-user-a'), other);
    await h.request(a, 'LEAVE_ROOM', { roomId: other });
    assert.equal((await h.request(a, 'CREATE_ROOM', { roomName: '第三間', maxPlayers: 2 })).ok, true);
  });

  it('再來一局：房主把結束的房間帶回等待中；已坐到別間的玩家不保留', async () => {
    await h.request(b, 'JOIN_ROOM', { roomId });
    await h.request(b, 'TOGGLE_READY', { roomId });
    await h.request(a, 'START_GAME', { roomId });
    assert.equal((await h.request(a, 'REMATCH', { roomId })).error, '遊戲還沒結束');
    h.storage.data.set(`room:${roomId}`, { ...h.storage.data.get(`room:${roomId}`), status: 'finished' });
    assert.equal((await h.request(b, 'REMATCH', { roomId })).error, '只有房主可以再來一局');

    await h.request(a, 'WATCH', { roomId });
    assert.equal((await h.request(a, 'REMATCH', { roomId })).ok, true);
    const view = h.lastTable(a);
    assert.equal(view.status, 'waiting');
    assert.equal(view.gameState, undefined);
    assert.deepEqual(Object.keys(view.players).sort(), ['lobby-user-a', 'lobby-user-b']);
    assert.equal(view.players['lobby-user-b'].isReady, false);

    h.storage.data.set(`room:${roomId}`, { ...h.storage.data.get(`room:${roomId}`), status: 'finished' });
    const other = (await h.request(b, 'CREATE_ROOM', { roomName: '另一房', maxPlayers: 2 })).data.roomId;
    assert.equal((await h.request(a, 'REMATCH', { roomId })).ok, true);
    assert.deepEqual(Object.keys(h.lastTable(a).players), ['lobby-user-a']);
    assert.equal(h.storage.data.get('user:lobby-user-b'), other);
  });

  it('不支援的操作拒絕', async () => {
    assert.equal((await h.request(a, 'DELETE_EVERYTHING')).error, '不支援的操作');
  });
});

describe('loveServer 同時送出的操作依序結算', () => {
  let h;
  let a;
  let b;
  let roomId;
  const room = () => h.storage.data.get(`room:${roomId}`);
  const HANDMAID = { value: 4, name: '侍女', nameEn: 'Handmaid' };

  async function startTwoPlayer() {
    await h.request(b, 'JOIN_ROOM', { roomId });
    await h.request(b, 'TOGGLE_READY', { roomId });
    assert.equal((await h.request(a, 'START_GAME', { roomId })).ok, true);
    const { gameState } = room();
    return gameState.currentPlayerIds[gameState.currentPlayerIndex];
  }

  beforeEach(async () => {
    h = harness();
    a = await h.login('user-a', '阿明');
    b = await h.login('user-b', '小美');
    roomId = (await h.request(a, 'CREATE_ROOM', { roomName: '同時房', maxPlayers: 2 })).data.roomId;
  });

  it('兩人同時搶最後一個座位：一人加入，另一人收到房間已滿（CONC-1）', async () => {
    const c = await h.login('user-c', '阿華');
    const replies = await Promise.all([
      h.request(b, 'JOIN_ROOM', { roomId }),
      h.request(c, 'JOIN_ROOM', { roomId }),
    ]);
    assert.deepEqual(replies.map((r) => r.ok).sort(), [false, true]);
    assert.equal(replies.find((r) => !r.ok).error, '房間已滿');
    assert.equal(Object.keys(room().players).length, 2);
    const loserUid = replies[0].ok ? 'lobby-user-c' : 'lobby-user-b';
    assert.equal(h.storage.data.has(`user:${loserUid}`), false);
  });

  it('輪到的玩家同時送出兩次出牌，只有一次成功（CONC-2）', async () => {
    const uid = await startTwoPlayer();
    const ws = uid === 'lobby-user-a' ? a : b;
    await h.request(ws, 'DRAW_CARD', { roomId });
    const current = room();
    current.gameState.players[uid].hand = [HANDMAID, HANDMAID];
    h.storage.data.set(`room:${roomId}`, current);

    const replies = await Promise.all([
      h.request(ws, 'PLAY_CARD', { roomId, cardIndex: 0 }),
      h.request(ws, 'PLAY_CARD', { roomId, cardIndex: 0 }),
    ]);
    assert.deepEqual(replies.map((r) => r.ok).sort(), [false, true]);
    assert.ok(['不是你的回合', '當前無法出牌'].includes(replies.find((r) => !r.ok).error));
    assert.equal(room().gameState.players[uid].hand.length, 1);
  });

  it('輪到的玩家同時送出兩次抽牌，只有一次成功、手牌 2 張（CONC-3）', async () => {
    const uid = await startTwoPlayer();
    const ws = uid === 'lobby-user-a' ? a : b;
    const deckBefore = room().gameState.deck.length;
    const replies = await Promise.all([
      h.request(ws, 'DRAW_CARD', { roomId }),
      h.request(ws, 'DRAW_CARD', { roomId }),
    ]);
    assert.deepEqual(replies.map((r) => r.ok).sort(), [false, true]);
    assert.equal(replies.find((r) => !r.ok).error, '當前無法抽牌');
    assert.equal(room().gameState.players[uid].hand.length, 2);
    assert.equal(room().gameState.deck.length, deckBefore - 1);
  });

  it('房主開局的同時另一位玩家離開，房間成員與出牌順序一致（CONC-4）', async () => {
    const c = await h.login('user-c', '阿華');
    const three = (await h.request(c, 'CREATE_ROOM', { roomName: '三人房', maxPlayers: 3 })).data.roomId;
    await h.request(a, 'LEAVE_ROOM', { roomId });
    await h.request(a, 'JOIN_ROOM', { roomId: three });
    await h.request(b, 'JOIN_ROOM', { roomId: three });
    await h.request(a, 'TOGGLE_READY', { roomId: three });
    await h.request(b, 'TOGGLE_READY', { roomId: three });

    await Promise.all([
      h.request(c, 'START_GAME', { roomId: three }),
      h.request(b, 'LEAVE_ROOM', { roomId: three }),
    ]);
    const after = h.storage.data.get(`room:${three}`);
    const members = Object.keys(after.players).sort();
    assert.ok(!members.includes('lobby-user-b'));
    if (after.status === 'playing') {
      assert.deepEqual([...after.gameState.currentPlayerIds].sort(), members);
      assert.deepEqual(Object.keys(after.gameState.players).sort(), members);
    }
  });
});

describe('loveServer 資源限制', () => {
  let h;
  beforeEach(() => { h = harness(); });

  it('只收文字訊息，二進位訊息關閉連線', async () => {
    const ws = h.connect();
    await h.server.receive(ws, ws.session, new Uint8Array([123, 125]));
    assert.equal(ws.closeCode, 1003);
  });

  it('訊息大小以位元組計算', async () => {
    const ws = h.connect();
    const text = JSON.stringify({ type: 'PING', pad: '情'.repeat(Math.ceil(MAX_MESSAGE_BYTES / 3)) });
    assert.ok(text.length < MAX_MESSAGE_BYTES);
    await h.server.receive(ws, ws.session, text);
    assert.equal(ws.closeCode, 1009);
  });

  it('短時間內超過額度的操作被拒絕', async () => {
    const ws = await h.login('user-a');
    const replies = [];
    for (let i = 0; i < RATE_BURST + 1; i += 1) replies.push(await h.request(ws, 'WATCH', { roomId: null }));
    assert.equal(replies.at(-1).error, '操作太頻繁，請稍後再試');
    h.advance(1000);
    assert.equal((await h.request(ws, 'WATCH', { roomId: null })).ok, true);
  });

  it('逾時未登入的連線被關閉，已登入的保留', async () => {
    const idle = h.connect();
    const ws = await h.login('user-a');
    h.advance(AUTH_TIMEOUT_MS + 1);
    assert.equal(await h.server.sweep(), true);
    assert.equal(idle.closeCode, 4408);
    assert.equal(ws.open, true);
  });

  it('沒人在線且閒置過久的房間被刪除，並清掉玩家所在房間', async () => {
    const ws = await h.login('user-a');
    const { roomId } = (await h.request(ws, 'CREATE_ROOM', { roomName: '桌', maxPlayers: 2 })).data;
    h.advance(IDLE_ROOM_TTL_MS + 1);
    await h.server.sweep();
    assert.ok(await h.storage.get(`room:${roomId}`), '有人在線時不刪');
    await h.close(ws);
    assert.equal(await h.server.sweep(), false);
    assert.equal(await h.storage.get(`room:${roomId}`), undefined);
    assert.equal(await h.storage.get('user:lobby-user-a'), undefined);
  });

  it('結束的房間過一段時間後刪除，即使玩家還在線', async () => {
    const ws = await h.login('user-a');
    const { roomId } = (await h.request(ws, 'CREATE_ROOM', { roomName: '桌', maxPlayers: 2 })).data;
    const room = await h.storage.get(`room:${roomId}`);
    await h.storage.put(`room:${roomId}`, { ...room, status: 'finished', finishedAt: room.createdAt });
    await h.server.sweep();
    assert.ok(await h.storage.get(`room:${roomId}`));
    h.advance(FINISHED_ROOM_TTL_MS + 1);
    await h.server.sweep();
    assert.equal(await h.storage.get(`room:${roomId}`), undefined);
    assert.ok(ws.inbox.filter((m) => m.type === 'LOBBY').at(-1).rooms.every((r) => r.id !== roomId));
  });
});
