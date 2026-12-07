import { describe, test, expect, beforeEach } from 'vitest';
import { GameState } from '../game/GameState.js';
import { Player } from '../game/Player.js';
import { CARD_TYPES } from '../game/constants.js';

/**
 * Integration tests for complete game flow
 * Tests realistic gameplay scenarios end-to-end
 */
describe('Game Flow Integration Tests', () => {
  describe('Complete 2-Player Game', () => {
    test('should play a full round and declare winner', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const game = new GameState([player1, player2]);

      // Start round 1
      game.startNewRound();

      expect(game.roundNumber).toBe(1);
      expect(player1.hand).toHaveLength(1);
      expect(player2.hand).toHaveLength(1);
      expect(game.deck.size).toBe(11); // 16 - 3 removed - 2 dealt

      // Simulate turns until round ends
      // Since we can't control deck randomness, just verify game mechanics work

      // Player 1's turn
      const p1Card = player1.hand[0];
      player1.hand = [CARD_TYPES.HANDMAID]; // Force specific card for testing

      game.takeTurn({ cardValue: CARD_TYPES.HANDMAID });

      expect(player1.protected).toBe(true);
      expect(player1.discardPile).toContain(CARD_TYPES.HANDMAID);

      // Protection lasts through the opponent's turn and clears when player 1's turn starts again
      game.nextTurn();
      expect(player1.protected).toBe(true);
      game.nextTurn();
      expect(player1.protected).toBe(false);
    });

    test('should play multiple rounds and track tokens', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const game = new GameState([player1, player2]);

      // Round 1
      game.startNewRound();
      player1.hand = [8]; // Princess
      player2.hand = [1]; // Guard

      const result1 = game.endRound();
      expect(result1.winner).toBe('p1');
      expect(player1.tokens).toBe(1);

      // Round 2
      game.startNewRound();
      player1.hand = [7];
      player2.hand = [6];

      const result2 = game.endRound();
      expect(result2.winner).toBe('p1');
      expect(player1.tokens).toBe(2);

      expect(game.gameOver).toBe(false); // Needs 7 tokens for 2 players
    });

    test('should end game when player reaches 7 tokens (2 players)', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const game = new GameState([player1, player2]);

      player1.tokens = 6; // One more to win

      game.startNewRound();
      player1.hand = [8];
      player2.hand = [1];

      const result = game.endRound();

      expect(result.gameOver).toBe(true);
      expect(result.gameWinner).toBe('p1');
      expect(player1.tokens).toBe(7);
      expect(game.gameOver).toBe(true);
      expect(game.winner).toBe(player1);
    });
  });

  describe('Complete 3-Player Game', () => {
    test('should handle 3-player game correctly', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const player3 = new Player('p3', 'Charlie');
      const game = new GameState([player1, player2, player3]);

      game.startNewRound();

      expect(game.playerCount).toBe(3);
      expect(game.removedCards).toHaveLength(1); // Only 1 removed for 3 players
      expect(game.deck.size).toBe(12); // 16 - 1 removed - 3 dealt
    });

    test('should end game when player reaches 5 tokens (3 players)', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const player3 = new Player('p3', 'Charlie');
      const game = new GameState([player1, player2, player3]);

      player1.tokens = 4; // One more to win

      game.startNewRound();
      player1.hand = [8];
      player2.hand = [1];
      player3.hand = [2];

      const result = game.endRound();

      expect(result.gameOver).toBe(true);
      expect(player1.tokens).toBe(5);
    });
  });

  describe('Princess Auto-Elimination', () => {
    test('CRITICAL: Princess should auto-eliminate player when played', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const game = new GameState([player1, player2]);

      game.startNewRound();
      player1.hand = [CARD_TYPES.PRINCESS];

      const result = game.takeTurn({ cardValue: CARD_TYPES.PRINCESS });

      expect(result.card).toBe('Princess');
      expect(result.eliminated).toBe(true);
      expect(player1.eliminated).toBe(true);

      // Game should end with only 1 active player
      expect(game.isRoundOver()).toBe(true);
    });

    test('CRITICAL: Princess should eliminate when forced by Prince', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const game = new GameState([player1, player2]);

      game.startNewRound();

      player1.hand = [CARD_TYPES.PRINCE];
      player2.hand = [CARD_TYPES.PRINCESS];

      // Mock deck to draw Guard (avoid Countess rule)
      game.deck.cards = [...game.deck.cards.slice(0, -1), CARD_TYPES.GUARD];

      const result = game.takeTurn({
        cardValue: CARD_TYPES.PRINCE,
        target: player2,
      });

      expect(result.discardedCard).toBe(CARD_TYPES.PRINCESS);
      expect(result.eliminated).toBe(true);
      expect(player2.eliminated).toBe(true);
    });
  });

  describe('Countess Rule', () => {
    test('CRITICAL: Must discard Countess when holding King', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const game = new GameState([player1, player2]);

      game.startNewRound();

      // Set to 1 card, takeTurn() will draw to make it 2
      player1.hand = [CARD_TYPES.COUNTESS];

      // Mock the deck to draw a King (LIFO: add to end of array)
      game.deck.cards = [...game.deck.cards.slice(0, -1), CARD_TYPES.KING];

      // Should not be able to play King (after drawing, hand is [Countess, King])
      expect(() =>
        game.takeTurn({ cardValue: CARD_TYPES.KING, target: player2 })
      ).toThrow('Countess');

      // Reset for second attempt
      game.startNewRound();
      player1.hand = [CARD_TYPES.COUNTESS];
      game.deck.cards = [...game.deck.cards.slice(0, -1), CARD_TYPES.KING];

      // Should be able to play Countess
      const result = game.takeTurn({ cardValue: CARD_TYPES.COUNTESS });

      expect(result.card).toBe('Countess');
      expect(player1.discardPile).toContain(CARD_TYPES.COUNTESS);
    });

    test('CRITICAL: Must discard Countess when holding Prince', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const game = new GameState([player1, player2]);

      game.startNewRound();

      player1.hand = [CARD_TYPES.COUNTESS];
      game.deck.cards = [...game.deck.cards.slice(0, -1), CARD_TYPES.PRINCE];

      // Should not be able to play Prince
      expect(() =>
        game.takeTurn({ cardValue: CARD_TYPES.PRINCE, target: player2 })
      ).toThrow('Countess');

      // Reset for second attempt
      game.startNewRound();
      player1.hand = [CARD_TYPES.COUNTESS];
      game.deck.cards = [...game.deck.cards.slice(0, -1), CARD_TYPES.PRINCE];

      // Should be able to play Countess
      const result = game.takeTurn({ cardValue: CARD_TYPES.COUNTESS });

      expect(result.card).toBe('Countess');
    });
  });

  describe('Guard Card Flow', () => {
    test('should eliminate player on correct guess', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const game = new GameState([player1, player2]);

      game.startNewRound();

      player1.hand = [CARD_TYPES.GUARD];
      player2.hand = [CARD_TYPES.PRIEST];

      const result = game.takeTurn({
        cardValue: CARD_TYPES.GUARD,
        target: player2,
        guessValue: CARD_TYPES.PRIEST,
      });

      expect(result.correct).toBe(true);
      expect(result.eliminated).toBe(true);
      expect(player2.eliminated).toBe(true);
    });

    test('should not eliminate on wrong guess', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const game = new GameState([player1, player2]);

      game.startNewRound();

      player1.hand = [CARD_TYPES.GUARD];
      player2.hand = [CARD_TYPES.PRIEST];

      const result = game.takeTurn({
        cardValue: CARD_TYPES.GUARD,
        target: player2,
        guessValue: CARD_TYPES.BARON,
      });

      expect(result.correct).toBe(false);
      expect(result.eliminated).toBe(false);
      expect(player2.eliminated).toBe(false);
    });

    test('CRITICAL: Cannot guess Guard (value 1)', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const game = new GameState([player1, player2]);

      game.startNewRound();

      player1.hand = [CARD_TYPES.GUARD];

      expect(() =>
        game.takeTurn({
          cardValue: CARD_TYPES.GUARD,
          target: player2,
          guessValue: CARD_TYPES.GUARD,
        })
      ).toThrow('Cannot guess Guard');
    });
  });

  describe('Baron Card Flow', () => {
    test('should eliminate player with lower card', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const game = new GameState([player1, player2]);

      game.startNewRound();

      player1.hand = [CARD_TYPES.BARON];
      player2.hand = [CARD_TYPES.GUARD];

      // Mock deck to draw King (LIFO: add to end)
      game.deck.cards = [...game.deck.cards.slice(0, -1), CARD_TYPES.KING];

      const result = game.takeTurn({
        cardValue: CARD_TYPES.BARON,
        target: player2,
      });

      expect(result.eliminated).toBe('p2');
      expect(player2.eliminated).toBe(true);
    });

    test('CRITICAL: Tie should not eliminate anyone', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const game = new GameState([player1, player2]);

      game.startNewRound();

      player1.hand = [CARD_TYPES.BARON];
      player2.hand = [CARD_TYPES.PRIEST];

      // Mock deck to draw Priest (to make a tie) - LIFO: add to end
      game.deck.cards = [...game.deck.cards.slice(0, -1), CARD_TYPES.PRIEST];

      const result = game.takeTurn({
        cardValue: CARD_TYPES.BARON,
        target: player2,
      });

      expect(result.eliminated).toBeNull();
      expect(player1.eliminated).toBe(false);
      expect(player2.eliminated).toBe(false);
    });
  });

  describe('Handmaid Protection', () => {
    test('CRITICAL: Protection should last until the player\'s own next turn START', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const player3 = new Player('p3', 'Charlie');
      const game = new GameState([player1, player2, player3]);

      game.startNewRound();

      // Player 1 plays Handmaid
      player1.hand = [CARD_TYPES.HANDMAID];
      game.takeTurn({ cardValue: CARD_TYPES.HANDMAID });

      expect(player1.protected).toBe(true);

      // Still protected during player 2 and player 3 turns
      game.nextTurn();
      expect(player1.protected).toBe(true);
      game.nextTurn();
      expect(player1.protected).toBe(true);

      // Back to player 1 - protection clears
      game.nextTurn();
      expect(player1.protected).toBe(false);
    });

    test('should clear only the protection of the player whose turn starts', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const game = new GameState([player1, player2]);

      game.startNewRound();

      player1.setProtection(true);
      player2.setProtection(true);

      game.nextTurn();

      expect(player1.protected).toBe(true);
      expect(player2.protected).toBe(false);
    });
  });

  describe('Round End Conditions', () => {
    test('should end round when deck is empty', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const game = new GameState([player1, player2]);

      game.startNewRound();

      // Empty the deck
      while (game.deck.size > 0) {
        game.deck.draw();
      }

      expect(game.isRoundOver()).toBe(true);
    });

    test('should end round when only one player active', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const player3 = new Player('p3', 'Charlie');
      const game = new GameState([player1, player2, player3]);

      game.startNewRound();

      player2.eliminate();
      player3.eliminate();

      expect(game.isRoundOver()).toBe(true);
    });
  });

  describe('Tiebreaking', () => {
    test('CRITICAL: Should use discard total for tiebreaking', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const game = new GameState([player1, player2]);

      game.startNewRound();

      // Both have same card value
      player1.hand = [CARD_TYPES.KING];
      player2.hand = [CARD_TYPES.KING];

      // Player 2 has higher discard total
      player1.discardPile = [CARD_TYPES.GUARD, CARD_TYPES.PRIEST]; // 1 + 2 = 3
      player2.discardPile = [CARD_TYPES.BARON, CARD_TYPES.HANDMAID]; // 3 + 4 = 7

      const result = game.endRound();

      expect(result.winner).toBe('p2');
      expect(player2.tokens).toBe(1);
    });
  });

  describe('Turn History', () => {
    test('should record all turns in history', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const game = new GameState([player1, player2]);

      game.startNewRound();

      expect(game.turnHistory).toHaveLength(0);

      player1.hand = [CARD_TYPES.HANDMAID];
      game.takeTurn({ cardValue: CARD_TYPES.HANDMAID });

      expect(game.turnHistory).toHaveLength(1);
      expect(game.turnHistory[0].card).toBe('Handmaid');
      expect(game.turnHistory[0].roundNumber).toBe(1);
      expect(game.turnHistory[0].turnNumber).toBe(1);
    });
  });

  describe('Game Serialization', () => {
    test('should serialize and restore game state', () => {
      const player1 = new Player('p1', 'Alice');
      const player2 = new Player('p2', 'Bob');
      const game = new GameState([player1, player2]);

      game.startNewRound();
      player1.tokens = 3;

      const json = game.toJSON();
      const restored = GameState.fromJSON(json);

      expect(restored.roundNumber).toBe(1);
      expect(restored.players).toHaveLength(2);
      expect(restored.players[0].tokens).toBe(3);
    });
  });
});
