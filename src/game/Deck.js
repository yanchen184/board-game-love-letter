import { Card } from './Card.js';
import { CARD_DATA, getCardsToRemove } from './constants.js';

/**
 * Represents a deck of Love Letter cards
 * Handles deck creation, shuffling, and card distribution
 */
export class Deck {
  /**
   * Create a new deck with all 16 cards
   */
  constructor() {
    this.cards = this.createDeck();
    this.removedCards = [];
  }

  /**
   * Create a full 16-card deck based on CARD_DATA
   * @returns {number[]} Array of 16 card values
   */
  createDeck() {
    const deck = [];

    // Add each card type based on its count
    for (const [value, data] of Object.entries(CARD_DATA)) {
      const cardValue = parseInt(value);
      for (let i = 0; i < data.count; i++) {
        deck.push(cardValue);
      }
    }

    return deck;
  }

  /**
   * Shuffle the deck using Fisher-Yates algorithm
   * Modifies the deck in place
   */
  shuffle() {
    const deck = this.cards;

    for (let i = deck.length - 1; i > 0; i--) {
      // Generate random index from 0 to i (inclusive)
      const j = Math.floor(Math.random() * (i + 1));

      // Swap elements at i and j
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
  }

  /**
   * Draw the top card from the deck
   * @returns {number} Card value
   * @throws {Error} If deck is empty
   */
  draw() {
    if (this.cards.length === 0) {
      throw new Error('Cannot draw from empty deck');
    }

    return this.cards.pop();
  }

  /**
   * Peek at the top card without removing it
   * @returns {number|null} Card value or null if deck empty
   */
  peek() {
    if (this.cards.length === 0) {
      return null;
    }
    return this.cards[this.cards.length - 1];
  }

  /**
   * Get the number of cards remaining in deck
   * @returns {number} Number of cards
   */
  get size() {
    return this.cards.length;
  }

  /**
   * Check if deck is empty
   * @returns {boolean} True if no cards remain
   */
  isEmpty() {
    return this.cards.length === 0;
  }

  /**
   * Setup deck for game start
   * Removes N cards face-down based on player count
   * 2 players: remove 3 cards
   * 3-4 players: remove 1 card
   *
   * @param {number} playerCount - Number of players (2-4)
   * @throws {Error} If player count is invalid or deck too small
   */
  setupForPlayerCount(playerCount) {
    const cardsToRemove = getCardsToRemove(playerCount);

    if (this.cards.length < cardsToRemove) {
      throw new Error(
        `Not enough cards in deck. Need ${cardsToRemove}, have ${this.cards.length}`
      );
    }

    // Remove cards and store them
    for (let i = 0; i < cardsToRemove; i++) {
      const card = this.draw();
      this.removedCards.push(card);
    }

    return this.removedCards.slice(); // Return copy of removed cards
  }

  /**
   * Get removed cards (face-down cards)
   * @returns {number[]} Array of removed card values
   */
  getRemovedCards() {
    return this.removedCards.slice(); // Return copy
  }

  /**
   * Reset deck to initial state with all 16 cards
   */
  reset() {
    this.cards = this.createDeck();
    this.removedCards = [];
  }

  /**
   * Get a copy of the current deck state
   * @returns {number[]} Copy of cards array
   */
  getCards() {
    return this.cards.slice();
  }

  /**
   * Count cards of a specific value in the deck
   * @param {number} value - Card value to count
   * @returns {number} Count of cards with that value
   */
  countCard(value) {
    return this.cards.filter(card => card === value).length;
  }

  /**
   * String representation of deck
   * @returns {string} Deck description
   */
  toString() {
    return `Deck(${this.cards.length} cards, ${this.removedCards.length} removed)`;
  }

  /**
   * JSON representation
   * @returns {Object} Deck state
   */
  toJSON() {
    return {
      cards: this.cards.slice(),
      removedCards: this.removedCards.slice(),
      size: this.size,
    };
  }

  /**
   * Create a new shuffled deck ready for a game
   * @param {number} playerCount - Number of players (2-4)
   * @returns {Deck} New shuffled deck with cards removed
   */
  static createForGame(playerCount) {
    const deck = new Deck();
    deck.shuffle();
    deck.setupForPlayerCount(playerCount);
    return deck;
  }
}
