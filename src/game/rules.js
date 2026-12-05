import {
  CARD_TYPES,
  GAME_RULES,
  cardRequiresTarget,
  cardCanTargetSelf,
} from './constants.js';

/**
 * Game rule validation functions
 * Implements Love Letter game rules and constraints
 */

/**
 * Check if player must discard Countess
 * CRITICAL RULE: Must discard Countess if holding King OR Prince (not AND)
 *
 * @param {number[]} hand - Player's hand (array of card values)
 * @returns {boolean} True if must discard Countess
 */
export function mustDiscardCountess(hand) {
  if (hand.length === 0) return false;

  const hasCountess = hand.includes(CARD_TYPES.COUNTESS);
  const hasKing = hand.includes(CARD_TYPES.KING);
  const hasPrince = hand.includes(CARD_TYPES.PRINCE);

  // CRITICAL: OR not AND
  return hasCountess && (hasKing || hasPrince);
}

/**
 * Get valid targets for current player
 * Returns players that can be targeted (not eliminated, not protected, not self)
 *
 * @param {Player} currentPlayer - The player taking the action
 * @param {Player[]} allPlayers - All players in the game
 * @param {boolean} [canTargetSelf=false] - Whether card allows self-targeting
 * @returns {Player[]} Array of valid target players
 */
export function getValidTargets(currentPlayer, allPlayers, canTargetSelf = false) {
  return allPlayers.filter(player => {
    // Can't target self unless card allows it (Prince only)
    if (!canTargetSelf && player.id === currentPlayer.id) {
      return false;
    }

    // Can't target eliminated players
    if (player.eliminated) {
      return false;
    }

    // Can't target protected players (Handmaid)
    if (player.protected) {
      return false;
    }

    return true;
  });
}

/**
 * Handle scenario where all other players are protected
 * Returns the target player (self or null depending on card)
 *
 * @param {Player} currentPlayer - The player taking the action
 * @param {number} cardValue - Card being played
 * @param {Player[]} allPlayers - All players in game
 * @returns {Player|null} Target player or null if no action needed
 */
export function handleAllProtected(currentPlayer, cardValue, allPlayers) {
  const validTargets = getValidTargets(currentPlayer, allPlayers, false);

  // If there are valid targets, not all-protected scenario
  if (validTargets.length > 0) {
    return null;
  }

  // Prince can target self
  if (cardValue === CARD_TYPES.PRINCE) {
    return currentPlayer;
  }

  // Other cards that require targets: action is wasted
  // (Priest, Baron, King, Guard)
  return null;
}

/**
 * Validate if a card can be played from hand
 *
 * @param {number} cardValue - Card to play
 * @param {number[]} hand - Player's hand
 * @returns {boolean} True if card can be played
 */
export function canPlayCard(cardValue, hand) {
  // Must have the card in hand
  if (!hand.includes(cardValue)) {
    return false;
  }

  // CRITICAL: Countess rule
  if (mustDiscardCountess(hand)) {
    // Can only play Countess
    return cardValue === CARD_TYPES.COUNTESS;
  }

  return true;
}

/**
 * Validate guess value for Guard card
 * Guard cannot guess Guard (value 1)
 *
 * @param {number} guessValue - The guessed card value
 * @returns {boolean} True if guess is valid
 */
export function isValidGuardGuess(guessValue) {
  if (typeof guessValue !== 'number') {
    return false;
  }

  // CRITICAL: Cannot guess Guard (1)
  return GAME_RULES.GUARD_VALID_GUESSES.includes(guessValue);
}

/**
 * Check if a player is a valid target for a specific card
 *
 * @param {Player} player - Player to check
 * @param {Player} currentPlayer - Player taking the action
 * @param {number} cardValue - Card being played
 * @returns {boolean} True if player can be targeted
 */
export function isValidTarget(player, currentPlayer, cardValue) {
  // Can't target self unless card allows it
  const allowsSelfTarget = cardCanTargetSelf(cardValue);
  if (player.id === currentPlayer.id && !allowsSelfTarget) {
    return false;
  }

  // Can't target eliminated players
  if (player.eliminated) {
    return false;
  }

  // Can't target protected players
  if (player.protected) {
    return false;
  }

  return true;
}

/**
 * Validate a complete turn action
 * Checks card play validity, target validity, and guess validity
 *
 * @param {Object} turnData - Turn data
 * @param {number} turnData.cardValue - Card to play
 * @param {Player} turnData.player - Player taking turn
 * @param {Player|null} turnData.target - Target player (if applicable)
 * @param {number|null} turnData.guessValue - Guess value for Guard
 * @param {Player[]} turnData.allPlayers - All players in game
 * @returns {Object} Validation result {valid: boolean, error?: string}
 */
export function validateTurn({ cardValue, player, target, guessValue, allPlayers }) {
  // Check if card is in hand
  if (!player.hasCard(cardValue)) {
    return { valid: false, error: `Card ${cardValue} not in hand` };
  }

  // Check Countess rule
  if (!canPlayCard(cardValue, player.hand)) {
    return {
      valid: false,
      error: 'Must discard Countess when holding King or Prince',
    };
  }

  // Check if card requires target
  if (cardRequiresTarget(cardValue)) {
    const validTargets = getValidTargets(
      player,
      allPlayers,
      cardCanTargetSelf(cardValue)
    );

    if (validTargets.length === 0) {
      // All-protected scenario
      const fallbackTarget = handleAllProtected(player, cardValue, allPlayers);

      if (cardValue === CARD_TYPES.PRINCE && fallbackTarget) {
        // Prince can target self
        if (!target || target.id !== player.id) {
          return {
            valid: false,
            error: 'All other players protected. Must target self or choose not to play Prince.',
          };
        }
      } else {
        // Reason: the card is discarded with no effect, so no target or guess is needed
        return { valid: true };
      }
    } else {
      // Validate target
      if (!target) {
        return { valid: false, error: 'Card requires a target' };
      }

      if (!isValidTarget(target, player, cardValue)) {
        return { valid: false, error: 'Invalid target' };
      }
    }
  }

  // Validate Guard guess
  if (cardValue === CARD_TYPES.GUARD) {
    if (guessValue === null || guessValue === undefined) {
      return { valid: false, error: 'Guard requires a guess value' };
    }

    if (!isValidGuardGuess(guessValue)) {
      return {
        valid: false,
        error: 'Invalid guess. Cannot guess Guard (1). Must be 2-8.',
      };
    }
  }

  return { valid: true };
}

/**
 * Check if round should end
 * Ends when deck is empty OR only one active player remains
 *
 * @param {number} deckSize - Number of cards in deck
 * @param {Player[]} players - All players
 * @returns {boolean} True if round should end
 */
export function shouldEndRound(deckSize, players) {
  // Condition 1: Deck is empty
  if (deckSize === 0) {
    return true;
  }

  // Condition 2: Only one player remains (not eliminated)
  const activePlayers = players.filter(p => !p.eliminated);
  if (activePlayers.length <= 1) {
    return true;
  }

  return false;
}

/**
 * Determine winner of a round
 * Winner is player with highest card, or highest discard total in case of tie
 *
 * @param {Player[]} players - All players
 * @returns {Player} Winning player
 */
export function determineRoundWinner(players) {
  const activePlayers = players.filter(p => !p.eliminated);

  if (activePlayers.length === 0) {
    throw new Error('No active players to determine winner');
  }

  if (activePlayers.length === 1) {
    return activePlayers[0];
  }

  // Find highest card value
  const maxCardValue = Math.max(...activePlayers.map(p => p.hand[0]));

  // Get all players with highest card
  const tied = activePlayers.filter(p => p.hand[0] === maxCardValue);

  if (tied.length === 1) {
    return tied[0];
  }

  // CRITICAL: Tiebreaker - highest discard total
  return tied.reduce((best, player) => {
    const playerDiscardTotal = player.getDiscardTotal();
    const bestDiscardTotal = best.getDiscardTotal();
    return playerDiscardTotal > bestDiscardTotal ? player : best;
  });
}

/**
 * Check if player has won the game (enough tokens)
 *
 * @param {Player} player - Player to check
 * @param {number} playerCount - Total number of players in game
 * @returns {boolean} True if player has won
 */
export function hasWonGame(player, playerCount) {
  const requiredTokens = GAME_RULES.WIN_TOKENS[playerCount];
  if (!requiredTokens) {
    throw new Error(`Invalid player count: ${playerCount}`);
  }
  return player.tokens >= requiredTokens;
}
