// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import useRestoreSession from '../components/auth/useRestoreSession';

const auth = vi.hoisted(() => ({ listener: null, unsubscribe: vi.fn() }));
const getUserRoom = vi.hoisted(() => vi.fn());

vi.mock('../services/AuthService', () => ({
  default: {
    onAuthStateChange: (cb) => {
      auth.listener = cb;
      return auth.unsubscribe;
    },
  },
}));
vi.mock('../services/FirebaseService', () => ({ default: { getUserRoom } }));

beforeEach(() => {
  auth.listener = null;
  auth.unsubscribe.mockClear();
  getUserRoom.mockReset();
});
afterEach(() => vi.restoreAllMocks());

describe('useRestoreSession', () => {
  it('還原登入並帶回所在房間', async () => {
    getUserRoom.mockResolvedValue('room1');
    const { result } = renderHook(() => useRestoreSession());
    expect(result.current).toEqual({ restoring: true, session: null });
    await auth.listener({ uid: 'u1', displayName: 'Ann' });
    await waitFor(() => expect(result.current).toEqual({
      restoring: false, session: { playerName: 'Ann', roomId: 'room1' },
    }));
    expect(getUserRoom).toHaveBeenCalledWith('u1');
    expect(auth.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('未登入時結束還原且沒有 session', async () => {
    const { result } = renderHook(() => useRestoreSession());
    await auth.listener(null);
    await waitFor(() => expect(result.current).toEqual({ restoring: false, session: null }));
    expect(getUserRoom).not.toHaveBeenCalled();
  });

  it('讀取房間失敗時仍還原登入，房間為 null', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    getUserRoom.mockRejectedValue(new Error('denied'));
    const { result } = renderHook(() => useRestoreSession());
    await auth.listener({ uid: 'u1', displayName: '' });
    await waitFor(() => expect(result.current.session).toEqual({ playerName: '玩家', roomId: null }));
  });

  it('還原前卸載會取消監聽', () => {
    const { unmount } = renderHook(() => useRestoreSession());
    unmount();
    expect(auth.unsubscribe).toHaveBeenCalledTimes(1);
  });
});
