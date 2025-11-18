import { describe, test, expect, beforeEach } from 'vitest';
import {
  guard,
  priest,
  baron,
  handmaid,
  prince,
  king,
  countess,
  princess,
  executeCardEffect,
} from '../game/cardEffects.js';
import { Player } from '../game/Player.js';
import { Deck } from '../game/Deck.js';
import { CARD_TYPES } from '../game/constants.js';

describe('Card Effects', () => {
  let player1, player2, gameState;

  beforeEach(() => {
    player1 = new Player('p1', 'Alice');
    player2 = new Player('p2', 'Bob');

    const deck = new Deck();
    deck.shuffle();

    gameState = {
      deck,
      removedCards: [],
      players: [player1, player2],
    };
  });

  describe('Guard (1)', () => {
    beforeEach(() => {
      player1.hand = [CARD_TYPES.GUARD];
      player2.hand = [CARD_TYPES.PRIEST];
    });

    test('should eliminate target on correct guess', () => {
      const result = guard(player1, player2, CARD_TYPES.PRIEST, gameState);

      expect(result.correct).toBe(true);
      expect(result.eliminated).toBe(true);
      expect(player2.eliminated).toBe(true);
    });

    test('should not eliminate on incorrect guess', () => {
      const result = guard(player1, player2, CARD_TYPES.BARON, gameState);

      expect(result.correct).toBe(false);
      expect(result.eliminated).toBe(false);
      expect(player2.eliminated).toBe(false);
    });

    test('CRITICAL: should throw error when guessing Guard (1)', () => {
      expect(() => guard(player1, player2, CARD_TYPES.GUARD, gameState)).toThrow(
        'Cannot guess Guard'
      );
    });

    test('should throw error without target', () => {
      expect(() => guard(player1, null, CARD_TYPES.PRIEST, gameState)).toThrow(
        'requires target'
      );
    });

    test('should throw error without guess value', () => {
      expect(() => guard(player1, player2, null, gameState)).toThrow(
        'requires target and guess'
      );
    });

    test('should return result with all required fields', () => {
      const result = guard(player1, player2, CARD_TYPES.BARON, gameState);

      expect(result).toHaveProperty('card', 'Guard');
      expect(result).toHaveProperty('playerId', 'p1');
      expect(result).toHaveProperty('targetId', 'p2');
      expect(result).toHaveProperty('guessValue', CARD_TYPES.BARON);
      expect(result).toHaveProperty('correct');
      expect(result).toHaveProperty('eliminated');
    });
  });

  describe('Priest (2)', () => {
    beforeEach(() => {
      player1.hand = [CARD_TYPES.PRIEST];
      player2.hand = [CARD_TYPES.PRINCESS];
    });

    test('should reveal target card without modifying it', () => {
      const result = priest(player1, player2, null, gameState);

      expect(result.revealedCard).toBe(CARD_TYPES.PRINCESS);
      expect(player2.hand).toEqual([CARD_TYPES.PRINCESS]);
      expect(player2.eliminated).toBe(false);
    });

    test('should throw error without target', () => {
      expect(() => priest(player1, null, null, gameState)).toThrow(
        'requires a target'
      );
    });

    test('should return result with revealed card', () => {
      const result = priest(player1, player2, null, gameState);

      expect(result).toHaveProperty('card', 'Priest');
      expect(result).toHaveProperty('playerId', 'p1');
      expect(result).toHaveProperty('targetId', 'p2');
      expect(result).toHaveProperty('revealedCard', CARD_TYPES.PRINCESS);
    });
  });

  describe('Baron (3)', () => {
    test('should eliminate player with lower card (target lower)', () => {
      player1.hand = [CARD_TYPES.KING];
      player2.hand = [CARD_TYPES.PRIEST];

      const result = baron(player1, player2, null, gameState);

      expect(result.eliminated).toBe('p2');
      expect(player2.eliminated).toBe(true);
      expect(player1.eliminated).toBe(false);
    });

    test('should eliminate player with lower card (player lower)', () => {
      player1.hand = [CARD_TYPES.GUARD];
      player2.hand = [CARD_TYPES.BARON];

      const result = baron(player1, player2, null, gameState);

      expect(result.eliminated).toBe('p1');
      expect(player1.eliminated).toBe(true);
      expect(player2.eliminated).toBe(false);
    });

    test('CRITICAL: should not eliminate anyone on tie', () => {
      player1.hand = [CARD_TYPES.PRIEST];
      player2.hand = [CARD_TYPES.PRIEST];

      const result = baron(player1, player2, null, gameState);

      expect(result.eliminated).toBeNull();
      expect(player1.eliminated).toBe(false);
      expect(player2.eliminated).toBe(false);
    });

    test('should throw error without target', () => {
      player1.hand = [CARD_TYPES.BARON];
      expect(() => baron(player1, null, null, gameState)).toThrow(
        'requires a target'
      );
    });

    test('should return comparison details', () => {
      player1.hand = [CARD_TYPES.KING];
      player2.hand = [CARD_TYPES.GUARD];

      const result = baron(player1, player2, null, gameState);

      expect(result).toHaveProperty('card', 'Baron');
      expect(result).toHaveProperty('playerCard', CARD_TYPES.KING);
      expect(result).toHaveProperty('targetCard', CARD_TYPES.GUARD);
      expect(result).toHaveProperty('eliminated', 'p2');
    });
  });

  describe('Handmaid (4)', () => {
    test('should set protection on player', () => {
      player1.hand = [CARD_TYPES.HANDMAID];

      const result = handmaid(player1, null, null, gameState);

      expect(player1.protected).toBe(true);
      expect(result.protected).toBe(true);
    });

    test('should return result with protection status', () => {
      player1.hand = [CARD_TYPES.HANDMAID];

      const result = handmaid(player1, null, null, gameState);

      expect(result).toHaveProperty('card', 'Handmaid');
      expect(result).toHaveProperty('playerId', 'p1');
      expect(result).toHaveProperty('protected', true);
    });

    test('should not require target or guess', () => {
      player1.hand = [CARD_TYPES.HANDMAID];

      expect(() => handmaid(player1, null, null, gameState)).not.toThrow();
    });
  });

  describe('Prince (5)', () => {
    test('should force target to discard and draw new card', () => {
      player1.hand = [CARD_TYPES.PRINCE];
      player2.hand = [CARD_TYPES.GUARD];

      const result = prince(player1, player2, null, gameState);

      expect(result.discardedCard).toBe(CARD_TYPES.GUARD);
      expect(player2.discardPile).toContain(CARD_TYPES.GUARD);
      expect(player2.hand).toHaveLength(1);
      expect(result.drewCard).toBeDefined();
      expect(player2.hand[0]).toBe(result.drewCard);
    });

    test('CRITICAL: should eliminate target if Princess is discarded', () => {
      player1.hand = [CARD_TYPES.PRINCE];
      player2.hand = [CARD_TYPES.PRINCESS];

      const result = prince(player1, player2, null, gameState);

      expect(result.discardedCard).toBe(CARD_TYPES.PRINCESS);
      expect(result.eliminated).toBe(true);
      expect(player2.eliminated).toBe(true);
      expect(player2.hand).toHaveLength(0);
    });

    test('CRITICAL: should draw from removed cards if deck empty', () => {
      player1.hand = [CARD_TYPES.PRINCE];
      player2.hand = [CARD_TYPES.GUARD];

      // Empty the deck
      while (gameState.deck.size > 0) {
        gameState.deck.draw();
      }

      gameState.removedCards = [CARD_TYPES.KING];

      const result = prince(player1, player2, null, gameState);

      expect(result.drewCard).toBe(CARD_TYPES.KING);
      expect(player2.hand[0]).toBe(CARD_TYPES.KING);
      expect(gameState.removedCards).toHaveLength(0);
    });

    test('should throw error if no cards available', () => {
      player1.hand = [CARD_TYPES.PRINCE];
      player2.hand = [CARD_TYPES.GUARD];

      // Empty deck and removed cards
      while (gameState.deck.size > 0) {
        gameState.deck.draw();
      }
      gameState.removedCards = [];

      expect(() => prince(player1, player2, null, gameState)).toThrow(
        'No cards available'
      );
    });

    test('should allow targeting self', () => {
      player1.hand = [CARD_TYPES.BARON]; // Player1 has Baron in hand

      const result = prince(player1, player1, null, gameState);

      expect(result.targetId).toBe('p1');
      expect(result.discardedCard).toBe(CARD_TYPES.BARON);
      expect(player1.hand).toHaveLength(1); // Drew new card
    });

    test('should throw error without target', () => {
      player1.hand = [CARD_TYPES.PRINCE];
      expect(() => prince(player1, null, null, gameState)).toThrow(
        'requires a target'
      );
    });

    test('should throw error without game state', () => {
      player1.hand = [CARD_TYPES.PRINCE];
      player2.hand = [CARD_TYPES.GUARD];
      expect(() => prince(player1, player2, null, null)).toThrow(
        'requires game state'
      );
    });
  });

  describe('King (6)', () => {
    test('should swap hands between players', () => {
      player1.hand = [CARD_TYPES.KING];
      player2.hand = [CARD_TYPES.GUARD];

      // Remove King to simulate it being played
      player1.removeCard(CARD_TYPES.KING);
      player1.hand = [CARD_TYPES.BARON]; // Give different card

      const result = king(player1, player2, null, gameState);

      expect(result.swapped).toBe(true);
      expect(player1.hand[0]).toBe(CARD_TYPES.GUARD);
      expect(player2.hand[0]).toBe(CARD_TYPES.BARON);
    });

    test('should throw error without target', () => {
      player1.hand = [CARD_TYPES.KING];
      expect(() => king(player1, null, null, gameState)).toThrow(
        'requires a target'
      );
    });

    test('should return swap confirmation', () => {
      player1.hand = [CARD_TYPES.PRINCESS];
      player2.hand = [CARD_TYPES.COUNTESS];

      const result = king(player1, player2, null, gameState);

      expect(result).toHaveProperty('card', 'King');
      expect(result).toHaveProperty('playerId', 'p1');
      expect(result).toHaveProperty('targetId', 'p2');
      expect(result).toHaveProperty('swapped', true);
    });
  });

  describe('Countess (7)', () => {
    test('should have no effect', () => {
      player1.hand = [CARD_TYPES.COUNTESS];

      const result = countess(player1, null, null, gameState);

      expect(result.effect).toBe('none');
      expect(player1.eliminated).toBe(false);
      expect(player1.protected).toBe(false);
    });

    test('should return result with no effect', () => {
      player1.hand = [CARD_TYPES.COUNTESS];

      const result = countess(player1, null, null, gameState);

      expect(result).toHaveProperty('card', 'Countess');
      expect(result).toHaveProperty('playerId', 'p1');
      expect(result).toHaveProperty('effect', 'none');
    });
  });

  describe('Princess (8)', () => {
    test('should eliminate player', () => {
      player1.hand = [CARD_TYPES.PRINCESS];

      const result = princess(player1, null, null, gameState);

      expect(result.eliminated).toBe(true);
      expect(player1.eliminated).toBe(true);
    });

    test('should return elimination result', () => {
      player1.hand = [CARD_TYPES.PRINCESS];

      const result = princess(player1, null, null, gameState);

      expect(result).toHaveProperty('card', 'Princess');
      expect(result).toHaveProperty('playerId', 'p1');
      expect(result).toHaveProperty('eliminated', true);
    });
  });

  describe('executeCardEffect', () => {
    test('should execute Guard effect', () => {
      player1.hand = [CARD_TYPES.GUARD];
      player2.hand = [CARD_TYPES.PRIEST];

      const result = executeCardEffect(
        CARD_TYPES.GUARD,
        player1,
        player2,
        CARD_TYPES.PRIEST,
        gameState
      );

      expect(result.card).toBe('Guard');
      expect(result.correct).toBe(true);
    });

    test('should execute Handmaid effect', () => {
      player1.hand = [CARD_TYPES.HANDMAID];

      const result = executeCardEffect(
        CARD_TYPES.HANDMAID,
        player1,
        null,
        null,
        gameState
      );

      expect(result.card).toBe('Handmaid');
      expect(player1.protected).toBe(true);
    });

    test('should execute Prince effect', () => {
      player1.hand = [CARD_TYPES.PRINCE];
      player2.hand = [CARD_TYPES.BARON];

      const result = executeCardEffect(
        CARD_TYPES.PRINCE,
        player1,
        player2,
        null,
        gameState
      );

      expect(result.card).toBe('Prince');
      expect(result.discardedCard).toBe(CARD_TYPES.BARON);
    });

    test('should throw error for invalid card value', () => {
      expect(() =>
        executeCardEffect(0, player1, player2, null, gameState)
      ).toThrow('Invalid card value');

      expect(() =>
        executeCardEffect(9, player1, player2, null, gameState)
      ).toThrow('Invalid card value');
    });

    test('should execute all 8 card effects', () => {
      const testCases = [
        { card: 1, name: 'Guard' },
        { card: 2, name: 'Priest' },
        { card: 3, name: 'Baron' },
        { card: 4, name: 'Handmaid' },
        { card: 5, name: 'Prince' },
        { card: 6, name: 'King' },
        { card: 7, name: 'Countess' },
        { card: 8, name: 'Princess' },
      ];

      testCases.forEach(({ card, name }) => {
        const p1 = new Player('p1', 'Alice');
        const p2 = new Player('p2', 'Bob');
        p1.hand = [card];
        p2.hand = [CARD_TYPES.GUARD];

        const gs = {
          deck: new Deck(),
          removedCards: [],
          players: [p1, p2],
        };

        let result;
        if (card === 1) {
          result = executeCardEffect(card, p1, p2, 2, gs);
        } else if ([2, 3, 6].includes(card)) {
          result = executeCardEffect(card, p1, p2, null, gs);
        } else if (card === 5) {
          result = executeCardEffect(card, p1, p2, null, gs);
        } else {
          result = executeCardEffect(card, p1, null, null, gs);
        }

        expect(result.card).toBe(name);
      });
    });
  });
});
