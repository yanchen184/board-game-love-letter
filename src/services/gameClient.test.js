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
    timers.filter((t) => t.ms === 15000).at(-1).fn();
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

  it('PING 後 10 秒沒有任何訊息就當作斷線並排重連', async () => {
    const { client, timers } = makeClient();
    const { ws } = await connected(client);
    const status = vi.fn();
    client.on('status', status);
    timers.filter((t) => t.ms === 25000).at(-1).fn();
    expect(ws.sent.at(-1)).toEqual({ type: 'PING' });
    timers.filter((t) => t.ms === 10000).at(-1).fn();
    expect(status).toHaveBeenLastCalledWith('reconnecting');
    expect(client.ws).toBeNull();
  });

  it('PING 後收到 PONG 就繼續下一輪 PING，不重連', async () => {
    const { client, timers } = makeClient();
    const { ws } = await connected(client);
    timers.filter((t) => t.ms === 25000).at(-1).fn();
    ws.receive({ type: 'PONG' });
    timers.filter((t) => t.ms === 10000).at(-1).fn();
    expect(client.ws).toBe(ws);
    expect(timers.at(-1).ms).toBe(25000);
  });

  it('取票證卡住超過 10 秒時放棄這次連線，之後照退避重連', async () => {
    const getTicket = vi.fn().mockResolvedValueOnce('ticket-1').mockReturnValueOnce(new Promise(() => {}))
      .mockResolvedValueOnce('ticket-3');
    const { client, timers } = makeClient(getTicket);
    const { ws } = await connected(client);
    const status = vi.fn();
    client.on('status', status);
    ws.drop(1006);
    timers.at(-1).fn();
    await flush();
    expect(getTicket).toHaveBeenCalledTimes(2);
    timers.filter((t) => t.ms === 10000).at(-1).fn();
    await flush();
    expect(status).toHaveBeenLastCalledWith('reconnecting');
    expect(timers.at(-1).ms).toBe(2000);
    timers.at(-1).fn();
    await flush();
    const next = FakeSocket.instances.at(-1);
    next.open();
    await flush();
    expect(next.sent[0]).toMatchObject({ type: 'AUTH', ticket: 'ticket-3' });
  });

  it('連線一直沒打開超過 10 秒時關掉它再重連', async () => {
    const { client, timers } = makeClient();
    const { ws } = await connected(client);
    ws.drop(1006);
    timers.at(-1).fn();
    await flush();
    const hanging = FakeSocket.instances.at(-1);
    timers.filter((t) => t.ms === 10000).at(-1).fn();
    await flush();
    expect(hanging.readyState).toBe(3);
    expect(client.reconnectTimer).not.toBeNull();
  });

  it('重連成功發出 resumed，帶伺服器記得的所在房間', async () => {
    const { client, timers } = makeClient();
    const { ws } = await connected(client, 'room_1');
    const resumed = vi.fn();
    client.on('resumed', resumed);
    ws.drop(1006);
    timers.at(-1).fn();
    await flush();
    const next = FakeSocket.instances.at(-1);
    next.open();
    await flush();
    next.reply(0, { user: { uid: 'lobby-u1', name: '阿明' }, roomId: 'room_1' });
    await flush();
    expect(resumed).toHaveBeenCalledWith({ user: { uid: 'lobby-u1', name: '阿明' }, roomId: 'room_1' });
  });

  it('重連中送出的請求等連回來才送出', async () => {
    const { client, timers } = makeClient();
    const { ws } = await connected(client);
    ws.drop(1006);
    const create = client.request('CREATE_ROOM', { roomName: '房', maxPlayers: 2 });
    timers.filter((t) => t.ms === 1000).at(-1).fn();
    await flush();
    const next = FakeSocket.instances.at(-1);
    next.open();
    await flush();
    next.reply(0, { user: { uid: 'lobby-u1', name: '阿明' }, roomId: null });
    await flush();
    const sent = next.sent.find((m) => m.type === 'CREATE_ROOM');
    expect(sent).toMatchObject({ roomName: '房' });
    next.receive({ type: 'REPLY', id: sent.id, ok: true, data: { roomId: 'room_2' } });
    await expect(create).resolves.toEqual({ roomId: 'room_2' });
  });

  it('重連中的請求等太久就失敗', async () => {
    const { client, timers } = makeClient();
    const { ws } = await connected(client);
    ws.drop(1006);
    const create = client.request('CREATE_ROOM', {});
    await flush();
    timers.filter((t) => t.ms === 15000).at(-1).fn();
    await expect(create).rejects.toThrow('連線中斷');
  });

  it('網路恢復時不等退避計時，立刻重連', async () => {
    const { client, timers } = makeClient();
    const { ws } = await connected(client);
    const win = new EventTarget();
    const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
    const stop = client.listenToEnvironment(win, doc);
    ws.drop(1006);
    ws.drop(1006);
    timers.at(-1).fn();
    await flush();
    const hanging = FakeSocket.instances.at(-1);
    hanging.drop(1006);
    expect(client.attempt).toBe(2);
    const count = FakeSocket.instances.length;
    win.dispatchEvent(new Event('online'));
    await flush();
    expect(FakeSocket.instances).toHaveLength(count + 1);
    expect(client.attempt).toBe(0);
    stop();
  });

  it('分頁回到前景時對現有連線送 PING 確認', async () => {
    const { client } = makeClient();
    const { ws } = await connected(client);
    const win = new EventTarget();
    const doc = Object.assign(new EventTarget(), { visibilityState: 'hidden' });
    client.listenToEnvironment(win, doc);
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(ws.sent.at(-1).type).toBe('AUTH');
    doc.visibilityState = 'visible';
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(ws.sent.at(-1)).toEqual({ type: 'PING' });
  });

  it('連線失敗只排一次重連，退避次數不會重複累加', async () => {
    const { client, timers } = makeClient();
    const { ws } = await connected(client);
    ws.drop(1006);
    expect(client.attempt).toBe(1);
    timers.at(-1).fn();
    await flush();
    FakeSocket.instances.at(-1).drop(1006);
    await flush();
    expect(client.attempt).toBe(2);
    expect(timers.filter((t) => t.ms === 2000)).toHaveLength(1);
  });
});
