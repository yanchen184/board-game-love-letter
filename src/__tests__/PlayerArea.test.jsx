// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import PlayerArea from '../components/game/PlayerArea';

afterEach(cleanup);

const player = (rest = {}) => ({
  id: 'b', name: 'Bob', cards: [{}, {}], tokens: 0, isActive: true, ...rest,
});

describe('PlayerArea', () => {
  it('顯示手牌數與代幣，在線時不顯示離線', () => {
    render(<PlayerArea player={player({ isOnline: true })} />);
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('無代幣')).toBeTruthy();
    expect(screen.queryByText('離線')).toBeNull();
  });

  it('離線時顯示離線，淘汰時顯示已淘汰', () => {
    render(<PlayerArea player={player({ isOnline: false, isActive: false })} />);
    expect(screen.getByText('離線')).toBeTruthy();
    expect(screen.getByText('已淘汰')).toBeTruthy();
  });

  it('沒有在線資訊時不顯示離線', () => {
    render(<PlayerArea player={player({ cards: undefined })} />);
    expect(screen.queryByText('離線')).toBeNull();
    expect(screen.getByText('0')).toBeTruthy();
  });

  it('點擊呼叫 onSelect', () => {
    const onSelect = vi.fn();
    render(<PlayerArea player={player()} onSelect={onSelect} />);
    fireEvent.click(screen.getByText('Bob'));
    expect(onSelect).toHaveBeenCalled();
  });
});
