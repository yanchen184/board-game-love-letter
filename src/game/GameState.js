import { Deck } from './Deck.js';
import { Player } from './Player.js';
import {
  GAME_RULES, cardCanTargetSelf, cardRequiresTarget, getCardData,
} from './constants.js';
import {
  getValidTargets,
  validateTurn,
  shouldEndRound,
  determineRoundWinner,
  hasWonGame,
} from './rules.js';
import { executeCardEffect } from './cardEffects.js';

/**
 * Main game state manager
 * Orchestrates game flow, turns, rounds, and win conditions
 */
export class GameState {
  /**
   * Create a new game
   * @param {Player[]} players - Array of 2-4 players
   * @param {Object} [options] - Optional configuration
   * @param {number} [options.roundNumber=0] - Starting round number
   */
  constructor(players, options = {}) {
    // Validate player count
    if (!players || players.length < GAME_RULES.MIN_PLAYERS || players.length > GAME_RULES.MAX_PLAYERS) {
      throw new Error(
        `Game requires ${GAME_RULES.MIN_PLAYERS}-${GAME_RULES.MAX_PLAYERS} players`
      );
    }

    // Validate all players are Player instances
    if (!players.every(p => p instanceof Player)) {
      throw new Error('All players must be Player instances');
    }

    this.players = players;
    this.playerCount = players.length;
    this.deck = new Deck();
    this.removedCards = [];
    this.currentPlayerIndex = 0;
    this.nextStarterIndex = 0;
    this.roundNumber = options.roundNumber || 0;
    this.gameOver = false;
    this.winner = null;
    this.turnHistory = [];
  }

  /**
   * Get current player
   * @returns {Player} Current player
   */
  getCurrentPlayer() {
    return this.players[this.currentPlayerIndex];
  }

  /**
   * Get active (non-eliminated) players
   * @returns {Player[]} Active players
   */
  getActivePlayers() {
    return this.players.filter(p => !p.eliminated);
  }

  /**
   * Start a new round
   * - Reset all players
   * - Create new deck
   * - Deal cards
   * - Remove cards based on player count
   */
  startNewRound() {
    this.roundNumber++;

    // Reset all players for new round
    this.players.forEach(p => p.resetForNewRound());

    // Create and shuffle deck
    this.deck = new Deck();
    this.deck.shuffle();

    // Remove cards face-down based on player count
    this.removedCards = this.deck.setupForPlayerCount(this.playerCount);

    // Deal one card to each player
    this.players.forEach(player => {
      const card = this.deck.draw();
      player.addCard(card);
    });

    // Reason: the previous round's winner starts the next round (first round: seat 0)
    this.currentPlayerIndex = this.nextStarterIndex;
  }

  /**
   * Clear protection from all players
   */
  clearProtections() {
    this.players.forEach(p => p.clearProtection());
  }

  /**
   * Advance to next active player
   */
  nextTurn() {
    // Move to next player (circular)
    do {
      this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.playerCount;
    } while (this.players[this.currentPlayerIndex].eliminated);

    // Reason: Handmaid protects until the protected player's own next turn starts
    this.getCurrentPlayer().clearProtection();
  }

  /**
   * Whether a targeted card has nobody to target (all others protected or eliminated).
   * Prince can always target self, so it never falls into this case.
   * @param {Player} player - Current player
   * @param {number} cardValue - Card being played
   * @returns {boolean} True if the card is discarded without effect
   */
  hasNoTarget(player, cardValue) {
    return cardRequiresTarget(cardValue)
      && !cardCanTargetSelf(cardValue)
      && getValidTargets(player, this.players).length === 0;
  }

  /**
   * Execute a player's turn
   * @param {Object} turnData - Turn parameters
   * @param {number} turnData.cardValue - Card to play
   * @param {Player|null} [turnData.target] - Target player (if applicable)
   * @param {number|null} [turnData.guessValue] - Guess value for Guard
   * @returns {Object} Turn result
   */
  takeTurn({ cardValue, target = null, guessValue = null }) {
    const player = this.getCurrentPlayer();

    // Validate player is not eliminated
    if (player.eliminated) {
      throw new Error('Eliminated player cannot take turn');
    }

    // Validate player has a hand
    if (player.hand.length === 0) {
      throw new Error('Player has no cards in hand');
    }

    // Draw a card (player should now have 2 cards)
    const drawnCard = this.deck.draw();
    player.addCard(drawnCard);

    // Validate the turn
    const validation = validateTurn({
      cardValue,
      player,
      target,
      guessValue,
      allPlayers: this.players,
    });

    if (!validation.valid) {
      // Reason: an invalid play must leave hand and deck exactly as before so the player can retry
      player.removeCard(drawnCard);
      this.deck.cards.push(drawnCard);
      throw new Error(`Invalid turn: ${validation.error}`);
    }

    const noTarget = this.hasNoTarget(player, cardValue);

    // Remove card from hand and discard it
    player.discard(cardValue);

    // CRITICAL: Princess auto-elimination (before executing effect)
    if (cardValue === 8) {
      player.eliminate();
      const result = {
        card: 'Princess',
        playerId: player.id,
        eliminated: true,
        cardValue,
      };
      this.turnHistory.push(result);
      return result;
    }

    // Reason: with every opponent protected, a targeted card is discarded with no effect
    const effectResult = noTarget
      ? { card: getCardData(cardValue).nameEn, playerId: player.id, effect: 'none', noTarget: true }
      : executeCardEffect(cardValue, player, target, guessValue, this);

    // Record turn in history
    this.turnHistory.push({
      ...effectResult,
      roundNumber: this.roundNumber,
      turnNumber: this.turnHistory.length + 1,
    });

    return effectResult;
  }

  /**
   * Check if round should end
   * @returns {boolean} True if round is over
   */
  isRoundOver() {
    return shouldEndRound(this.deck.size, this.players);
  }

  /**
   * End current round and award token to winner
   * @returns {Object} Round result
   */
  endRound() {
    const winner = determineRoundWinner(this.players);
    winner.addToken();
    this.nextStarterIndex = this.players.indexOf(winner);

    const result = {
      roundNumber: this.roundNumber,
      winner: winner.id,
      winnerName: winner.name,
      tokens: winner.tokens,
      endCondition: this.deck.size === 0 ? 'deck_empty' : 'last_player',
    };

    // Check if player won the game
    if (hasWonGame(winner, this.playerCount)) {
      this.gameOver = true;
      this.winner = winner;
      result.gameOver = true;
      result.gameWinner = winner.id;
    }

    return result;
  }

  /**
   * Get current game state as JSON
   * @param {boolean} [hideHands=false] - Hide player hands and deck contents
   * @returns {Object} Game state
   */
  toJSON(hideHands = false) {
    return {
      roundNumber: this.roundNumber,
      currentPlayerIndex: this.currentPlayerIndex,
      nextStarterIndex: this.nextStarterIndex,
      currentPlayerId: this.getCurrentPlayer().id,
      deckSize: this.deck.size,
      ...(hideHands ? {} : { deck: this.deck.getCards() }),
      removedCards: [...this.removedCards],
      players: this.players.map(p => p.toJSON(hideHands)),
      gameOver: this.gameOver,
      winner: this.winner ? this.winner.id : null,
      activePlayers: this.getActivePlayers().length,
    };
  }

  /**
   * Create game from JSON data
   * @param {Object} data - Saved game state from toJSON() (must include deck)
   * @returns {GameState} Restored game state
   * @throws {Error} If the saved state has no deck contents (e.g. toJSON(true))
   */
  static fromJSON(data) {
    if (!Array.isArray(data.deck)) {
      throw new Error('Saved game is missing deck cards');
    }
    const players = data.players.map(p => Player.fromJSON(p));
    const game = new GameState(players, { roundNumber: data.roundNumber });

    game.currentPlayerIndex = data.currentPlayerIndex;
    game.nextStarterIndex = data.nextStarterIndex || 0;
    game.deck.cards = [...data.deck];
    game.removedCards = data.removedCards || [];
    game.gameOver = data.gameOver || false;

    if (data.winner) {
      game.winner = players.find(p => p.id === data.winner);
    }

    return game;
  }
}
