import { describe, expect, it } from 'vitest';
import { DEFAULT_LOBBY_ORIGIN, describeLobbyError, lobbyOrigin } from './lobby';
import { ServerError } from './gameClient';


describe('lobbyOrigin', () => {
  it('沒設定時用正式大廳', () => {
    expect(lobbyOrigin(undefined)).toBe(DEFAULT_LOBBY_ORIGIN);
    expect(lobbyOrigin('  ')).toBe(DEFAULT_LOBBY_ORIGIN);
  });
  it('去掉空白與結尾斜線', () => {
    expect(lobbyOrigin(' http://localhost:8797/ ')).toBe('http://localhost:8797');
  });
});

describe('describeLobbyError', () => {
  it('對局伺服器拒絕時回傳伺服器原因', () => {
    expect(describeLobbyError(new ServerError('票證不是給這款遊戲的'))).toBe('票證不是給這款遊戲的');
  });
  it('大廳 SDK 錯誤回傳大廳原因', () => {
    expect(describeLobbyError(Object.assign(new Error('請先登入大廳'), { status: 401 }))).toBe('請先登入大廳');
  });
  it('其他錯誤視為連不上大廳', () => {
    expect(describeLobbyError(new TypeError('Failed to fetch dynamically imported module'))).toBe('無法連到遊戲王大廳，請稍後再試');
    expect(describeLobbyError(null)).toBe('無法連到遊戲王大廳，請稍後再試');
  });
});
