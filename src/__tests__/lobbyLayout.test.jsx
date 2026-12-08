// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import LobbyHeader from '../components/lobby/LobbyHeader';
import RoomList from '../components/lobby/RoomList';

afterEach(cleanup);

describe('LobbyHeader 手機標題列', () => {
  it('登出按鈕至少 44px、名字過長時截斷不換行', () => {
    const onLogout = vi.fn();
    render(<LobbyHeader playerName="一個非常非常長的玩家名字" onLogout={onLogout} />);
    const logout = screen.getByTestId('logout-button');
    expect(logout.className).toContain('min-h-[44px]');
    expect(logout.className).toContain('min-w-[44px]');
    expect(logout.className).toContain('shrink-0');
    const name = screen.getByTestId('header-player-name');
    expect(name.className).toContain('truncate');
    fireEvent.click(logout);
    expect(onLogout).toHaveBeenCalled();
  });

  it('沒有名字時頭像顯示 G', () => {
    render(<LobbyHeader onLogout={vi.fn()} />);
    expect(screen.getByText('G')).toBeTruthy();
  });
});

describe('RoomList 篩選列', () => {
  const rooms = [
    { id: 'room_1_aaaaaa', name: '甲', status: 'waiting', playerCount: 1, maxPlayers: 2 },
    { id: 'room_2_bbbbbb', name: '乙', status: 'playing', playerCount: 2, maxPlayers: 2 },
  ];

  it('篩選與創建按鈕至少 44px，點篩選切換 aria-pressed 與列表', () => {
    render(<RoomList rooms={rooms} loading={false} onCreate={vi.fn()} onJoin={vi.fn()} />);
    const playing = screen.getByRole('button', { name: '進行中 (1)' });
    expect(playing.getAttribute('aria-pressed')).toBe('false');
    expect(playing.className).toContain('min-h-[44px]');
    expect(screen.getByRole('button', { name: '創建房間' }).className).toContain('min-h-[44px]');
    fireEvent.click(playing);
    expect(playing.getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByText('甲')).toBeNull();
    expect(screen.getByText('乙')).toBeTruthy();
    expect(screen.getByText('房號 BBBBBB')).toBeTruthy();
  });

  it('篩選後沒有房間時顯示空狀態', () => {
    render(<RoomList rooms={[rooms[0]]} loading={false} onCreate={vi.fn()} onJoin={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: '進行中 (0)' }));
    expect(screen.getByText('目前沒有進行中的房間')).toBeTruthy();
  });
});
