import { describe, test, expect } from 'vitest';
import { Card } from '../game/Card.js';
import { CARD_TYPES } from '../game/constants.js';

describe('Card', () => {
  describe('Constructor', () => {
    test('should create card with valid value', () => {
      const card = new Card(CARD_TYPES.GUARD);
      expect(card.value).toBe(1);
      expect(card).toBeInstanceOf(Card);
    });

    test('should create all 8 card types', () => {
      for (let i = 1; i <= 8; i++) {
        const card = new Card(i);
        expect(card.value).toBe(i);
        expect(card.nameEn).toBeDefined();
        expect(card.name).toBeDefined();
      }
    });

    test('should throw error for invalid card value (0)', () => {
      expect(() => new Card(0)).toThrow('Invalid card value: 0');
    });

    test('should throw error for invalid card value (9)', () => {
      expect(() => new Card(9)).toThrow('Invalid card value: 9');
    });

    test('should throw error for invalid card value (negative)', () => {
      expect(() => new Card(-1)).toThrow('Invalid card value');
    });

    test('should throw error for invalid card value (null)', () => {
      expect(() => new Card(null)).toThrow('Invalid card value');
    });

    test('should throw error for invalid card value (undefined)', () => {
      expect(() => new Card(undefined)).toThrow('Invalid card value');
    });
  });

  describe('Immutability', () => {
    test('should not allow modifying value', () => {
      const card = new Card(CARD_TYPES.GUARD);
      expect(() => {
        card.value = 5;
      }).toThrow();
      expect(card.value).toBe(1);
    });

    test('should not allow deleting value', () => {
      const card = new Card(CARD_TYPES.GUARD);
      expect(() => {
        delete card.value;
      }).toThrow();
      expect(card.value).toBe(1);
    });
  });

  describe('Getters', () => {
    test('should return correct name for Guard', () => {
      const card = new Card(CARD_TYPES.GUARD);
      expect(card.name).toBe('衛兵');
      expect(card.nameEn).toBe('Guard');
    });

    test('should return correct name for Princess', () => {
      const card = new Card(CARD_TYPES.PRINCESS);
      expect(card.name).toBe('公主');
      expect(card.nameEn).toBe('Princess');
    });

    test('should return correct count for Guard (5)', () => {
      const card = new Card(CARD_TYPES.GUARD);
      expect(card.count).toBe(5);
    });

    test('should return correct count for Princess (1)', () => {
      const card = new Card(CARD_TYPES.PRINCESS);
      expect(card.count).toBe(1);
    });

    test('should return description', () => {
      const card = new Card(CARD_TYPES.GUARD);
      expect(card.description).toContain('Guess');
      expect(card.description.length).toBeGreaterThan(0);
    });

    test('Guard requires target and guess', () => {
      const card = new Card(CARD_TYPES.GUARD);
      expect(card.requiresTarget).toBe(true);
      expect(card.requiresGuess).toBe(true);
    });

    test('Handmaid does not require target', () => {
      const card = new Card(CARD_TYPES.HANDMAID);
      expect(card.requiresTarget).toBe(false);
      expect(card.requiresGuess).toBe(false);
    });

    test('Prince can target self', () => {
      const card = new Card(CARD_TYPES.PRINCE);
      expect(card.canTargetSelf).toBe(true);
    });

    test('Baron cannot target self', () => {
      const card = new Card(CARD_TYPES.BARON);
      expect(card.canTargetSelf).toBe(false);
    });
  });

  describe('toString', () => {
    test('should return formatted string', () => {
      const card = new Card(CARD_TYPES.GUARD);
      const str = card.toString();
      expect(str).toContain('Guard');
      expect(str).toContain('1');
      expect(str).toContain('衛兵');
    });

    test('should be different for different cards', () => {
      const guard = new Card(CARD_TYPES.GUARD);
      const princess = new Card(CARD_TYPES.PRINCESS);
      expect(guard.toString()).not.toBe(princess.toString());
    });
  });

  describe('toJSON', () => {
    test('should return object with key properties', () => {
      const card = new Card(CARD_TYPES.GUARD);
      const json = card.toJSON();
      expect(json).toHaveProperty('value', 1);
      expect(json).toHaveProperty('name', '衛兵');
      expect(json).toHaveProperty('nameEn', 'Guard');
      expect(json).toHaveProperty('count', 5);
      expect(json).toHaveProperty('description');
    });

    test('should be serializable to JSON', () => {
      const card = new Card(CARD_TYPES.PRINCESS);
      const json = JSON.stringify(card);
      const parsed = JSON.parse(json);
      expect(parsed.value).toBe(8);
      expect(parsed.nameEn).toBe('Princess');
    });
  });

  describe('equals', () => {
    test('should return true for cards with same value', () => {
      const card1 = new Card(CARD_TYPES.GUARD);
      const card2 = new Card(CARD_TYPES.GUARD);
      expect(card1.equals(card2)).toBe(true);
    });

    test('should return false for cards with different values', () => {
      const guard = new Card(CARD_TYPES.GUARD);
      const princess = new Card(CARD_TYPES.PRINCESS);
      expect(guard.equals(princess)).toBe(false);
    });

    test('should compare with number value', () => {
      const card = new Card(CARD_TYPES.GUARD);
      expect(card.equals(1)).toBe(true);
      expect(card.equals(2)).toBe(false);
    });

    test('should return false for non-card/non-number', () => {
      const card = new Card(CARD_TYPES.GUARD);
      expect(card.equals('Guard')).toBe(false);
      expect(card.equals(null)).toBe(false);
      expect(card.equals(undefined)).toBe(false);
      expect(card.equals({})).toBe(false);
    });
  });

  describe('Static Methods', () => {
    test('create() should create new card', () => {
      const card = Card.create(CARD_TYPES.PRIEST);
      expect(card).toBeInstanceOf(Card);
      expect(card.value).toBe(2);
    });

    test('createMultiple() should create array of cards', () => {
      const cards = Card.createMultiple(CARD_TYPES.GUARD, 5);
      expect(cards).toHaveLength(5);
      expect(cards.every(c => c.value === 1)).toBe(true);
      expect(cards.every(c => c instanceof Card)).toBe(true);
    });

    test('createMultiple() with count 0 should return empty array', () => {
      const cards = Card.createMultiple(CARD_TYPES.KING, 0);
      expect(cards).toHaveLength(0);
    });

    test('createMultiple() should create distinct objects', () => {
      const cards = Card.createMultiple(CARD_TYPES.BARON, 2);
      expect(cards[0]).not.toBe(cards[1]); // Different objects
      expect(cards[0].equals(cards[1])).toBe(true); // Same value
    });
  });

  describe('All Card Types', () => {
    const cardTypes = [
      { value: 1, nameEn: 'Guard', name: '衛兵', count: 5 },
      { value: 2, nameEn: 'Priest', name: '牧師', count: 2 },
      { value: 3, nameEn: 'Baron', name: '男爵', count: 2 },
      { value: 4, nameEn: 'Handmaid', name: '侍女', count: 2 },
      { value: 5, nameEn: 'Prince', name: '王子', count: 2 },
      { value: 6, nameEn: 'King', name: '國王', count: 1 },
      { value: 7, nameEn: 'Countess', name: '伯爵夫人', count: 1 },
      { value: 8, nameEn: 'Princess', name: '公主', count: 1 },
    ];

    test.each(cardTypes)(
      'Card $value ($nameEn) has correct properties',
      ({ value, nameEn, name, count }) => {
        const card = new Card(value);
        expect(card.value).toBe(value);
        expect(card.nameEn).toBe(nameEn);
        expect(card.name).toBe(name);
        expect(card.count).toBe(count);
      }
    );
  });
});
