/**
 * Love Letter Game Constants
 * Contains all card data, game rules, and configuration
 */

/**
 * Card type constants (values 1-8)
 */
export const CARD_TYPES = {
  GUARD: 1,
  PRIEST: 2,
  BARON: 3,
  HANDMAID: 4,
  PRINCE: 5,
  KING: 6,
  COUNTESS: 7,
  PRINCESS: 8,
};

/**
 * Complete card data including Chinese/English names, values, counts, and descriptions
 */
export const CARD_DATA = {
  1: {
    name: '衛兵',
    nameEn: 'Guard',
    value: 1,
    count: 5,
    description: 'Guess another player\'s card (not Guard). If correct, that player is eliminated.',
    requiresTarget: true,
    requiresGuess: true,
  },
  2: {
    name: '牧師',
    nameEn: 'Priest',
    value: 2,
    count: 2,
    description: 'Look at another player\'s hand.',
    requiresTarget: true,
    requiresGuess: false,
  },
  3: {
    name: '男爵',
    nameEn: 'Baron',
    value: 3,
    count: 2,
    description: 'Compare hands with another player. Lower value is eliminated.',
    requiresTarget: true,
    requiresGuess: false,
  },
  4: {
    name: '侍女',
    nameEn: 'Handmaid',
    value: 4,
    count: 2,
    description: 'Protection until your next turn. Cannot be targeted by other players.',
    requiresTarget: false,
    requiresGuess: false,
  },
  5: {
    name: '王子',
    nameEn: 'Prince',
    value: 5,
    count: 2,
    description: 'Choose a player (may be yourself) to discard their hand and draw a new card.',
    requiresTarget: true,
    requiresGuess: false,
    canTargetSelf: true,
  },
  6: {
    name: '國王',
    nameEn: 'King',
    value: 6,
    count: 1,
    description: 'Trade hands with another player.',
    requiresTarget: true,
    requiresGuess: false,
  },
  7: {
    name: '伯爵夫人',
    nameEn: 'Countess',
    value: 7,
    count: 1,
    description: 'Must be discarded if caught with King or Prince. No effect when played.',
    requiresTarget: false,
    requiresGuess: false,
  },
  8: {
    name: '公主',
    nameEn: 'Princess',
    value: 8,
    count: 1,
    description: 'You are eliminated if you discard this card.',
    requiresTarget: false,
    requiresGuess: false,
  },
};

/**
 * Game rules and configuration
 */
export const GAME_RULES = {
  MIN_PLAYERS: 2,
  MAX_PLAYERS: 4,
  // Tokens needed to win based on player count
  WIN_TOKENS: {
    2: 7,
    3: 5,
    4: 4,
  },
  // Cards removed face-down at start based on player count
  CARDS_REMOVED: {
    2: 3,
    3: 1,
    4: 1,
  },
  DECK_SIZE: 16,
  MAX_HAND_SIZE: 2,
  // Valid guess values for Guard (cannot guess Guard itself)
  GUARD_VALID_GUESSES: [2, 3, 4, 5, 6, 7, 8],
};

/**
 * Game phase constants
 */
export const GAME_PHASES = {
  SETUP: 'setup',
  PLAYING: 'playing',
  ROUND_END: 'round_end',
  GAME_END: 'game_end',
};

/**
 * Get card data by value
 * @param {number} value - Card value (1-8)
 * @returns {Object} Card data object
 * @throws {Error} If card value is invalid
 */
export function getCardData(value) {
  const data = CARD_DATA[value];
  if (!data) {
    throw new Error(`Invalid card value: ${value}`);
  }
  return data;
}

/**
 * Check if a card requires a target
 * @param {number} cardValue - Card value (1-8)
 * @returns {boolean} True if card requires a target
 */
export function cardRequiresTarget(cardValue) {
  const data = getCardData(cardValue);
  return data.requiresTarget;
}

/**
 * Check if a card requires a guess value (only Guard)
 * @param {number} cardValue - Card value (1-8)
 * @returns {boolean} True if card requires a guess
 */
export function cardRequiresGuess(cardValue) {
  const data = getCardData(cardValue);
  return data.requiresGuess;
}

/**
 * Check if a card can target self (only Prince)
 * @param {number} cardValue - Card value (1-8)
 * @returns {boolean} True if card can target self
 */
export function cardCanTargetSelf(cardValue) {
  const data = getCardData(cardValue);
  return data.canTargetSelf || false;
}

/**
 * Get win token count for player count
 * @param {number} playerCount - Number of players (2-4)
 * @returns {number} Tokens needed to win
 * @throws {Error} If player count is invalid
 */
export function getWinTokens(playerCount) {
  const tokens = GAME_RULES.WIN_TOKENS[playerCount];
  if (tokens === undefined) {
    throw new Error(`Invalid player count: ${playerCount}. Must be 2-4.`);
  }
  return tokens;
}

/**
 * Get number of cards to remove at setup
 * @param {number} playerCount - Number of players (2-4)
 * @returns {number} Number of cards to remove face-down
 * @throws {Error} If player count is invalid
 */
export function getCardsToRemove(playerCount) {
  const count = GAME_RULES.CARDS_REMOVED[playerCount];
  if (count === undefined) {
    throw new Error(`Invalid player count: ${playerCount}. Must be 2-4.`);
  }
  return count;
}
