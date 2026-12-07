import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GameClient, ServerError, defaultServerUrl } from './gameClient';

vi.mock('./lobby', () => ({ lobbyTicket: vi.fn() }));

class FakeSocket {
  static instances = [];

  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.sent = [];
    FakeSocket.instances.push(this);
  }

  send(raw) {
    this.sent.push(JSON.parse(raw));
  }

  close(code = 1000) {
    this.readyState = 3;
    this.onclose?.({ code });
  }

  open() {
    this.readyState = 1;
    this.onopen?.();
  }

  receive(message) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }

  reply(index, data, ok = true) {
    const { id } = this.sent[index];
    this.receive(ok ? { type: 'REPLY', id, ok, data } : { type: 'REPLY', id, ok, error: data });
  }

  drop(code) {
    this.readyState = 3;
    this.onclose?.({ code });
  }
}

const flush = () => new Promise((resolve) => { setTimeout(resolve, 0); });

function makeClient(getTicket = vi.fn().mockResolvedValue('ticket-1')) {
  const timers = [];
  const client = new GameClient({
    url: () => 'ws://test/ws',
    getTicket,
    WebSocketImpl: FakeSocket,
    setTimer: (fn, ms) => timers.push({ fn, ms }) - 1,
    clearTimer: (id) => { if (id !== null && id !== undefined && timers[id]) timers[id].fn = () => {}; },
  });
  return { client, timers, getTicket };
}

async function connected(client, roomId = null) {
  const promise = client.connect();
  await flush();
  const ws = FakeSocket.instances.at(-1);
  ws.open();
  await flush();
  ws.reply(0, { user: { uid: 'lobby-u1', name: '阿明' }, roomId });
  return { ws, result: await promise };
}

beforeEach(() => {
  FakeSocket.instances = [];
});

describe('defaultServerUrl', () => {
  it('https 頁面用 wss 連同網域的 /ws', () => {
    expect(defaultServerUrl({ protocol: 'https:', host: 'love.yanchen.app' })).toBe('wss://love.yanchen.app/ws');
    expect(defaultServerUrl({ protocol: 'http:', host: 'localhost:5298' })).toBe('ws://localhost:5298/ws');
  });
});

describe('GameClient', () => {
  it('連線時送出大廳票證並回傳使用者與所在房間', async () => {
    const { client } = makeClient();
    const { ws, result } = await connected(client, 'room_1');
    expect(ws.sent[0]).toEqual({ id: 1, type: 'AUTH', ticket: 'ticket-1' });
    expect(result).toEqual({ user: { uid: 'lobby-u1', name: '阿明' }, roomId: 'room_1' });
    expect(client.user.uid).toBe('lobby-u1');
  });

  it('伺服器拒絕票證時丟出伺服器原因', async () => {
    const { client } = makeClient();
    const promise = client.connect();
    await flush();
    const ws = FakeSocket.instances[0];
    ws.open();
    await flush();
    ws.reply(0, '票證已使用過', false);
    await expect(promise).rejects.toThrow(new ServerError('票證已使用過'));
    expect(client.ws).toBeNull();
  });

  it('連不上伺服器時丟出錯誤', async () => {
    const { client } = makeClient();
    const promise = client.connect();
    await flush();
    FakeSocket.instances[0].drop(1006);
    await expect(promise).rejects.toThrow('無法連到對局伺服器');
  });

  it('未登入時拒絕請求', async () => {
    const { client } = makeClient();
    await expect(client.request('CREATE_ROOM')).rejects.toThrow('請先登入');
  });

  it('請求回覆成功與失敗', async () => {
    const { client } = makeClient();
    const { ws } = await connected(client);
    const ok = client.request('CREATE_ROOM', { roomName: '房', maxPlayers: 2 });
    expect(ws.sent[1]).toEqual({ id: 2, type: 'CREATE_ROOM', roomName: '房', maxPlayers: 2 });
    ws.reply(1, { roomId: 'room_9' });
    await expect(ok).resolves.toEqual({ roomId: 'room_9' });
    const bad = client.request('START_GAME', { roomId: 'room_9' });
    ws.reply(2, '只有房主可以開始遊戲', false);
    await expect(bad).rejects.toThrow('只有房主可以開始遊戲');
  });

  it('逾時沒有回覆時拒絕請求', async () => {
    const { client, timers } = makeClient();
    await connected(client);
    const pending = client.request('DRAW_CARD', { roomId: 'room_1' });
    timers.find((t) => t.ms === 15000 && t.fn.length === 0 && t !== timers[0]).fn();
    await expect(pending).rejects.toThrow('伺服器沒有回應');
  });

  it('推播大廳與牌桌給訂閱者，取消訂閱後不再收到', async () => {
    const { client } = makeClient();
    const { ws } = await connected(client);
    const lobby = vi.fn();
    const table = vi.fn();
    const off = client.on('lobby', lobby);
    client.on('table', table);
    ws.receive({ type: 'LOBBY', rooms: [{ id: 'room_1' }] });
    ws.receive({ type: 'TABLE', roomId: 'room_1', room: { status: 'waiting' } });
    ws.onmessage({ data: 'not json' });
    off();
    ws.receive({ type: 'LOBBY', rooms: [] });
    expect(lobby).toHaveBeenCalledTimes(1);
    expect(client.rooms).toEqual([]);
    expect(table).toHaveBeenCalledWith({ type: 'TABLE', roomId: 'room_1', room: { status: 'waiting' } });
  });

  it('斷線後用新票證重連並恢復觀看的房間', async () => {
    const getTicket = vi.fn().mockResolvedValueOnce('ticket-1').mockResolvedValueOnce('ticket-2');
    const { client, timers } = makeClient(getTicket);
    const { ws } = await connected(client);
    const status = vi.fn();
    client.on('status', status);
    client.watch('room_1');
    ws.reply(1, null);
    const pending = client.request('DRAW_CARD', { roomId: 'room_1' });
    ws.drop(1006);
    await expect(pending).rejects.toThrow('連線中斷');
    expect(status).toHaveBeenLastCalledWith('reconnecting');
    timers.at(-1).fn();
    await flush();
    const next = FakeSocket.instances.at(-1);
    expect(next).not.toBe(ws);
    next.open();
    await flush();
    expect(next.sent[0]).toMatchObject({ type: 'AUTH', ticket: 'ticket-2' });
    next.reply(0, { user: { uid: 'lobby-u1', name: '阿明' }, roomId: 'room_1' });
    await flush();
    expect(status).toHaveBeenLastCalledWith('online');
    expect(next.sent[1]).toMatchObject({ type: 'WATCH', roomId: 'room_1' });
  });

  it('票證被拒（4401）時不重連', async () => {
    const { client, timers } = makeClient();
    const { ws } = await connected(client);
    const status = vi.fn();
    client.on('status', status);
    const before = timers.length;
    ws.drop(4401);
    expect(status).toHaveBeenLastCalledWith('offline');
    expect(timers.slice(before).some((t) => t.ms === 1000)).toBe(false);
  });

  it('主動關閉後不重連並清空狀態', async () => {
    const { client } = makeClient();
    const { ws } = await connected(client);
    client.close();
    expect(ws.readyState).toBe(3);
    expect(client.user).toBeNull();
    expect(FakeSocket.instances).toHaveLength(1);
  });

  it('閒置時定期送 PING', async () => {
    const { client, timers } = makeClient();
    const { ws } = await connected(client);
    timers.filter((t) => t.ms === 25000).at(-1).fn();
    expect(ws.sent.at(-1)).toEqual({ type: 'PING' });
  });
});
