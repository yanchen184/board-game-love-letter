// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import useRestoreSession from '../components/auth/useRestoreSession';

const restore = vi.hoisted(() => vi.fn());

vi.mock('../services/AuthService', () => ({ default: { restore } }));

beforeEach(() => restore.mockReset());
afterEach(() => vi.restoreAllMocks());

describe('useRestoreSession', () => {
  it('已登入大廳時還原登入並帶回所在房間', async () => {
    restore.mockResolvedValue({ uid: 'lobby-u1', displayName: 'Ann', roomId: 'room_1' });
    const { result } = renderHook(() => useRestoreSession());
    expect(result.current).toEqual({ restoring: true, session: null });
    await waitFor(() => expect(result.current).toEqual({
      restoring: false, session: { playerName: 'Ann', roomId: 'room_1' },
    }));
  });

  it('沒登入大廳時結束還原且沒有 session', async () => {
    restore.mockResolvedValue(null);
    const { result } = renderHook(() => useRestoreSession());
    await waitFor(() => expect(result.current).toEqual({ restoring: false, session: null }));
  });

  it('連不上大廳或伺服器時停在登入頁', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    restore.mockRejectedValue(new Error('down'));
    const { result } = renderHook(() => useRestoreSession());
    await waitFor(() => expect(result.current).toEqual({ restoring: false, session: null }));
  });

  it('還原完成前卸載不更新狀態', async () => {
    let resolve;
    restore.mockReturnValue(new Promise((r) => { resolve = r; }));
    const { result, unmount } = renderHook(() => useRestoreSession());
    unmount();
    resolve({ uid: 'lobby-u1', displayName: 'Ann', roomId: null });
    await Promise.resolve();
    expect(result.current).toEqual({ restoring: true, session: null });
  });
});
