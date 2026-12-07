// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import LoginPage from '../components/auth/LoginPage';

const lobby = vi.hoisted(() => ({ session: vi.fn(), goToLogin: vi.fn() }));
const signInWithLobby = vi.hoisted(() => vi.fn());

vi.mock('gsap', () => ({ default: { to: vi.fn() } }));
vi.mock('../services/AuthService', () => ({ default: { signInWithLobby } }));
vi.mock('../services/lobby', () => ({
  lobbySession: lobby.session,
  goToLobbyLogin: lobby.goToLogin,
  describeLobbyError: (err) => err.message,
}));

beforeEach(() => {
  lobby.session.mockReset();
  lobby.goToLogin.mockReset();
  signInWithLobby.mockReset();
});
afterEach(cleanup);

describe('LoginPage（只走大廳登入）', () => {
  it('沒有訪客登入與帳密表單', async () => {
    lobby.session.mockResolvedValue(null);
    render(<LoginPage onLogin={() => {}} />);
    await screen.findByTestId('lobby-login-button');
    expect(screen.queryByTestId('guest-login-button')).toBeNull();
    expect(screen.queryByTestId('email-input')).toBeNull();
    expect(screen.queryByText(/訪客/)).toBeNull();
  });

  it('已登入大廳時一鍵以大廳帳號進入', async () => {
    lobby.session.mockResolvedValue({ id: 'u1', name: '阿明' });
    signInWithLobby.mockResolvedValue({ uid: 'lobby-u1', displayName: '阿明' });
    const onLogin = vi.fn();
    render(<LoginPage onLogin={onLogin} />);
    fireEvent.click(await screen.findByRole('button', { name: '以大廳帳號「阿明」進入' }));
    await waitFor(() => expect(onLogin).toHaveBeenCalledWith('阿明'));
  });

  it('未登入大廳時轉到大廳登入頁', async () => {
    lobby.session.mockResolvedValue(null);
    lobby.goToLogin.mockResolvedValue();
    render(<LoginPage onLogin={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: '登入遊戲王大廳' }));
    expect(lobby.goToLogin).toHaveBeenCalledTimes(1);
  });

  it('連不上大廳時只提示稍後再試，不提供訪客入口', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    lobby.session.mockRejectedValue(new Error('offline'));
    render(<LoginPage onLogin={() => {}} />);
    expect((await screen.findByTestId('lobby-unreachable')).textContent).toBe('暫時連不到遊戲王大廳，請稍後重新整理再試。');
    expect(screen.queryByRole('button')).toBeNull();
  });
});
