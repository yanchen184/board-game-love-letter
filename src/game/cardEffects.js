import { CARD_TYPES } from './constants.js';

/**
 * Card effect implementations for Love Letter
 * Each function implements a specific card's effect
 */

/**
 * Guard effect (Value 1)
 * Guess another player's card (cannot guess Guard)
 * If correct, that player is eliminated
 *
 * @param {Player} player - Player playing the Guard
 * @param {Player} target - Target player
 * @param {number} guessValue - Guessed card value (2-8)
 * @param {Object} _gameState - Game state (unused)
 * @returns {Object} Effect result
 */
export function guard(player, target, guessValue, _gameState) {
  if (!target || !guessValue) {
    throw new Error('Guard requires target and guess value');
  }

  // Cannot guess Guard (1)
  if (guessValue === CARD_TYPES.GUARD) {
    throw new Error('Cannot guess Guard');
  }

  // Check if guess is correct
  const targetCard = target.hand[0];
  const correct = targetCard === guessValue;

  if (correct) {
    target.eliminate();
  }

  return {
    card: 'Guard',
    playerId: player.id,
    targetId: target.id,
    guessValue,
    correct,
    eliminated: correct,
  };
}

/**
 * Priest effect (Value 2)
 * Look at another player's hand
 *
 * @param {Player} player - Player playing the Priest
 * @param {Player} target - Target player
 * @param {*} _guessValue - Unused
 * @param {Object} _gameState - Game state (unused)
 * @returns {Object} Effect result with revealed card
 */
export function priest(player, target, _guessValue, _gameState) {
  if (!target) {
    throw new Error('Priest requires a target');
  }

  const revealedCard = target.hand[0];

  return {
    card: 'Priest',
    playerId: player.id,
    targetId: target.id,
    revealedCard,
  };
}

/**
 * Baron effect (Value 3)
 * Compare hands with another player
 * Player with lower value is eliminated
 * CRITICAL: Tie = both players survive
 *
 * @param {Player} player - Player playing the Baron
 * @param {Player} target - Target player
 * @param {*} _guessValue - Unused
 * @param {Object} _gameState - Game state (unused)
 * @returns {Object} Effect result
 */
export function baron(player, target, _guessValue, _gameState) {
  if (!target) {
    throw new Error('Baron requires a target');
  }

  const playerCard = player.hand[0];
  const targetCard = target.hand[0];

  let eliminated = null;

  if (playerCard > targetCard) {
    target.eliminate();
    eliminated = target.id;
  } else if (targetCard > playerCard) {
    player.eliminate();
    eliminated = player.id;
  }
  // CRITICAL: If equal, neither is eliminated (tie)

  return {
    card: 'Baron',
    playerId: player.id,
    playerCard,
    targetId: target.id,
    targetCard,
    eliminated,
  };
}

/**
 * Handmaid effect (Value 4)
 * Protect yourself until your next turn
 * Cannot be targeted by other players
 *
 * @param {Player} player - Player playing the Handmaid
 * @param {*} _target - Unused
 * @param {*} _guessValue - Unused
 * @param {Object} _gameState - Game state (unused)
 * @returns {Object} Effect result
 */
export function handmaid(player, _target, _guessValue, _gameState) {
  player.setProtection(true);

  return {
    card: 'Handmaid',
    playerId: player.id,
    protected: true,
  };
}

/**
 * Prince effect (Value 5)
 * Choose a player (may be yourself) to discard their hand and draw a new card
 * CRITICAL: If Princess is discarded, that player is eliminated
 * CRITICAL: If deck is empty, draw from removed cards
 *
 * @param {Player} player - Player playing the Prince
 * @param {Player} target - Target player (can be self)
 * @param {*} _guessValue - Unused
 * @param {Object} gameState - Game state (needed for deck and removed cards)
 * @returns {Object} Effect result
 */
export function prince(player, target, _guessValue, gameState) {
  if (!target) {
    throw new Error('Prince requires a target');
  }

  if (!gameState || !gameState.deck) {
    throw new Error('Prince requires game state with deck');
  }

  // Target discards their hand
  const discardedCard = target.hand[0];
  target.discard(discardedCard);

  // CRITICAL: If Princess is discarded, target is eliminated
  if (discardedCard === CARD_TYPES.PRINCESS) {
    target.eliminate();

    return {
      card: 'Prince',
      playerId: player.id,
      targetId: target.id,
      discardedCard,
      eliminated: true,
    };
  }

  // Draw new card
  let newCard;

  // CRITICAL: If deck is empty, draw from removed cards
  if (gameState.deck.size > 0) {
    newCard = gameState.deck.draw();
  } else if (gameState.removedCards && gameState.removedCards.length > 0) {
    newCard = gameState.removedCards.pop();
  } else {
    throw new Error('No cards available to draw (deck and removed cards empty)');
  }

  target.addCard(newCard);

  return {
    card: 'Prince',
    playerId: player.id,
    targetId: target.id,
    discardedCard,
    drewCard: newCard,
    eliminated: false,
  };
}

/**
 * King effect (Value 6)
 * Trade hands with another player
 *
 * @param {Player} player - Player playing the King
 * @param {Player} target - Target player
 * @param {*} _guessValue - Unused
 * @param {Object} _gameState - Game state (unused)
 * @returns {Object} Effect result
 */
export function king(player, target, _guessValue, _gameState) {
  if (!target) {
    throw new Error('King requires a target');
  }

  // Swap hands
  const playerCard = player.hand[0];
  const targetCard = target.hand[0];

  player.removeCard(playerCard);
  target.removeCard(targetCard);

  player.addCard(targetCard);
  target.addCard(playerCard);

  return {
    card: 'King',
    playerId: player.id,
    targetId: target.id,
    swapped: true,
  };
}

/**
 * Countess effect (Value 7)
 * No effect - this card is played passively
 * The real rule is enforced by mustDiscardCountess in rules.js
 *
 * @param {Player} player - Player playing the Countess
 * @param {*} _target - Unused
 * @param {*} _guessValue - Unused
 * @param {Object} _gameState - Game state (unused)
 * @returns {Object} Effect result
 */
export function countess(player, _target, _guessValue, _gameState) {
  return {
    card: 'Countess',
    playerId: player.id,
    effect: 'none',
  };
}

/**
 * Princess effect (Value 8)
 * If discarded, you are eliminated
 * NOTE: This is handled in GameState.takeTurn() before effects are applied
 * This function should not be called in normal gameplay
 *
 * @param {Player} player - Player who discarded Princess
 * @param {*} _target - Unused
 * @param {*} _guessValue - Unused
 * @param {Object} _gameState - Game state (unused)
 * @returns {Object} Effect result
 */
export function princess(player, _target, _guessValue, _gameState) {
  // Princess elimination happens on discard, not on effect application
  // This should be handled in GameState before calling card effects
  player.eliminate();

  return {
    card: 'Princess',
    playerId: player.id,
    eliminated: true,
  };
}

/**
 * Card effects lookup by name
 * Maps English card names (lowercase) to effect functions
 */
export const cardEffects = {
  guard,
  priest,
  baron,
  handmaid,
  prince,
  king,
  countess,
  princess,
};

/**
 * Execute a card effect by card value
 *
 * @param {number} cardValue - Card value (1-8)
 * @param {Player} player - Player playing the card
 * @param {Player|null} target - Target player (if applicable)
 * @param {number|null} guessValue - Guess value for Guard
 * @param {Object} gameState - Current game state
 * @returns {Object} Effect result
 */
export function executeCardEffect(cardValue, player, target, guessValue, gameState) {
  const cardNames = {
    1: 'guard',
    2: 'priest',
    3: 'baron',
    4: 'handmaid',
    5: 'prince',
    6: 'king',
    7: 'countess',
    8: 'princess',
  };

  const effectName = cardNames[cardValue];
  if (!effectName) {
    throw new Error(`Invalid card value: ${cardValue}`);
  }

  const effect = cardEffects[effectName];
  return effect(player, target, guessValue, gameState);
}
