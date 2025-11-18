import { CARD_DATA, getCardData } from './constants.js';

/**
 * Represents a single Love Letter card
 * Immutable value object wrapping card data
 */
export class Card {
  /**
   * Create a card
   * @param {number} value - Card value (1-8)
   * @throws {Error} If card value is invalid
   */
  constructor(value) {
    // Validate card value
    if (!CARD_DATA[value]) {
      throw new Error(`Invalid card value: ${value}. Must be 1-8.`);
    }

    // Store value as read-only property
    Object.defineProperty(this, 'value', {
      value: value,
      writable: false,
      enumerable: true,
      configurable: false,
    });

    // Store card data reference
    Object.defineProperty(this, '_data', {
      value: CARD_DATA[value],
      writable: false,
      enumerable: false,
      configurable: false,
    });
  }

  /**
   * Get card's Chinese name
   * @returns {string} Chinese name
   */
  get name() {
    return this._data.name;
  }

  /**
   * Get card's English name
   * @returns {string} English name
   */
  get nameEn() {
    return this._data.nameEn;
  }

  /**
   * Get card's count in deck
   * @returns {number} Number of this card in full deck
   */
  get count() {
    return this._data.count;
  }

  /**
   * Get card's effect description
   * @returns {string} Description of card effect
   */
  get description() {
    return this._data.description;
  }

  /**
   * Check if card requires a target
   * @returns {boolean} True if target required
   */
  get requiresTarget() {
    return this._data.requiresTarget;
  }

  /**
   * Check if card requires a guess value
   * @returns {boolean} True if guess required
   */
  get requiresGuess() {
    return this._data.requiresGuess;
  }

  /**
   * Check if card can target self
   * @returns {boolean} True if can target self
   */
  get canTargetSelf() {
    return this._data.canTargetSelf || false;
  }

  /**
   * String representation of card
   * @returns {string} Card description
   */
  toString() {
    return `${this.nameEn} (${this.value}) - ${this.name}`;
  }

  /**
   * JSON representation of card
   * @returns {Object} Card data as object
   */
  toJSON() {
    return {
      value: this.value,
      name: this.name,
      nameEn: this.nameEn,
      count: this.count,
      description: this.description,
    };
  }

  /**
   * Check if this card equals another card
   * @param {Card|number} other - Another card or card value
   * @returns {boolean} True if cards are equal
   */
  equals(other) {
    if (other instanceof Card) {
      return this.value === other.value;
    }
    if (typeof other === 'number') {
      return this.value === other;
    }
    return false;
  }

  /**
   * Create a card from value (static factory method)
   * @param {number} value - Card value (1-8)
   * @returns {Card} New card instance
   */
  static create(value) {
    return new Card(value);
  }

  /**
   * Create multiple cards of the same value
   * @param {number} value - Card value (1-8)
   * @param {number} count - Number of cards to create
   * @returns {Card[]} Array of cards
   */
  static createMultiple(value, count) {
    return Array.from({ length: count }, () => new Card(value));
  }
}
