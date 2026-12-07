import { describe, expect, it } from 'vitest';
import { DEFAULT_LOBBY_ORIGIN, describeLobbyError, isLobbyUid, lobbyOrigin } from './lobby';

const withCode = (message, code, extra = {}) => Object.assign(new Error(message), { code, ...extra });

describe('lobbyOrigin', () => {
  it('沒設定時用正式大廳', () => {
    expect(lobbyOrigin(undefined)).toBe(DEFAULT_LOBBY_ORIGIN);
    expect(lobbyOrigin('  ')).toBe(DEFAULT_LOBBY_ORIGIN);
  });
  it('去掉空白與結尾斜線', () => {
    expect(lobbyOrigin(' http://localhost:8797/ ')).toBe('http://localhost:8797');
  });
});

describe('isLobbyUid', () => {
  it('只認 lobby- 前綴', () => {
    expect(isLobbyUid('lobby-abc')).toBe(true);
    expect(isLobbyUid('anon123')).toBe(false);
    expect(isLobbyUid(undefined)).toBe(false);
  });
});

describe('describeLobbyError', () => {
  it('伺服器拒絕票證時回傳原因並去掉 HTTP 狀態碼', () => {
    expect(describeLobbyError(withCode('票證不是給這款遊戲的 [401]', 'functions/unauthenticated'))).toBe('票證不是給這款遊戲的');
  });
  it('functions 服務錯誤給通用訊息', () => {
    expect(describeLobbyError(withCode('x', 'functions/unavailable'))).toBe('登入服務暫時無法使用，請稍後再試');
    expect(describeLobbyError(withCode('x', 'functions/internal'))).toBe('登入服務暫時無法使用，請稍後再試');
  });
  it('大廳 SDK 錯誤回傳大廳原因', () => {
    expect(describeLobbyError(Object.assign(new Error('請先登入大廳'), { status: 401 }))).toBe('請先登入大廳');
  });
  it('其他錯誤視為連不上大廳', () => {
    expect(describeLobbyError(new TypeError('Failed to fetch dynamically imported module'))).toBe('無法連到遊戲王大廳，請稍後再試');
    expect(describeLobbyError(null)).toBe('無法連到遊戲王大廳，請稍後再試');
  });
});
