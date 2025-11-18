import { describe, test, expect, beforeEach } from 'vitest';
import {
  mustDiscardCountess,
  getValidTargets,
  handleAllProtected,
  canPlayCard,
  isValidGuardGuess,
  isValidTarget,
  validateTurn,
  shouldEndRound,
  determineRoundWinner,
  hasWonGame,
} from '../game/rules.js';
import { Player } from '../game/Player.js';
import { CARD_TYPES } from '../game/constants.js';

describe('Rules', () => {
  let player1, player2, player3, player4;

  beforeEach(() => {
    player1 = new Player('p1', 'Alice');
    player2 = new Player('p2', 'Bob');
    player3 = new Player('p3', 'Charlie');
    player4 = new Player('p4', 'Diana');
  });

  describe('mustDiscardCountess', () => {
    test('should return true when holding Countess and King', () => {
      const hand = [CARD_TYPES.COUNTESS, CARD_TYPES.KING];
      expect(mustDiscardCountess(hand)).toBe(true);
    });

    test('should return true when holding Countess and Prince', () => {
      const hand = [CARD_TYPES.COUNTESS, CARD_TYPES.PRINCE];
      expect(mustDiscardCountess(hand));
    });

    test('should return false when holding Countess without King/Prince', () => {
      const hand = [CARD_TYPES.COUNTESS, CARD_TYPES.GUARD];
      expect(mustDiscardCountess(hand)).toBe(false);
    });

    test('should return false when not holding Countess', () => {
      const hand = [CARD_TYPES.KING, CARD_TYPES.PRINCE];
      expect(mustDiscardCountess(hand)).toBe(false);
    });

    test('should return false for empty hand', () => {
      expect(mustDiscardCountess([])).toBe(false);
    });

    test('should work with single card', () => {
      expect(mustDiscardCountess([CARD_TYPES.COUNTESS])).toBe(false);
      expect(mustDiscardCountess([CARD_TYPES.KING])).toBe(false);
    });
  });

  describe('getValidTargets', () => {
    beforeEach(() => {
      player1.hand = [1];
      player2.hand = [2];
      player3.hand = [3];
      player4.hand = [4];
    });

    test('should exclude self by default', () => {
      const players = [player1, player2, player3];
      const targets = getValidTargets(player1, players);

      expect(targets).toHaveLength(2);
      expect(targets).toContain(player2);
      expect(targets).toContain(player3);
      expect(targets).not.toContain(player1);
    });

    test('should include self when canTargetSelf=true', () => {
      const players = [player1, player2];
      const targets = getValidTargets(player1, players, true);

      expect(targets).toHaveLength(2);
      expect(targets).toContain(player1);
      expect(targets).toContain(player2);
    });

    test('should exclude eliminated players', () => {
      player2.eliminate();
      const players = [player1, player2, player3];
      const targets = getValidTargets(player1, players);

      expect(targets).toHaveLength(1);
      expect(targets).toContain(player3);
      expect(targets).not.toContain(player2);
    });

    test('should exclude protected players', () => {
      player2.setProtection(true);
      const players = [player1, player2, player3];
      const targets = getValidTargets(player1, players);

      expect(targets).toHaveLength(1);
      expect(targets).toContain(player3);
      expect(targets).not.toContain(player2);
    });

    test('should return empty array when all others protected/eliminated', () => {
      player2.setProtection(true);
      player3.eliminate();
      const players = [player1, player2, player3];
      const targets = getValidTargets(player1, players);

      expect(targets).toHaveLength(0);
    });

    test('should handle mixed scenarios', () => {
      player2.eliminate();
      player3.setProtection(true);
      const players = [player1, player2, player3, player4];
      const targets = getValidTargets(player1, players);

      expect(targets).toHaveLength(1);
      expect(targets).toContain(player4);
    });
  });

  describe('handleAllProtected', () => {
    beforeEach(() => {
      player2.setProtection(true);
      player3.setProtection(true);
    });

    test('should return null when valid targets exist', () => {
      const players = [player1, player2, player3, player4];
      const result = handleAllProtected(player1, CARD_TYPES.GUARD, players);

      expect(result).toBeNull();
    });

    test('should return current player for Prince when all protected', () => {
      const players = [player1, player2, player3];
      const result = handleAllProtected(player1, CARD_TYPES.PRINCE, players);

      expect(result).toBe(player1);
    });

    test('should return null for Guard when all protected', () => {
      const players = [player1, player2, player3];
      const result = handleAllProtected(player1, CARD_TYPES.GUARD, players);

      expect(result).toBeNull();
    });

    test('should return null for Baron when all protected', () => {
      const players = [player1, player2, player3];
      const result = handleAllProtected(player1, CARD_TYPES.BARON, players);

      expect(result).toBeNull();
    });
  });

  describe('canPlayCard', () => {
    test('should return true for card in hand (no Countess)', () => {
      const hand = [CARD_TYPES.GUARD, CARD_TYPES.PRIEST];
      expect(canPlayCard(CARD_TYPES.GUARD, hand)).toBe(true);
      expect(canPlayCard(CARD_TYPES.PRIEST, hand)).toBe(true);
    });

    test('should return false for card not in hand', () => {
      const hand = [CARD_TYPES.GUARD, CARD_TYPES.PRIEST];
      expect(canPlayCard(CARD_TYPES.BARON, hand)).toBe(false);
    });

    test('CRITICAL: should return false for King when holding Countess', () => {
      const hand = [CARD_TYPES.COUNTESS, CARD_TYPES.KING];
      expect(canPlayCard(CARD_TYPES.KING, hand)).toBe(false);
    });

    test('CRITICAL: should return false for Prince when holding Countess', () => {
      const hand = [CARD_TYPES.COUNTESS, CARD_TYPES.PRINCE];
      expect(canPlayCard(CARD_TYPES.PRINCE, hand)).toBe(false);
    });

    test('CRITICAL: should return true for Countess when holding King', () => {
      const hand = [CARD_TYPES.COUNTESS, CARD_TYPES.KING];
      expect(canPlayCard(CARD_TYPES.COUNTESS, hand)).toBe(true);
    });

    test('CRITICAL: should return true for Countess when holding Prince', () => {
      const hand = [CARD_TYPES.COUNTESS, CARD_TYPES.PRINCE];
      expect(canPlayCard(CARD_TYPES.COUNTESS, hand)).toBe(true);
    });
  });

  describe('isValidGuardGuess', () => {
    test('CRITICAL: should return false for Guard (1)', () => {
      expect(isValidGuardGuess(1)).toBe(false);
    });

    test('should return true for 2-8', () => {
      for (let i = 2; i <= 8; i++) {
        expect(isValidGuardGuess(i)).toBe(true);
      }
    });

    test('should return false for values outside 2-8', () => {
      expect(isValidGuardGuess(0)).toBe(false);
      expect(isValidGuardGuess(9)).toBe(false);
      expect(isValidGuardGuess(10)).toBe(false);
    });

    test('should return false for non-numbers', () => {
      expect(isValidGuardGuess('2')).toBe(false);
      expect(isValidGuardGuess(null)).toBe(false);
      expect(isValidGuardGuess(undefined)).toBe(false);
    });
  });

  describe('isValidTarget', () => {
    test('should return true for normal targetable player', () => {
      expect(isValidTarget(player2, player1, CARD_TYPES.GUARD)).toBe(true);
    });

    test('should return false for self (without self-target card)', () => {
      expect(isValidTarget(player1, player1, CARD_TYPES.GUARD)).toBe(false);
    });

    test('should return true for self with Prince', () => {
      expect(isValidTarget(player1, player1, CARD_TYPES.PRINCE)).toBe(true);
    });

    test('should return false for eliminated player', () => {
      player2.eliminate();
      expect(isValidTarget(player2, player1, CARD_TYPES.GUARD)).toBe(false);
    });

    test('should return false for protected player', () => {
      player2.setProtection(true);
      expect(isValidTarget(player2, player1, CARD_TYPES.GUARD)).toBe(false);
    });
  });

  describe('validateTurn', () => {
    beforeEach(() => {
      player1.hand = [CARD_TYPES.GUARD, CARD_TYPES.PRIEST];
      player2.hand = [CARD_TYPES.BARON];
    });

    test('should validate simple valid turn', () => {
      const players = [player1, player2];
      const result = validateTurn({
        cardValue: CARD_TYPES.GUARD,
        player: player1,
        target: player2,
        guessValue: 2,
        allPlayers: players,
      });

      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    test('should reject card not in hand', () => {
      const players = [player1, player2];
      const result = validateTurn({
        cardValue: CARD_TYPES.BARON,
        player: player1,
        target: player2,
        guessValue: null,
        allPlayers: players,
      });

      expect(result.valid).toBe(false);
      expect(result.error).toContain('not in hand');
    });

    test('CRITICAL: should reject King when holding Countess', () => {
      player1.hand = [CARD_TYPES.COUNTESS, CARD_TYPES.KING];
      const players = [player1, player2];

      const result = validateTurn({
        cardValue: CARD_TYPES.KING,
        player: player1,
        target: player2,
        guessValue: null,
        allPlayers: players,
      });

      expect(result.valid).toBe(false);
      expect(result.error).toContain('Countess');
    });

    test('should reject Guard without guess', () => {
      const players = [player1, player2];
      const result = validateTurn({
        cardValue: CARD_TYPES.GUARD,
        player: player1,
        target: player2,
        guessValue: null,
        allPlayers: players,
      });

      expect(result.valid).toBe(false);
      expect(result.error).toContain('guess');
    });

    test('CRITICAL: should reject Guard guessing 1', () => {
      const players = [player1, player2];
      const result = validateTurn({
        cardValue: CARD_TYPES.GUARD,
        player: player1,
        target: player2,
        guessValue: 1,
        allPlayers: players,
      });

      expect(result.valid).toBe(false);
      expect(result.error).toContain('Cannot guess Guard');
    });

    test('should reject targeting card without target', () => {
      const players = [player1, player2];
      const result = validateTurn({
        cardValue: CARD_TYPES.PRIEST,
        player: player1,
        target: null,
        guessValue: null,
        allPlayers: players,
      });

      expect(result.valid).toBe(false);
      expect(result.error).toContain('requires a target');
    });
  });

  describe('shouldEndRound', () => {
    test('should return true when deck is empty', () => {
      const players = [player1, player2];
      expect(shouldEndRound(0, players)).toBe(true);
    });

    test('should return true when only one player remains', () => {
      player2.eliminate();
      player3.eliminate();
      const players = [player1, player2, player3];

      expect(shouldEndRound(5, players)).toBe(true);
    });

    test('should return false when deck has cards and multiple players active', () => {
      const players = [player1, player2, player3];
      expect(shouldEndRound(5, players)).toBe(false);
    });

    test('should return true when deck empty AND one player left', () => {
      player2.eliminate();
      const players = [player1, player2];
      expect(shouldEndRound(0, players)).toBe(true);
    });
  });

  describe('determineRoundWinner', () => {
    test('should return single active player', () => {
      player2.eliminate();
      player3.eliminate();
      const players = [player1, player2, player3];

      const winner = determineRoundWinner(players);
      expect(winner).toBe(player1);
    });

    test('should return player with highest card', () => {
      player1.hand = [3];
      player2.hand = [8];
      player3.hand = [5];
      const players = [player1, player2, player3];

      const winner = determineRoundWinner(players);
      expect(winner).toBe(player2);
    });

    test('CRITICAL: should use discard total for tiebreaking', () => {
      player1.hand = [8];
      player2.hand = [8];

      player1.discardPile = [3, 4]; // total: 7
      player2.discardPile = [5, 6]; // total: 11

      const players = [player1, player2];

      const winner = determineRoundWinner(players);
      expect(winner).toBe(player2);
    });

    test('CRITICAL: tiebreaker with equal cards but different discards', () => {
      player1.hand = [5];
      player2.hand = [5];
      player3.hand = [3];

      player1.discardPile = [1, 2]; // total: 3
      player2.discardPile = [7]; // total: 7

      const players = [player1, player2, player3];

      const winner = determineRoundWinner(players);
      expect(winner).toBe(player2);
    });

    test('should throw error if no active players', () => {
      player1.eliminate();
      player2.eliminate();
      const players = [player1, player2];

      expect(() => determineRoundWinner(players)).toThrow('No active players');
    });
  });

  describe('hasWonGame', () => {
    test('should return true when player has 7 tokens (2 players)', () => {
      player1.tokens = 7;
      expect(hasWonGame(player1, 2)).toBe(true);
    });

    test('should return true when player has 5 tokens (3 players)', () => {
      player1.tokens = 5;
      expect(hasWonGame(player1, 3)).toBe(true);
    });

    test('should return true when player has 4 tokens (4 players)', () => {
      player1.tokens = 4;
      expect(hasWonGame(player1, 4)).toBe(true);
    });

    test('should return false when player has insufficient tokens', () => {
      player1.tokens = 3;
      expect(hasWonGame(player1, 2)).toBe(false);
    });

    test('should return true when player exceeds required tokens', () => {
      player1.tokens = 10;
      expect(hasWonGame(player1, 2)).toBe(true);
    });

    test('should throw error for invalid player count', () => {
      player1.tokens = 5;
      expect(() => hasWonGame(player1, 5)).toThrow();
    });
  });
});
