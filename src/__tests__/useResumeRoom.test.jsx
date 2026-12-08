// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

const client = vi.hoisted(() => {
  const listeners = new Set();
  return {
    listeners,
    on: (event, cb) => {
      if (event !== 'resumed') throw new Error(`unexpected ${event}`);
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
});
vi.mock('../services/gameClient', () => ({ default: client }));

const { default: useResumeRoom } = await import('../components/game/useResumeRoom');

const emit = (result) => act(() => client.listeners.forEach((cb) => cb(result)));

describe('useResumeRoom', () => {
  it('重連後伺服器記得所在房間時帶房號回呼', () => {
    const onResume = vi.fn();
    renderHook(() => useResumeRoom(onResume));
    emit({ user: { uid: 'u1' }, roomId: 'room_1' });
    expect(onResume).toHaveBeenCalledWith('room_1');
  });

  it('重連後不在任何房間時不回呼', () => {
    const onResume = vi.fn();
    renderHook(() => useResumeRoom(onResume));
    emit({ user: { uid: 'u1' }, roomId: null });
    expect(onResume).not.toHaveBeenCalled();
  });

  it('卸載後取消監聽', () => {
    const { unmount } = renderHook(() => useResumeRoom(vi.fn()));
    unmount();
    expect(client.listeners.size).toBe(0);
  });
});
