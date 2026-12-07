// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';

const client = vi.hoisted(() => {
  const listeners = new Set();
  return {
    listeners,
    on: (event, cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
});
vi.mock('../services/gameClient', () => ({ default: client }));

const { default: ConnectionBanner } = await import('../components/common/ConnectionBanner');

const emit = (status) => act(() => client.listeners.forEach((cb) => cb(status)));

describe('ConnectionBanner', () => {
  it('連線正常時不顯示，斷線重連與離線時提示，恢復後消失', () => {
    const { unmount } = render(<ConnectionBanner />);
    expect(screen.queryByTestId('connection-banner')).toBeNull();
    emit('reconnecting');
    expect(screen.getByTestId('connection-banner').textContent).toContain('正在重新連線');
    emit('offline');
    expect(screen.getByTestId('connection-banner').textContent).toContain('請重新整理頁面');
    emit('online');
    expect(screen.queryByTestId('connection-banner')).toBeNull();
    unmount();
    expect(client.listeners.size).toBe(0);
  });
});
