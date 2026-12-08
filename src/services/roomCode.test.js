import { describe, expect, it } from 'vitest';
import { roomCode } from './roomCode';

describe('roomCode', () => {
  it('取伺服器房間 ID 亂數段前 6 碼並轉大寫', () => {
    expect(roomCode('room_1765190000000_k3j9x2abc')).toBe('K3J9X2');
  });

  it('沒有 ID 回空字串', () => {
    expect(roomCode(undefined)).toBe('');
    expect(roomCode('')).toBe('');
  });

  it('沒有底線的 ID 直接取前 6 碼', () => {
    expect(roomCode('abcdefgh')).toBe('ABCDEF');
  });
});
