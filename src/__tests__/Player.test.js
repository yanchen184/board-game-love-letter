import { describe, test, expect, beforeEach } from 'vitest';
import { Player } from '../game/Player.js';
import { CARD_TYPES } from '../game/constants.js';

describe('Player', () => {
  let player;

  beforeEach(() => {
    player = new Player('player1', 'Alice');
  });

  describe('Constructor', () => {
    test('should create player with valid id and name', () => {
      expect(player.id).toBe('player1');
      expect(player.name).toBe('Alice');
      expect(player.hand).toEqual([]);
      expect(player.discardPile).toEqual([]);
      expect(player.tokens).toBe(0);
      expect(player.eliminated).toBe(false);
      expect(player.protected).toBe(false);
    });

    test('should trim whitespace from name', () => {
      const p = new Player('p2', '  Bob  ');
      expect(p.name).toBe('Bob');
    });

    test('should throw error for missing ID', () => {
      expect(() => new Player('', 'Alice')).toThrow('Player ID is required');
      expect(() => new Player(null, 'Alice')).toThrow('Player ID is required');
    });

    test('should throw error for missing name', () => {
      expect(() => new Player('p1', '')).toThrow('Player name is required');
      expect(() => new Player('p1', '  ')).toThrow('Player name is required');
      expect(() => new Player('p1', null)).toThrow('Player name is required');
    });
  });

  describe('Add Card', () => {
    test('should add card to empty hand', () => {
      player.addCard(CARD_TYPES.GUARD);
      expect(player.hand).toEqual([1]);
      expect(player.getHandSize()).toBe(1);
    });

    test('should add multiple cards up to max', () => {
      player.addCard(CARD_TYPES.GUARD);
      player.addCard(CARD_TYPES.PRIEST);
      expect(player.hand).toEqual([1, 2]);
      expect(player.getHandSize()).toBe(2);
    });

    test('should throw error when hand is full', () => {
      player.addCard(CARD_TYPES.GUARD);
      player.addCard(CARD_TYPES.PRIEST);

      expect(() => player.addCard(CARD_TYPES.BARON)).toThrow('Hand is full');
    });

    test('should throw error for invalid card value', () => {
      expect(() => player.addCard(0)).toThrow('Invalid card value');
      expect(() => player.addCard(9)).toThrow('Invalid card value');
      expect(() => player.addCard('card')).toThrow('Invalid card value');
    });
  });

  describe('Remove Card', () => {
    beforeEach(() => {
      player.addCard(CARD_TYPES.GUARD);
      player.addCard(CARD_TYPES.PRIEST);
    });

    test('should remove card from hand', () => {
      const removed = player.removeCard(CARD_TYPES.GUARD);

      expect(removed).toBe(1);
      expect(player.hand).toEqual([2]);
      expect(player.getHandSize()).toBe(1);
    });

    test('should remove correct card when hand has duplicates', () => {
      player.hand = [1, 1, 2];
      player.removeCard(1);

      expect(player.hand).toEqual([1, 2]); // Removes first occurrence
    });

    test('should throw error if card not in hand', () => {
      expect(() => player.removeCard(CARD_TYPES.PRINCESS)).toThrow(
        'Card 8 not in hand'
      );
    });

    test('should throw error if hand is empty', () => {
      player.hand = [];
      expect(() => player.removeCard(CARD_TYPES.GUARD)).toThrow();
    });
  });

  describe('Discard Card', () => {
    beforeEach(() => {
      player.addCard(CARD_TYPES.GUARD);
      player.addCard(CARD_TYPES.PRIEST);
    });

    test('should move card from hand to discard pile', () => {
      player.discard(CARD_TYPES.GUARD);

      expect(player.hand).toEqual([2]);
      expect(player.discardPile).toEqual([1]);
    });

    test('should handle multiple discards', () => {
      player.discard(CARD_TYPES.GUARD);
      player.discard(CARD_TYPES.PRIEST);

      expect(player.hand).toEqual([]);
      expect(player.discardPile).toEqual([1, 2]);
    });

    test('should throw error if card not in hand', () => {
      expect(() => player.discard(CARD_TYPES.BARON)).toThrow();
    });
  });

  describe('Discard Total', () => {
    test('should return 0 for empty discard pile', () => {
      expect(player.getDiscardTotal()).toBe(0);
    });

    test('should sum all discarded cards', () => {
      player.hand = [1, 2, 3];
      player.discard(1);
      player.discard(2);
      player.discard(3);

      expect(player.getDiscardTotal()).toBe(6); // 1 + 2 + 3
    });

    test('should update as cards are discarded', () => {
      player.hand = [8, 7];
      player.discard(8);
      expect(player.getDiscardTotal()).toBe(8);

      player.discard(7);
      expect(player.getDiscardTotal()).toBe(15); // 8 + 7
    });
  });

  describe('Has Card', () => {
    beforeEach(() => {
      player.addCard(CARD_TYPES.GUARD);
      player.addCard(CARD_TYPES.PRIEST);
    });

    test('should return true if card is in hand', () => {
      expect(player.hasCard(CARD_TYPES.GUARD)).toBe(true);
      expect(player.hasCard(CARD_TYPES.PRIEST)).toBe(true);
    });

    test('should return false if card is not in hand', () => {
      expect(player.hasCard(CARD_TYPES.BARON)).toBe(false);
      expect(player.hasCard(CARD_TYPES.PRINCESS)).toBe(false);
    });

    test('should return false for empty hand', () => {
      player.hand = [];
      expect(player.hasCard(CARD_TYPES.GUARD)).toBe(false);
    });
  });

  describe('Get Hand and Discard Pile', () => {
    test('getHand should return copy of hand', () => {
      player.hand = [1, 2];
      const hand = player.getHand();

      expect(hand).toEqual([1, 2]);
      expect(hand).not.toBe(player.hand); // Different reference

      hand.push(3);
      expect(player.hand).toEqual([1, 2]); // Original unchanged
    });

    test('getDiscardPile should return copy', () => {
      player.discardPile = [3, 4];
      const discard = player.getDiscardPile();

      expect(discard).toEqual([3, 4]);
      expect(discard).not.toBe(player.discardPile);

      discard.push(5);
      expect(player.discardPile).toEqual([3, 4]);
    });
  });

  describe('Tokens', () => {
    test('should start with 0 tokens', () => {
      expect(player.tokens).toBe(0);
    });

    test('should add tokens', () => {
      player.addToken();
      expect(player.tokens).toBe(1);

      player.addToken(2);
      expect(player.tokens).toBe(3);
    });

    test('should throw error for negative tokens', () => {
      expect(() => player.addToken(-1)).toThrow('Cannot add negative tokens');
    });
  });

  describe('Reset For New Round', () => {
    test('should clear hand and discard pile', () => {
      player.hand = [1, 2];
      player.discardPile = [3, 4, 5];
      player.eliminated = true;
      player.protected = true;
      player.tokens = 3;

      player.resetForNewRound();

      expect(player.hand).toEqual([]);
      expect(player.discardPile).toEqual([]);
      expect(player.eliminated).toBe(false);
      expect(player.protected).toBe(false);
      expect(player.tokens).toBe(3); // Tokens preserved
      expect(player.id).toBe('player1'); // ID preserved
      expect(player.name).toBe('Alice'); // Name preserved
    });
  });

  describe('Elimination', () => {
    test('should eliminate player', () => {
      player.eliminate();
      expect(player.eliminated).toBe(true);
    });

    test('should clear protection when eliminated', () => {
      player.protected = true;
      player.eliminate();

      expect(player.eliminated).toBe(true);
      expect(player.protected).toBe(false);
    });

    test('isActive should return false when eliminated', () => {
      expect(player.isActive()).toBe(true);
      player.eliminate();
      expect(player.isActive()).toBe(false);
    });
  });

  describe('Protection', () => {
    test('should set protection', () => {
      player.setProtection(true);
      expect(player.protected).toBe(true);
    });

    test('should default to true', () => {
      player.setProtection();
      expect(player.protected).toBe(true);
    });

    test('should clear protection', () => {
      player.setProtection(true);
      player.clearProtection();
      expect(player.protected).toBe(false);
    });

    test('should allow setting to false explicitly', () => {
      player.protected = true;
      player.setProtection(false);
      expect(player.protected).toBe(false);
    });
  });

  describe('Is Targetable', () => {
    test('should be targetable by default', () => {
      expect(player.isTargetable()).toBe(true);
    });

    test('should not be targetable when protected', () => {
      player.setProtection(true);
      expect(player.isTargetable()).toBe(false);
    });

    test('should not be targetable when eliminated', () => {
      player.eliminate();
      expect(player.isTargetable()).toBe(false);
    });

    test('should not be targetable when both protected and eliminated', () => {
      player.setProtection(true);
      player.eliminate();
      expect(player.isTargetable()).toBe(false);
    });

    test('should be targetable after clearing protection', () => {
      player.setProtection(true);
      expect(player.isTargetable()).toBe(false);

      player.clearProtection();
      expect(player.isTargetable()).toBe(true);
    });
  });

  describe('toString and toJSON', () => {
    test('toString should include name, id, tokens, and hand size', () => {
      player.tokens = 2;
      player.hand = [1, 2];

      const str = player.toString();
      expect(str).toContain('Alice');
      expect(str).toContain('player1');
      expect(str).toContain('2 tokens');
      expect(str).toContain('2 cards');
    });

    test('toJSON should include all state by default', () => {
      player.hand = [1, 2];
      player.discardPile = [3];
      player.tokens = 1;

      const json = player.toJSON();

      expect(json.id).toBe('player1');
      expect(json.name).toBe('Alice');
      expect(json.hand).toEqual([1, 2]);
      expect(json.handSize).toBe(2);
      expect(json.discardPile).toEqual([3]);
      expect(json.tokens).toBe(1);
      expect(json.eliminated).toBe(false);
      expect(json.protected).toBe(false);
    });

    test('toJSON should hide hand when hideHand=true', () => {
      player.hand = [1, 2];

      const json = player.toJSON(true);

      expect(json.hand).toEqual(['?']);
      expect(json.handSize).toBe(2); // Size still visible
    });
  });

  describe('Equals', () => {
    test('should return true for same ID', () => {
      const player2 = new Player('player1', 'Bob');
      expect(player.equals(player2)).toBe(true);
    });

    test('should return false for different ID', () => {
      const player2 = new Player('player2', 'Alice');
      expect(player.equals(player2)).toBe(false);
    });

    test('should return false for non-Player objects', () => {
      expect(player.equals('player1')).toBe(false);
      expect(player.equals({ id: 'player1' })).toBe(false);
      expect(player.equals(null)).toBe(false);
    });
  });

  describe('fromJSON', () => {
    test('should create player from JSON data', () => {
      const data = {
        id: 'p2',
        name: 'Bob',
        hand: [3, 4],
        discardPile: [1, 2],
        tokens: 2,
        eliminated: true,
        protected: true,
      };

      const player = Player.fromJSON(data);

      expect(player.id).toBe('p2');
      expect(player.name).toBe('Bob');
      expect(player.hand).toEqual([3, 4]);
      expect(player.discardPile).toEqual([1, 2]);
      expect(player.tokens).toBe(2);
      expect(player.eliminated).toBe(true);
      expect(player.protected).toBe(true);
    });

    test('should handle minimal data', () => {
      const data = { id: 'p3', name: 'Charlie' };
      const player = Player.fromJSON(data);

      expect(player.id).toBe('p3');
      expect(player.name).toBe('Charlie');
      expect(player.hand).toEqual([]);
      expect(player.discardPile).toEqual([]);
      expect(player.tokens).toBe(0);
      expect(player.eliminated).toBe(false);
      expect(player.protected).toBe(false);
    });
  });
});
