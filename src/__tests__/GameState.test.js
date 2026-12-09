import { describe, test, expect, beforeEach } from 'vitest';
import { GameState } from '../game/GameState.js';
import { Player } from '../game/Player.js';
import { CARD_TYPES } from '../game/constants.js';

describe('GameState', () => {
  let player1, player2, player3, player4;

  beforeEach(() => {
    player1 = new Player('p1', 'Alice');
    player2 = new Player('p2', 'Bob');
    player3 = new Player('p3', 'Charlie');
    player4 = new Player('p4', 'Diana');
  });

  describe('Constructor', () => {
    test('should create game with 2 players', () => {
      const game = new GameState([player1, player2]);

      expect(game.players).toHaveLength(2);
      expect(game.playerCount).toBe(2);
      expect(game.roundNumber).toBe(0);
      expect(game.gameOver).toBe(false);
      expect(game.winner).toBeNull();
    });

    test('should create game with 4 players', () => {
      const game = new GameState([player1, player2, player3, player4]);

      expect(game.players).toHaveLength(4);
      expect(game.playerCount).toBe(4);
    });

    test('should throw error with too few players', () => {
      expect(() => new GameState([player1])).toThrow('requires 2-4 players');
    });

    test('should throw error with too many players', () => {
      const players = Array.from({ length: 5 }, (_, i) =>
        new Player(`p${i}`, `Player${i}`)
      );
      expect(() => new GameState(players)).toThrow('requires 2-4 players');
    });

    test('should throw error with invalid player objects', () => {
      expect(() => new GameState([{ id: 'p1' }, { id: 'p2' }])).toThrow(
        'must be Player instances'
      );
    });

    test('should accept options for round number', () => {
      const game = new GameState([player1, player2], { roundNumber: 5 });
      expect(game.roundNumber).toBe(5);
    });
  });

  describe('Get Current Player', () => {
    test('should return first player initially', () => {
      const game = new GameState([player1, player2]);
      expect(game.getCurrentPlayer()).toBe(player1);
    });

    test('should return correct player after index change', () => {
      const game = new GameState([player1, player2, player3]);
      game.currentPlayerIndex = 2;
      expect(game.getCurrentPlayer()).toBe(player3);
    });
  });

  describe('Get Active Players', () => {
    test('should return all players when none eliminated', () => {
      const game = new GameState([player1, player2, player3]);
      const active = game.getActivePlayers();

      expect(active).toHaveLength(3);
      expect(active).toContain(player1);
      expect(active).toContain(player2);
      expect(active).toContain(player3);
    });

    test('should exclude eliminated players', () => {
      const game = new GameState([player1, player2, player3]);
      player2.eliminate();

      const active = game.getActivePlayers();

      expect(active).toHaveLength(2);
      expect(active).toContain(player1);
      expect(active).toContain(player3);
      expect(active).not.toContain(player2);
    });

    test('should return single player when others eliminated', () => {
      const game = new GameState([player1, player2, player3]);
      player2.eliminate();
      player3.eliminate();

      const active = game.getActivePlayers();

      expect(active).toHaveLength(1);
      expect(active[0]).toBe(player1);
    });
  });

  describe('Start New Round', () => {
    test('should increment round number', () => {
      const game = new GameState([player1, player2]);
      expect(game.roundNumber).toBe(0);

      game.startNewRound();
      expect(game.roundNumber).toBe(1);

      game.startNewRound();
      expect(game.roundNumber).toBe(2);
    });

    test('should reset all players', () => {
      const game = new GameState([player1, player2]);

      // Modify player state
      player1.hand = [1, 2];
      player1.discardPile = [3, 4];
      player1.eliminated = true;
      player1.protected = true;
      player2.hand = [5];

      game.startNewRound();

      // Players should be reset
      expect(player1.hand).toHaveLength(1); // Dealt one card
      expect(player1.discardPile).toEqual([]);
      expect(player1.eliminated).toBe(false);
      expect(player1.protected).toBe(false);
      expect(player2.hand).toHaveLength(1);
    });

    test('should create new shuffled deck', () => {
      const game = new GameState([player1, player2]);
      game.startNewRound();

      expect(game.deck.size).toBeGreaterThan(0);
      expect(game.deck.size).toBeLessThan(16); // Some cards dealt and removed
    });

    test('CRITICAL: should remove 4 cards for 2 players (1 face-down + 3 face-up)', () => {
      const game = new GameState([player1, player2]);
      game.startNewRound();

      expect(game.removedCards).toHaveLength(4);
      // 16 cards - 4 removed - 2 dealt = 10 remaining
      expect(game.deck.size).toBe(10);
    });

    test('CRITICAL: should remove 1 card for 3 players', () => {
      const game = new GameState([player1, player2, player3]);
      game.startNewRound();

      expect(game.removedCards).toHaveLength(1);
      // 16 cards - 1 removed - 3 dealt = 12 remaining
      expect(game.deck.size).toBe(12);
    });

    test('should deal one card to each player', () => {
      const game = new GameState([player1, player2, player3]);
      game.startNewRound();

      expect(player1.hand).toHaveLength(1);
      expect(player2.hand).toHaveLength(1);
      expect(player3.hand).toHaveLength(1);
    });

    test('should reset current player to first', () => {
      const game = new GameState([player1, player2]);
      game.currentPlayerIndex = 1;
      game.startNewRound();

      expect(game.currentPlayerIndex).toBe(0);
    });
  });

  describe('Clear Protections', () => {
    test('should clear protection from all players', () => {
      const game = new GameState([player1, player2, player3]);

      player1.setProtection(true);
      player2.setProtection(true);
      player3.setProtection(true);

      game.clearProtections();

      expect(player1.protected).toBe(false);
      expect(player2.protected).toBe(false);
      expect(player3.protected).toBe(false);
    });

    test('should not affect eliminated status', () => {
      const game = new GameState([player1, player2]);

      player1.setProtection(true);
      player1.eliminate();

      game.clearProtections();

      expect(player1.protected).toBe(false);
      expect(player1.eliminated).toBe(true); // Still eliminated
    });
  });

  describe('Next Turn', () => {
    test('should advance to next player', () => {
      const game = new GameState([player1, player2, player3]);
      expect(game.currentPlayerIndex).toBe(0);

      game.nextTurn();
      expect(game.currentPlayerIndex).toBe(1);

      game.nextTurn();
      expect(game.currentPlayerIndex).toBe(2);
    });

    test('should wrap around to first player', () => {
      const game = new GameState([player1, player2]);
      game.currentPlayerIndex = 1;

      game.nextTurn();
      expect(game.currentPlayerIndex).toBe(0);
    });

    test('should skip eliminated players', () => {
      const game = new GameState([player1, player2, player3]);
      player2.eliminate();

      expect(game.currentPlayerIndex).toBe(0);
      game.nextTurn();
      expect(game.currentPlayerIndex).toBe(2); // Skipped player2
    });

    test('CRITICAL: should clear only the new current player\'s protection', () => {
      const game = new GameState([player1, player2]);
      player1.setProtection(true);
      player2.setProtection(true);

      game.nextTurn();

      expect(player1.protected).toBe(true);
      expect(player2.protected).toBe(false);
    });
  });

  describe('Take Turn', () => {
    beforeEach(() => {
      // Setup a game in progress
      const game = new GameState([player1, player2]);
      game.startNewRound();
      this.game = game;
    });

    test('should draw a card before playing', () => {
      // Use Handmaid which doesn't require a target
      player1.hand = [CARD_TYPES.HANDMAID];

      const result = this.game.takeTurn({ cardValue: CARD_TYPES.HANDMAID });

      expect(result.card).toBe('Handmaid');
      expect(player1.discardPile).toContain(CARD_TYPES.HANDMAID);
      expect(player1.protected).toBe(true);
    });

    test('should throw error if player eliminated', () => {
      player1.eliminate();

      expect(() =>
        this.game.takeTurn({ cardValue: CARD_TYPES.GUARD, target: player2, guessValue: 2 })
      ).toThrow('Eliminated player cannot take turn');
    });

    test('CRITICAL: Princess should auto-eliminate player', () => {
      // Force player to have Princess
      player1.hand = [CARD_TYPES.PRINCESS];

      const result = this.game.takeTurn({ cardValue: CARD_TYPES.PRINCESS });

      expect(result.card).toBe('Princess');
      expect(result.eliminated).toBe(true);
      expect(player1.eliminated).toBe(true);
    });

    test('should execute Guard effect', () => {
      // Setup: player1 has Guard, player2 has Priest
      player1.hand = [];
      player1.addCard(CARD_TYPES.GUARD);
      player2.hand = [CARD_TYPES.PRIEST];

      const result = this.game.takeTurn({
        cardValue: CARD_TYPES.GUARD,
        target: player2,
        guessValue: CARD_TYPES.PRIEST,
      });

      expect(result.card).toBe('Guard');
      expect(result.correct).toBe(true);
      expect(player2.eliminated).toBe(true);
    });

    test('should execute Handmaid effect', () => {
      player1.hand = [CARD_TYPES.HANDMAID];

      const result = this.game.takeTurn({ cardValue: CARD_TYPES.HANDMAID });

      expect(result.card).toBe('Handmaid');
      expect(player1.protected).toBe(true);
    });

    test('should record turn in history', () => {
      player1.hand = [CARD_TYPES.HANDMAID];

      const initialHistory = this.game.turnHistory.length;
      this.game.takeTurn({ cardValue: CARD_TYPES.HANDMAID });

      expect(this.game.turnHistory).toHaveLength(initialHistory + 1);
      expect(this.game.turnHistory[initialHistory].card).toBe('Handmaid');
      expect(this.game.turnHistory[initialHistory].roundNumber).toBe(1);
    });

    test('should throw error for invalid turn', () => {
      // Try to play card not in hand
      expect(() =>
        this.game.takeTurn({ cardValue: CARD_TYPES.KING })
      ).toThrow('Invalid turn');
    });
  });

  describe('Is Round Over', () => {
    test('should return true when deck empty', () => {
      const game = new GameState([player1, player2]);
      game.startNewRound();

      // Empty the deck
      while (game.deck.size > 0) {
        game.deck.draw();
      }

      expect(game.isRoundOver()).toBe(true);
    });

    test('should return true when one player left', () => {
      const game = new GameState([player1, player2, player3]);
      game.startNewRound();

      player2.eliminate();
      player3.eliminate();

      expect(game.isRoundOver()).toBe(true);
    });

    test('should return false when game in progress', () => {
      const game = new GameState([player1, player2]);
      game.startNewRound();

      expect(game.isRoundOver()).toBe(false);
    });
  });

  describe('End Round', () => {
    test('should award token to winner', () => {
      const game = new GameState([player1, player2]);
      game.startNewRound();

      player1.hand = [8]; // Highest card
      player2.hand = [1];

      const result = game.endRound();

      expect(result.winner).toBe('p1');
      expect(player1.tokens).toBe(1);
      expect(result.tokens).toBe(1);
    });

    test('should return round result', () => {
      const game = new GameState([player1, player2]);
      game.startNewRound();

      player1.hand = [7];
      player2.hand = [3];

      const result = game.endRound();

      expect(result).toHaveProperty('roundNumber', 1);
      expect(result).toHaveProperty('winner', 'p1');
      expect(result).toHaveProperty('winnerName', 'Alice');
      expect(result).toHaveProperty('endCondition');
    });

    test('CRITICAL: should detect game over when player wins (2 players)', () => {
      const game = new GameState([player1, player2]);
      game.startNewRound();

      player1.tokens = 6; // One more needed for 2-player game
      player1.hand = [8];
      player2.hand = [1];

      const result = game.endRound();

      expect(result.gameOver).toBe(true);
      expect(result.gameWinner).toBe('p1');
      expect(game.gameOver).toBe(true);
      expect(game.winner).toBe(player1);
    });

    test('CRITICAL: should detect game over (3 players)', () => {
      const game = new GameState([player1, player2, player3]);
      game.startNewRound();

      player1.tokens = 4; // One more needed for 3-player game
      player1.hand = [8];
      player2.hand = [1];
      player3.hand = [2];

      const result = game.endRound();

      expect(result.gameOver).toBe(true);
      expect(player1.tokens).toBe(5);
    });

    test('should not end game if not enough tokens', () => {
      const game = new GameState([player1, player2]);
      game.startNewRound();

      player1.tokens = 3; // Need 7 for 2-player game
      player1.hand = [8];
      player2.hand = [1];

      const result = game.endRound();

      expect(result.gameOver).toBeUndefined();
      expect(game.gameOver).toBe(false);
    });
  });

  describe('To JSON', () => {
    test('should serialize game state', () => {
      const game = new GameState([player1, player2]);
      game.startNewRound();

      const json = game.toJSON();

      expect(json).toHaveProperty('roundNumber', 1);
      expect(json).toHaveProperty('currentPlayerIndex', 0);
      expect(json).toHaveProperty('currentPlayerId', 'p1');
      expect(json).toHaveProperty('deckSize');
      expect(json).toHaveProperty('removedCards');
      expect(json).toHaveProperty('players');
      expect(json).toHaveProperty('gameOver', false);
      expect(json).toHaveProperty('winner', null);
      expect(json).toHaveProperty('activePlayers', 2);
    });

    test('should hide hands when requested', () => {
      const game = new GameState([player1, player2]);
      game.startNewRound();

      const json = game.toJSON(true);

      expect(json.players[0].hand).toEqual(['?']);
      expect(json.players[1].hand).toEqual(['?']);
    });

    test('should include winner when game over', () => {
      const game = new GameState([player1, player2]);
      game.gameOver = true;
      game.winner = player1;

      const json = game.toJSON();

      expect(json.gameOver).toBe(true);
      expect(json.winner).toBe('p1');
    });
  });

  describe('From JSON', () => {
    test('should restore game from JSON', () => {
      const game = new GameState([player1, player2]);
      game.startNewRound();
      game.roundNumber = 3;
      game.currentPlayerIndex = 1;

      const json = game.toJSON();
      const restored = GameState.fromJSON(json);

      expect(restored.roundNumber).toBe(3);
      expect(restored.currentPlayerIndex).toBe(1);
      expect(restored.players).toHaveLength(2);
      expect(restored.playerCount).toBe(2);
    });

    test('should restore game over state', () => {
      const game = new GameState([player1, player2]);
      game.gameOver = true;
      game.winner = player1;

      const json = game.toJSON();
      const restored = GameState.fromJSON(json);

      expect(restored.gameOver).toBe(true);
      expect(restored.winner.id).toBe('p1');
    });

    test('should restore exact deck contents and order', () => {
      const game = new GameState([player1, player2]);
      game.startNewRound();
      const deck = game.deck.getCards();

      const restored = GameState.fromJSON(JSON.parse(JSON.stringify(game.toJSON())));

      expect(restored.deck.getCards()).toEqual(deck);
    });

    test('should refuse a save without deck contents', () => {
      const game = new GameState([player1, player2]);
      game.startNewRound();

      expect(game.toJSON(true)).not.toHaveProperty('deck');
      expect(() => GameState.fromJSON(game.toJSON(true))).toThrow('missing deck');
    });
  });

  describe('Round starter', () => {
    test('round winner starts the next round and survives save/restore', () => {
      const game = new GameState([player1, player2, player3]);
      game.startNewRound();
      player1.hand = [1];
      player2.hand = [2];
      player3.hand = [8];

      game.endRound();
      const restored = GameState.fromJSON(game.toJSON());
      restored.startNewRound();

      expect(restored.getCurrentPlayer().id).toBe('p3');
    });
  });

  describe('Atomic turn validation', () => {
    test('invalid play leaves hand and deck unchanged so a retry works', () => {
      const game = new GameState([player1, player2]);
      player1.hand = [CARD_TYPES.GUARD];
      player2.hand = [CARD_TYPES.PRIEST];
      game.deck.cards = [CARD_TYPES.BARON, CARD_TYPES.HANDMAID];

      expect(() => game.takeTurn({ cardValue: CARD_TYPES.PRINCESS })).toThrow('not in hand');
      expect(player1.hand).toEqual([CARD_TYPES.GUARD]);
      expect(game.deck.getCards()).toEqual([CARD_TYPES.BARON, CARD_TYPES.HANDMAID]);

      const result = game.takeTurn({ cardValue: CARD_TYPES.HANDMAID });
      expect(result.card).toBe('Handmaid');
    });
  });

  describe('No valid target', () => {
    test('Guard with every opponent protected is discarded with no effect and no guess', () => {
      const game = new GameState([player1, player2]);
      player1.hand = [CARD_TYPES.GUARD];
      player2.hand = [CARD_TYPES.PRIEST];
      player2.setProtection(true);
      game.deck.cards = [CARD_TYPES.BARON];

      const result = game.takeTurn({ cardValue: CARD_TYPES.GUARD });

      expect(result).toMatchObject({ card: 'Guard', effect: 'none', noTarget: true });
      expect(player1.discardPile).toEqual([CARD_TYPES.GUARD]);
      expect(player1.hand).toEqual([CARD_TYPES.BARON]);
      expect(player2.eliminated).toBe(false);
    });
  });
});
