import { describe, expect, it } from 'vitest';
import {
  createRoomData, joinRoomData, leaveRoomData, playData, rematchData, startGameData, toggleReadyData,
} from '../services/onlineRoom';

const NOW = 1000;
const fixed = () => 0.5;

function room(maxPlayers = 3) {
  return createRoomData({ uid: 'a', roomName: ' 房 ', maxPlayers, playerName: 'A', now: NOW });
}

describe('createRoomData', () => {
  it('creates a waiting room with the host seated and ready', () => {
    const r = room();
    expect(r).toMatchObject({ name: '房', host: 'a', hostId: 'a', hostName: 'A', maxPlayers: 3, status: 'waiting' });
    expect(r.players.a).toMatchObject({ isHost: true, isReady: true });
  });

  it.each([1, 5, 2.5, 'x'])('rejects player count %s', (maxPlayers) => {
    expect(() => createRoomData({ uid: 'a', roomName: 'R', maxPlayers, playerName: 'A', now: NOW })).toThrow('2 到 4');
  });

  it('rejects a blank room name and defaults a blank player name', () => {
    expect(() => createRoomData({ uid: 'a', roomName: '  ', maxPlayers: 2, now: NOW })).toThrow('房間名稱');
    expect(createRoomData({ uid: 'a', roomName: 'R', maxPlayers: 2, playerName: ' ', now: NOW }).hostName).toBe('玩家');
  });
});

describe('joinRoomData', () => {
  it('seats a new player as not ready and is idempotent', () => {
    const joined = joinRoomData(room(), 'b', 'B', NOW + 1);
    expect(joined.players.b).toMatchObject({ isHost: false, isReady: false });
    expect(joinRoomData(joined, 'b', 'B', NOW + 2)).toBe(joined);
  });

  it('rejects a full or started room', () => {
    const full = joinRoomData(room(2), 'b', 'B', NOW);
    expect(() => joinRoomData(full, 'c', 'C', NOW)).toThrow('房間已滿');
    expect(() => joinRoomData({ ...room(), status: 'playing' }, 'c', 'C', NOW)).toThrow('遊戲進行中');
  });
});

describe('leaveRoomData', () => {
  it('hands host to the earliest remaining player', () => {
    const r = joinRoomData(joinRoomData(room(), 'c', 'C', NOW + 2), 'b', 'B', NOW + 1);
    const left = leaveRoomData(r, 'a');
    expect(left).toMatchObject({ host: 'b', hostId: 'b', hostName: 'B' });
    expect(left.players.b).toMatchObject({ isHost: true, isReady: true });
    expect(left.players.a).toBeUndefined();
  });

  it('returns null when the last player leaves and ignores non-members', () => {
    expect(leaveRoomData(room(), 'a')).toBeNull();
    const r = room();
    expect(leaveRoomData(r, 'x')).toBe(r);
  });

  it('ends a 2-player game when one player leaves', () => {
    const started = startGameData(toggleReadyData(joinRoomData(room(2), 'b', 'B', NOW + 1), 'b'), 'a', NOW, fixed);
    expect(leaveRoomData(started, 'b', fixed).status).toBe('finished');
  });
});

describe('toggleReadyData / startGameData', () => {
  it('only lets members toggle while waiting', () => {
    expect(() => toggleReadyData(room(), 'x')).toThrow('不在這個房間');
    expect(() => toggleReadyData({ ...room(), status: 'playing' }, 'a')).toThrow('已經開始');
  });

  it('requires host, 2+ players and everyone ready', () => {
    const two = joinRoomData(room(), 'b', 'B', NOW + 1);
    expect(() => startGameData(room(), 'a', NOW)).toThrow('至少需要 2');
    expect(() => startGameData(two, 'b', NOW)).toThrow('只有房主');
    expect(() => startGameData(two, 'a', NOW)).toThrow('都必須準備');
    const started = startGameData(toggleReadyData(two, 'b'), 'a', NOW, fixed);
    expect(started.status).toBe('playing');
    expect(started.gameState.currentPlayerIds).toEqual(['a', 'b']);
  });
});

describe('playData', () => {
  it('rejects non-members and games that have not started', () => {
    expect(() => playData(room(), 'x', NOW, { cardIndex: 0 })).toThrow('不在這個房間');
    expect(() => playData(room(), 'a', NOW, { cardIndex: 0 })).toThrow('尚未開始');
  });
});

describe('rematchData', () => {
  const finished = () => {
    const started = startGameData(toggleReadyData(joinRoomData(room(3), 'b', 'B', NOW + 1), 'b'), 'a', NOW, fixed);
    return { ...started, status: 'finished', finishedAt: NOW + 5 };
  };

  it('房主把已結束的房間帶回等待中，保留座位且只有房主準備', () => {
    const next = rematchData(finished(), 'a');
    expect(next.status).toBe('waiting');
    expect(next.gameState).toBeUndefined();
    expect(next.finishedAt).toBeUndefined();
    expect(next.startedAt).toBeUndefined();
    expect(Object.keys(next.players)).toEqual(['a', 'b']);
    expect(next.players.a.isReady).toBe(true);
    expect(next.players.b.isReady).toBe(false);
  });

  it('已坐到別間的玩家不保留座位', () => {
    expect(Object.keys(rematchData(finished(), 'a', ['b']).players)).toEqual(['a']);
  });

  it('非房主、非成員或未結束的房間不能再來一局', () => {
    expect(() => rematchData(finished(), 'b')).toThrow('只有房主');
    expect(() => rematchData(finished(), 'x')).toThrow('不在這個房間');
    expect(() => rematchData(room(), 'a')).toThrow('遊戲還沒結束');
  });
});
