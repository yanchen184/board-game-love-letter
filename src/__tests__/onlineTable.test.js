import { describe, expect, it } from 'vitest';
import {
  lobbySummary, mergeTable, splitRoom, viewRoom,
} from '../services/onlineTable';

const card = (value) => ({ value, id: `c${value}` });

function playingRoom() {
  return {
    name: '房間',
    host: 'a',
    status: 'playing',
    maxPlayers: 2,
    players: { a: { id: 'a', name: 'A' }, b: { id: 'b', name: 'B' } },
    gameState: {
      currentPlayerIds: ['a', 'b'],
      deck: [card(1), card(2), card(3)],
      removedCard: card(8),
      players: {
        a: { id: 'a', name: 'A', hand: [card(5), card(4)], peek: { targetId: 'b', card: card(6) } },
        b: { id: 'b', name: 'B', hand: [card(6)] },
      },
    },
  };
}

describe('splitRoom', () => {
  it('moves hands, peek, deck and removed card out of public', () => {
    const { public: pub, hands, secret } = splitRoom(playingRoom());
    expect(pub.gameState.players.a).toEqual({ id: 'a', name: 'A', handCount: 2 });
    expect(pub.gameState.players.b).toEqual({ id: 'b', name: 'B', handCount: 1 });
    expect(pub.gameState.deckCount).toBe(3);
    expect(JSON.stringify(pub)).not.toMatch(/"hand"|"peek"|"deck"|removedCard/);
    expect(hands.a).toEqual({ cards: [card(5), card(4)], peek: { targetId: 'b', card: card(6) } });
    expect(hands.b).toEqual({ cards: [card(6)] });
    expect(secret).toEqual({ deck: [card(1), card(2), card(3)], removedCard: card(8) });
  });

  it('keeps a waiting room entirely public', () => {
    const waiting = { ...playingRoom(), gameState: undefined };
    delete waiting.gameState;
    expect(splitRoom({ ...waiting, status: 'waiting' })).toEqual({
      public: { ...waiting, status: 'waiting' }, hands: {}, secret: {},
    });
  });

  it('round-trips through mergeTable', () => {
    const room = playingRoom();
    expect(mergeTable(splitRoom(room))).toEqual(room);
  });
});

describe('mergeTable', () => {
  it('fills missing hands and secret with empty values', () => {
    const { public: pub } = splitRoom(playingRoom());
    const merged = mergeTable({ public: pub });
    expect(merged.gameState.players.a.hand).toEqual([]);
    expect(merged.gameState.deck).toEqual([]);
    expect(merged.gameState.removedCard).toBeNull();
  });
});

describe('viewRoom', () => {
  it('adds only the viewer hand and marks presence', () => {
    const { public: pub, hands } = splitRoom(playingRoom());
    const view = viewRoom(pub, hands.b, 'b', { b: true });
    expect(view.gameState.players.b.hand).toEqual([card(6)]);
    expect(view.gameState.players.a.hand).toBeUndefined();
    expect(view.gameState.players.a.peek).toBeUndefined();
    expect(view.players.a.isOnline).toBe(false);
    expect(view.players.b.isOnline).toBe(true);
  });

  it('shows a non-player viewer no hand at all', () => {
    const { public: pub } = splitRoom(playingRoom());
    const view = viewRoom(pub, null, 'x', null);
    expect(view.gameState.players).toEqual(pub.gameState.players);
  });
});

describe('lobbySummary', () => {
  it('counts players and defaults optional fields', () => {
    expect(lobbySummary({ name: 'R', status: 'waiting', host: 'a', maxPlayers: 3, players: { a: {}, b: {} } }))
      .toEqual({
        name: 'R', status: 'waiting', host: 'a', hostName: '', maxPlayers: 3, playerCount: 2, createdAt: 0, version: 0,
      });
  });
});
