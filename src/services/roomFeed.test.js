import { beforeEach, describe, expect, it, vi } from 'vitest';

const client = vi.hoisted(() => {
  const listeners = { lobby: new Set(), table: new Set() };
  return {
    listeners,
    rooms: null,
    watching: null,
    on: (event, cb) => {
      listeners[event].add(cb);
      return () => listeners[event].delete(cb);
    },
    watch: vi.fn(),
    request: vi.fn(),
    emit: (event, payload) => listeners[event].forEach((cb) => cb(payload)),
  };
});

vi.mock('./gameClient', () => ({ default: client }));

const { onRoomsChange, onTableChange } = await import('./roomFeed');

beforeEach(() => {
  client.listeners.lobby.clear();
  client.listeners.table.clear();
  client.rooms = null;
  client.watching = null;
  client.watch.mockReset().mockImplementation((roomId) => {
    client.watching = roomId;
    return Promise.resolve();
  });
  client.request.mockReset().mockResolvedValue(null);
});

describe('onRoomsChange', () => {
  it('已有房間列表時立即回呼，之後跟著推播更新', () => {
    client.rooms = [{ id: 'room_1' }];
    const cb = vi.fn();
    const off = onRoomsChange(cb);
    client.emit('lobby', []);
    off();
    client.emit('lobby', [{ id: 'room_2' }]);
    expect(cb.mock.calls).toEqual([[[{ id: 'room_1' }]], [[]]]);
  });
});

describe('onTableChange', () => {
  it('只轉送指定房間的畫面，取消時停止觀看', () => {
    const cb = vi.fn();
    const off = onTableChange('room_1', cb);
    expect(client.watch).toHaveBeenCalledWith('room_1');
    client.emit('table', { roomId: 'room_2', room: { name: 'x' } });
    client.emit('table', { roomId: 'room_1', room: null });
    expect(cb.mock.calls).toEqual([[null]]);
    off();
    expect(client.watching).toBeNull();
    expect(client.request).toHaveBeenCalledWith('WATCH', { roomId: null });
  });

  it('開始觀看失敗時回報錯誤', async () => {
    const onError = vi.fn();
    client.watch.mockRejectedValue(new Error('請先登入'));
    onTableChange('room_1', vi.fn(), onError);
    await new Promise((resolve) => { setTimeout(resolve, 0); });
    expect(onError).toHaveBeenCalledWith(new Error('請先登入'));
  });

  it('已改看別的房間時，取消舊監聽不送 WATCH null', () => {
    const off = onTableChange('room_1', vi.fn());
    client.watching = 'room_2';
    off();
    expect(client.request).not.toHaveBeenCalled();
  });
});
