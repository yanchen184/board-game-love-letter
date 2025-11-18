import { GAME_RULES } from './constants.js';

/**
 * Represents a player in the Love Letter game
 * Manages player state including hand, tokens, and status
 */
export class Player {
  /**
   * Create a new player
   * @param {string} id - Unique player identifier
   * @param {string} name - Player display name
   */
  constructor(id, name) {
    if (!id) {
      throw new Error('Player ID is required');
    }
    if (!name || name.trim() === '') {
      throw new Error('Player name is required');
    }

    this.id = id;
    this.name = name.trim();
    this.hand = [];
    this.discardPile = [];
    this.tokens = 0;
    this.eliminated = false;
    this.protected = false;
  }

  /**
   * Add a card to player's hand
   * @param {number} cardValue - Card value to add (1-8)
   * @throws {Error} If hand is full or card is invalid
   */
  addCard(cardValue) {
    if (this.hand.length >= GAME_RULES.MAX_HAND_SIZE) {
      throw new Error(`Hand is full. Maximum ${GAME_RULES.MAX_HAND_SIZE} cards allowed.`);
    }

    if (typeof cardValue !== 'number' || cardValue < 1 || cardValue > 8) {
      throw new Error(`Invalid card value: ${cardValue}`);
    }

    this.hand.push(cardValue);
  }

  /**
   * Remove a specific card from hand
   * @param {number} cardValue - Card value to remove (1-8)
   * @returns {number} The removed card value
   * @throws {Error} If card not in hand
   */
  removeCard(cardValue) {
    const index = this.hand.indexOf(cardValue);

    if (index === -1) {
      throw new Error(`Card ${cardValue} not in hand`);
    }

    const removed = this.hand.splice(index, 1)[0];
    return removed;
  }

  /**
   * Discard a card (remove from hand and add to discard pile)
   * @param {number} cardValue - Card value to discard
   * @returns {number} The discarded card value
   */
  discard(cardValue) {
    const card = this.removeCard(cardValue);
    this.discardPile.push(card);
    return card;
  }

  /**
   * Get total value of all discarded cards
   * Used for tie-breaking
   * @returns {number} Sum of discard pile values
   */
  getDiscardTotal() {
    return this.discardPile.reduce((sum, card) => sum + card, 0);
  }

  /**
   * Check if player has a specific card in hand
   * @param {number} cardValue - Card value to check
   * @returns {boolean} True if card is in hand
   */
  hasCard(cardValue) {
    return this.hand.includes(cardValue);
  }

  /**
   * Get a copy of the player's hand
   * @returns {number[]} Array of card values
   */
  getHand() {
    return this.hand.slice();
  }

  /**
   * Get a copy of the discard pile
   * @returns {number[]} Array of discarded card values
   */
  getDiscardPile() {
    return this.discardPile.slice();
  }

  /**
   * Add a token (win a round)
   * @param {number} [count=1] - Number of tokens to add
   */
  addToken(count = 1) {
    if (count < 0) {
      throw new Error('Cannot add negative tokens');
    }
    this.tokens += count;
  }

  /**
   * Reset player state for new round
   * Clears hand, discard pile, and status flags
   * Keeps tokens and ID
   */
  resetForNewRound() {
    this.hand = [];
    this.discardPile = [];
    this.eliminated = false;
    this.protected = false;
  }

  /**
   * Eliminate player from current round
   */
  eliminate() {
    this.eliminated = true;
    this.protected = false; // Eliminated players can't be protected
  }

  /**
   * Set protection status (Handmaid effect)
   * @param {boolean} [isProtected=true] - Protection status
   */
  setProtection(isProtected = true) {
    this.protected = isProtected;
  }

  /**
   * Clear protection status (at start of player's turn)
   */
  clearProtection() {
    this.protected = false;
  }

  /**
   * Check if player is still active (not eliminated)
   * @returns {boolean} True if player can still play
   */
  isActive() {
    return !this.eliminated;
  }

  /**
   * Check if player can be targeted by other players
   * @returns {boolean} True if player can be targeted
   */
  isTargetable() {
    return !this.eliminated && !this.protected;
  }

  /**
   * Get player's current hand size
   * @returns {number} Number of cards in hand
   */
  getHandSize() {
    return this.hand.length;
  }

  /**
   * String representation of player
   * @returns {string} Player description
   */
  toString() {
    return `Player ${this.name} (${this.id}): ${this.tokens} tokens, ${this.hand.length} cards`;
  }

  /**
   * JSON representation for serialization
   * @param {boolean} [hideHand=false] - Whether to hide hand cards
   * @returns {Object} Player state
   */
  toJSON(hideHand = false) {
    return {
      id: this.id,
      name: this.name,
      hand: hideHand ? ['?'] : this.hand.slice(),
      handSize: this.hand.length,
      discardPile: this.discardPile.slice(),
      tokens: this.tokens,
      eliminated: this.eliminated,
      protected: this.protected,
    };
  }

  /**
   * Compare players for equality
   * @param {Player} other - Another player
   * @returns {boolean} True if same player (by ID)
   */
  equals(other) {
    if (!(other instanceof Player)) {
      return false;
    }
    return this.id === other.id;
  }

  /**
   * Create a new player from data
   * @param {Object} data - Player data
   * @returns {Player} New player instance
   */
  static fromJSON(data) {
    const player = new Player(data.id, data.name);
    player.hand = data.hand ? [...data.hand] : [];
    player.discardPile = data.discardPile ? [...data.discardPile] : [];
    player.tokens = data.tokens || 0;
    player.eliminated = data.eliminated || false;
    player.protected = data.protected || false;
    return player;
  }
}
