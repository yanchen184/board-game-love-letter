import { describe, test, expect, beforeEach } from 'vitest';
import { Deck } from '../game/Deck.js';
import { GAME_RULES } from '../game/constants.js';

describe('Deck', () => {
  let deck;

  beforeEach(() => {
    deck = new Deck();
  });

  describe('Constructor and Deck Creation', () => {
    test('should create deck with 16 cards', () => {
      expect(deck.size).toBe(GAME_RULES.DECK_SIZE);
      expect(deck.cards).toHaveLength(16);
    });

    test('should have correct card distribution', () => {
      const cardCounts = {};
      deck.cards.forEach(card => {
        cardCounts[card] = (cardCounts[card] || 0) + 1;
      });

      // Verify counts match CARD_DATA
      expect(cardCounts[1]).toBe(5); // Guard
      expect(cardCounts[2]).toBe(2); // Priest
      expect(cardCounts[3]).toBe(2); // Baron
      expect(cardCounts[4]).toBe(2); // Handmaid
      expect(cardCounts[5]).toBe(2); // Prince
      expect(cardCounts[6]).toBe(1); // King
      expect(cardCounts[7]).toBe(1); // Countess
      expect(cardCounts[8]).toBe(1); // Princess
    });

    test('should initialize with empty removedCards', () => {
      expect(deck.removedCards).toHaveLength(0);
      expect(deck.getRemovedCards()).toHaveLength(0);
    });
  });

  describe('Shuffle', () => {
    test('should preserve deck size after shuffle', () => {
      const originalSize = deck.size;
      deck.shuffle();
      expect(deck.size).toBe(originalSize);
    });

    test('should preserve card distribution after shuffle', () => {
      const originalCounts = {};
      deck.cards.forEach(card => {
        originalCounts[card] = (originalCounts[card] || 0) + 1;
      });

      deck.shuffle();

      const newCounts = {};
      deck.cards.forEach(card => {
        newCounts[card] = (newCounts[card] || 0) + 1;
      });

      expect(newCounts).toEqual(originalCounts);
    });

    test('should randomize card order (statistical test)', () => {
      const originalOrder = deck.getCards();
      deck.shuffle();
      const shuffledOrder = deck.getCards();

      // Very unlikely that shuffle produces exact same order
      // With 16! possible permutations, probability is ~1.2e-13
      expect(shuffledOrder).not.toEqual(originalOrder);
    });

    test('should produce different results on multiple shuffles', () => {
      const results = [];
      for (let i = 0; i < 5; i++) {
        const testDeck = new Deck();
        testDeck.shuffle();
        results.push(testDeck.getCards().join(','));
      }

      // At least one shuffle should be different from the others
      const uniqueResults = new Set(results);
      expect(uniqueResults.size).toBeGreaterThan(1);
    });
  });

  describe('Draw', () => {
    test('should remove and return top card', () => {
      const initialSize = deck.size;
      const topCard = deck.cards[deck.cards.length - 1];

      const drawnCard = deck.draw();

      expect(drawnCard).toBe(topCard);
      expect(deck.size).toBe(initialSize - 1);
    });

    test('should draw cards in LIFO order', () => {
      const lastCard = deck.cards[deck.cards.length - 1];
      const secondLastCard = deck.cards[deck.cards.length - 2];

      expect(deck.draw()).toBe(lastCard);
      expect(deck.draw()).toBe(secondLastCard);
    });

    test('should throw error when drawing from empty deck', () => {
      // Empty the deck
      while (deck.size > 0) {
        deck.draw();
      }

      expect(() => deck.draw()).toThrow('Cannot draw from empty deck');
    });

    test('should be able to draw all 16 cards', () => {
      const drawnCards = [];
      while (deck.size > 0) {
        drawnCards.push(deck.draw());
      }

      expect(drawnCards).toHaveLength(16);
      expect(deck.isEmpty()).toBe(true);
    });
  });

  describe('Peek', () => {
    test('should return top card without removing it', () => {
      const initialSize = deck.size;
      const topCard = deck.cards[deck.cards.length - 1];

      const peeked = deck.peek();

      expect(peeked).toBe(topCard);
      expect(deck.size).toBe(initialSize); // Size unchanged
    });

    test('should return null for empty deck', () => {
      while (deck.size > 0) {
        deck.draw();
      }

      expect(deck.peek()).toBeNull();
    });

    test('should return same card on multiple peeks', () => {
      const first = deck.peek();
      const second = deck.peek();
      const third = deck.peek();

      expect(first).toBe(second);
      expect(second).toBe(third);
    });
  });

  describe('Size and isEmpty', () => {
    test('size should match cards array length', () => {
      expect(deck.size).toBe(deck.cards.length);
    });

    test('isEmpty should return false for new deck', () => {
      expect(deck.isEmpty()).toBe(false);
    });

    test('isEmpty should return true for empty deck', () => {
      while (deck.size > 0) {
        deck.draw();
      }
      expect(deck.isEmpty()).toBe(true);
    });

    test('size should decrease after each draw', () => {
      const sizes = [];
      while (deck.size > 0) {
        sizes.push(deck.size);
        deck.draw();
      }

      // Sizes should be [16, 15, 14, ..., 1]
      expect(sizes[0]).toBe(16);
      expect(sizes[sizes.length - 1]).toBe(1);
      expect(sizes).toHaveLength(16);
    });
  });

  describe('Setup For Player Count', () => {
    test('should remove 3 cards for 2 players', () => {
      const removed = deck.setupForPlayerCount(2);

      expect(removed).toHaveLength(3);
      expect(deck.size).toBe(13); // 16 - 3
      expect(deck.removedCards).toHaveLength(3);
    });

    test('should remove 1 card for 3 players', () => {
      const removed = deck.setupForPlayerCount(3);

      expect(removed).toHaveLength(1);
      expect(deck.size).toBe(15); // 16 - 1
      expect(deck.removedCards).toHaveLength(1);
    });

    test('should remove 1 card for 4 players', () => {
      const removed = deck.setupForPlayerCount(4);

      expect(removed).toHaveLength(1);
      expect(deck.size).toBe(15); // 16 - 1
      expect(deck.removedCards).toHaveLength(1);
    });

    test('should throw error for invalid player count (1)', () => {
      expect(() => deck.setupForPlayerCount(1)).toThrow();
    });

    test('should throw error for invalid player count (5)', () => {
      expect(() => deck.setupForPlayerCount(5)).toThrow();
    });

    test('should throw error if deck has insufficient cards', () => {
      // Draw most cards
      for (let i = 0; i < 14; i++) {
        deck.draw();
      }

      // Only 2 cards left, but 2-player game needs to remove 3
      expect(() => deck.setupForPlayerCount(2)).toThrow('Not enough cards');
    });

    test('removed cards should be from top of deck', () => {
      const topThree = [
        deck.cards[deck.cards.length - 1],
        deck.cards[deck.cards.length - 2],
        deck.cards[deck.cards.length - 3],
      ];

      const removed = deck.setupForPlayerCount(2);

      // Should match in reverse order (LIFO)
      expect(removed[0]).toBe(topThree[0]);
      expect(removed[1]).toBe(topThree[1]);
      expect(removed[2]).toBe(topThree[2]);
    });
  });

  describe('Get Removed Cards', () => {
    test('should return empty array before setup', () => {
      expect(deck.getRemovedCards()).toHaveLength(0);
    });

    test('should return removed cards after setup', () => {
      deck.setupForPlayerCount(2);
      const removed = deck.getRemovedCards();

      expect(removed).toHaveLength(3);
    });

    test('should return copy not reference', () => {
      deck.setupForPlayerCount(2);
      const removed = deck.getRemovedCards();

      // Modifying returned array shouldn't affect deck
      removed.push(99);

      expect(deck.getRemovedCards()).toHaveLength(3);
    });
  });

  describe('Reset', () => {
    test('should restore deck to initial state', () => {
      // Modify deck
      deck.shuffle();
      deck.setupForPlayerCount(2);
      deck.draw();

      // Reset
      deck.reset();

      expect(deck.size).toBe(16);
      expect(deck.removedCards).toHaveLength(0);
    });

    test('should create new deck with correct distribution', () => {
      deck.draw();
      deck.draw();
      deck.reset();

      const cardCounts = {};
      deck.cards.forEach(card => {
        cardCounts[card] = (cardCounts[card] || 0) + 1;
      });

      expect(cardCounts[1]).toBe(5); // Guard
      expect(cardCounts[8]).toBe(1); // Princess
    });
  });

  describe('Get Cards', () => {
    test('should return copy of cards array', () => {
      const cards = deck.getCards();

      expect(cards).toHaveLength(deck.size);
      expect(cards).toEqual(deck.cards);
      expect(cards).not.toBe(deck.cards); // Different reference
    });

    test('modifying returned array should not affect deck', () => {
      const cards = deck.getCards();
      const originalSize = deck.size;

      cards.push(99);
      cards.pop();

      expect(deck.size).toBe(originalSize);
    });
  });

  describe('Count Card', () => {
    test('should count Guards correctly (5)', () => {
      expect(deck.countCard(1)).toBe(5);
    });

    test('should count Princess correctly (1)', () => {
      expect(deck.countCard(8)).toBe(1);
    });

    test('should return 0 for non-existent card', () => {
      expect(deck.countCard(99)).toBe(0);
    });

    test('should update count after drawing', () => {
      const initialCount = deck.countCard(1);

      // Draw until we get a Guard
      while (deck.peek() !== 1) {
        deck.draw();
      }
      deck.draw(); // Draw the Guard

      expect(deck.countCard(1)).toBe(initialCount - 1);
    });
  });

  describe('toString and toJSON', () => {
    test('toString should include size and removed count', () => {
      const str = deck.toString();
      expect(str).toContain('16');
      expect(str).toContain('0');
    });

    test('toString should update after changes', () => {
      deck.setupForPlayerCount(2);
      const str = deck.toString();
      expect(str).toContain('13'); // 16 - 3
      expect(str).toContain('3'); // removed
    });

    test('toJSON should contain all state', () => {
      const json = deck.toJSON();

      expect(json).toHaveProperty('cards');
      expect(json).toHaveProperty('removedCards');
      expect(json).toHaveProperty('size');
      expect(json.size).toBe(16);
    });

    test('toJSON should return copies', () => {
      const json = deck.toJSON();

      json.cards.push(99);

      expect(deck.size).toBe(16); // Unchanged
    });
  });

  describe('Static Factory Method', () => {
    test('createForGame should create shuffled deck', () => {
      const gameDeck = Deck.createForGame(3);

      expect(gameDeck).toBeInstanceOf(Deck);
      expect(gameDeck.size).toBe(15); // 16 - 1 for 3 players
      expect(gameDeck.removedCards).toHaveLength(1);
    });

    test('createForGame for 2 players should remove 3 cards', () => {
      const gameDeck = Deck.createForGame(2);

      expect(gameDeck.size).toBe(13); // 16 - 3
      expect(gameDeck.removedCards).toHaveLength(3);
    });

    test('createForGame should create different orders', () => {
      const deck1 = Deck.createForGame(3);
      const deck2 = Deck.createForGame(3);

      // Very unlikely to be the same (shuffled)
      expect(deck1.getCards()).not.toEqual(deck2.getCards());
    });
  });
});
