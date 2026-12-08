// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import CardTracker from '../components/game/CardTracker';
import GameOver from '../components/game/GameOver';
import GameTable from '../components/game/GameTable';
import PlayerArea from '../components/game/PlayerArea';
import WaitingRoom from '../components/game/WaitingRoom';
import RoundSummary from '../components/game/RoundSummary';
import { unseenCounts } from '../services/cardCount';

afterEach(cleanup);

const card = (value, name = String(value)) => ({ value, name });
const seat = (id, rest = {}) => ({
  id, name: id.toUpperCase(), isAlive: true, isProtected: false, score: 0, hand: [], discardPile: [], ...rest,
});
const players = (list) => Object.fromEntries(list.map((p) => [p.id, p]));

const summary = {
  round: 2,
  reason: 'showdown',
  winnerIds: ['b'],
  reveals: [
    { playerId: 'a', name: 'A', card: card(3, '男爵'), discardTotal: 4 },
    { playerId: 'b', name: 'B', card: card(6, '國王'), discardTotal: 2 },
  ],
  removedCard: card(8, '公主'),
};

describe('RoundSummary', () => {
  it('顯示勝者、比牌揭示與蓋掉的牌，且不是對話框', () => {
    render(<RoundSummary summary={summary} players={players([seat('a'), seat('b')])} />);
    const banner = screen.getByRole('status', { name: '上一輪結算' });
    expect(banner.textContent).toContain('第 2 輪結束・牌堆抽完，比手牌');
    expect(banner.textContent).toContain('B 獲得代幣');
    expect(banner.textContent).toContain('A：男爵（棄牌合計 4）');
    expect(banner.textContent).toContain('開局蓋掉的牌：公主');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('只剩一人獲勝時沒有比牌揭示', () => {
    render(<RoundSummary summary={{ ...summary, reason: 'last-standing', reveals: [] }} players={{}} />);
    expect(screen.getByRole('status').textContent).toContain('只剩一位玩家');
    expect(screen.queryByRole('listitem')).toBeNull();
  });

  it('出現時捲進畫面（出牌後頁面停在手牌，結算才不會在畫面外）', () => {
    const scroll = vi.fn();
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scroll;
    render(<RoundSummary summary={summary} players={{}} />);
    Element.prototype.scrollIntoView = original;
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ block: 'nearest' }));
  });

  it('點收起後消失', () => {
    render(<RoundSummary summary={summary} players={{}} />);
    fireEvent.click(screen.getByRole('button', { name: '收起結算' }));
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('CardTracker', () => {
  const view = {
    faceUpCards: [card(1), card(1)],
    players: players([seat('a', { hand: [card(8)], discardPile: [card(5)] }), seat('b', { discardPile: [card(1)] })]),
  };

  it('扣掉公開移除、所有棄牌與自己的手牌', () => {
    const counts = unseenCounts(view, 'a');
    expect([counts[1], counts[5], counts[8], counts[7]]).toEqual([2, 1, 0, 1]);
    render(<CardTracker state={view} uid="a" />);
    expect(screen.getByLabelText('衛兵 剩 2 張')).toBeTruthy();
    expect(screen.getByLabelText('公主 剩 0 張')).toBeTruthy();
  });

  it('觀戰者不扣手牌', () => {
    expect(unseenCounts(view, undefined)[8]).toBe(1);
  });
});

describe('PlayerArea', () => {
  it('受侍女保護時顯示徽章，淘汰後不顯示', () => {
    const player = { id: 'b', name: 'B', tokens: 0, isActive: true };
    const { rerender } = render(<PlayerArea player={player} isProtected />);
    expect(screen.getByText('🛡️ 侍女保護中')).toBeTruthy();
    rerender(<PlayerArea player={{ ...player, isActive: false }} isProtected />);
    expect(screen.queryByText('🛡️ 侍女保護中')).toBeNull();
  });
});

describe('GameOver 再來一局', () => {
  const state = { winner: 'a', players: players([seat('a', { score: 7 }), seat('b')]) };

  it('房主看到再來一局並可點擊', () => {
    const onRematch = vi.fn();
    render(<GameOver state={state} isHost onExit={vi.fn()} onRematch={onRematch} />);
    fireEvent.click(screen.getByRole('button', { name: '再來一局' }));
    expect(onRematch).toHaveBeenCalled();
  });

  it('非房主只看到等待提示與返回大廳', () => {
    render(<GameOver state={state} onExit={vi.fn()} />);
    expect(screen.queryByRole('button', { name: '再來一局' })).toBeNull();
    expect(screen.getByText('等待房主決定是否再來一局')).toBeTruthy();
    expect(screen.getByRole('button', { name: '返回大廳' })).toBeTruthy();
  });
});

describe('GameTable', () => {
  const gameState = {
    round: 3,
    phase: 'draw',
    deckCount: 6,
    currentPlayerIds: ['a', 'b'],
    currentPlayerIndex: 0,
    faceUpCards: [],
    log: [],
    lastRound: summary,
    players: players([seat('a', { hand: [card(2, '牧師')] }), seat('b', { handCount: 1, isProtected: true })]),
  };
  const handlers = {
    onDraw: vi.fn(), onPlay: vi.fn(), onLeave: vi.fn(), onExit: vi.fn(), onRematch: vi.fn(),
  };

  it('進行中顯示上一輪結算、記牌、目標代幣與對手保護狀態', () => {
    render(<GameTable room={{ status: 'playing', hostId: 'a', gameState }} uid="a" {...handlers} />);
    expect(screen.getByRole('status', { name: '上一輪結算' })).toBeTruthy();
    expect(screen.getByRole('region', { name: '記牌' })).toBeTruthy();
    expect(screen.getByText('7 枚')).toBeTruthy();
    expect(screen.getByText('🛡️ 侍女保護中')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '抽牌' }));
    expect(handlers.onDraw).toHaveBeenCalled();
  });

  it('記牌表與遊戲紀錄放在桌機右欄', () => {
    render(<GameTable room={{ status: 'playing', hostId: 'a', gameState }} uid="a" {...handlers} />);
    const aside = screen.getByRole('complementary', { name: '牌桌資訊' });
    expect(aside.contains(screen.getByRole('region', { name: '記牌' }))).toBe(true);
    expect(aside.className).toContain('lg:sticky');
  });

  it('整場結束時房主可再來一局', () => {
    const over = { ...gameState, phase: 'end', winner: 'a' };
    render(<GameTable room={{ status: 'finished', hostId: 'a', gameState: over }} uid="a" {...handlers} />);
    expect(screen.queryByRole('status', { name: '上一輪結算' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '再來一局' }));
    expect(handlers.onRematch).toHaveBeenCalled();
  });
});

describe('WaitingRoom', () => {
  const room = {
    name: '房', maxPlayers: 2, host: 'a',
    players: { a: { id: 'a', name: 'A', isReady: true }, b: { id: 'b', name: 'B', isReady: false } },
  };
  const handlers = { onReady: vi.fn(), onStart: vi.fn(), onLeave: vi.fn() };

  it('沒有房間 ID 時不顯示空白的房號列', () => {
    render(<WaitingRoom room={room} uid="a" {...handlers} />);
    expect(screen.queryByTestId('room-code')).toBeNull();
    expect(screen.getByRole('button', { name: '開始遊戲' }).disabled).toBe(true);
  });

  it('房間資料沒有 id 時用 roomId 顯示房號，點離開房間呼叫 onLeave', () => {
    render(<WaitingRoom room={room} roomId="room_1765190000000_k3j9x2abc" uid="b" {...handlers} />);
    expect(screen.getByTestId('room-code').textContent).toBe('K3J9X2');
    fireEvent.click(screen.getByRole('button', { name: '離開房間' }));
    expect(handlers.onLeave).toHaveBeenCalled();
  });
});
