name: "Love Letter Board Game - Phase 1: Core Game Logic Implementation"
description: |
  Comprehensive PRP for implementing the foundational game engine for Love Letter card game.
  This Phase 1 focuses on pure JavaScript game logic, card system, and rule validation -
  independent of UI or Firebase. Build a solid, testable foundation before adding React/Firebase.

---

## Goal

Build a robust, fully-tested game engine for Love Letter that correctly implements all 8 card types, game rules, and edge cases. This engine must be framework-agnostic (pure JavaScript/TypeScript) so it can be integrated with React/Firebase in later phases.

**End State**:
- Complete card system with all 8 card types and their effects
- Game state manager handling 2-4 players, turns, rounds, and win conditions
- Rule validator ensuring all moves are legal according to official Love Letter rules
- Comprehensive test suite (>80% coverage) proving correctness
- Ready for React integration in Phase 2

## Why

- **Business Value**: Creates the core gameplay experience that makes the game fun and fair
- **Technical Foundation**: All future features (UI, multiplayer, animations) depend on correct game logic
- **Risk Mitigation**: Catching rule bugs early prevents cascading issues in React/Firebase layers
- **Testability**: Pure logic functions are easier to test than UI components
- **Reusability**: Game engine can be used for single-player AI, testing, or even CLI version

## What

### User-Visible Behavior (via tests/CLI initially)
- Deal cards correctly (1 removed face-down, 1 to each player)
- Execute all 8 card effects accurately (Guard guess, Priest peek, Baron compare, etc.)
- Handle special rules (Countess auto-discard, Princess elimination, Handmaid protection)
- Determine round winners (last standing OR highest card)
- Track game progress (tokens, rounds, game winner)

### Technical Requirements
- **Language**: JavaScript ES6+ (or TypeScript if preferred)
- **Testing**: Vitest with >80% coverage
- **No Dependencies**: Pure game logic, no React/Firebase yet
- **File Size**: Keep modules under 500 lines (as per CLAUDE.md)
- **Documentation**: JSDoc comments for all public functions

### Success Criteria
- [ ] All 8 card types implemented with correct effects
- [ ] Game handles 2-4 players correctly
- [ ] All edge cases handled (Countess rule, Princess elimination, all-protected scenario)
- [ ] Round and game win conditions work correctly
- [ ] Test suite has >80% coverage and all tests pass
- [ ] No linting errors (ESLint)
- [ ] Can simulate a complete game programmatically
- [ ] Ready for React UI integration (exported classes/functions)

## All Needed Context

### Documentation & References
```yaml
# MUST READ - Critical Context Files
- file: PLANNING.md
  why: Complete technical architecture, game rules, card distributions
  critical: Lines 11-38 (Card Types & Distribution), Lines 183-280 (Development Phases)

- file: CLAUDE.md
  why: Project coding conventions, file size limits, testing requirements
  critical: Lines 7-16 (Code Structure), Lines 18-26 (Testing), Lines 103-110 (Game Logic Gotchas)

- file: INITIAL.md
  why: Feature requirements, gotchas, common mistakes
  critical: Lines 86-94 (Common AI Coding Assistant Gotchas)

- file: TASK.md
  why: Detailed task breakdown for Phase 1
  critical: Lines 11-71 (Phase 1 tasks and testing requirements)

# External Documentation
- url: https://www.orderofgamers.com/downloads/LoveLetter_v3.pdf
  why: Official Love Letter rules reference
  critical: Card effects, special rules, win conditions

- url: https://vitest.dev/api/
  why: Vitest testing API for writing unit tests
  section: Expect API, describe/test blocks

- url: https://markmywords.substack.com/p/love-letter-strategy-the-replication
  why: Deep analysis of Love Letter strategy and edge cases
  critical: Understanding card interactions and edge cases

# Game Rules (from PLANNING.md)
- 16 cards total: Guard(5), Priest(2), Baron(2), Handmaid(2), Prince(2), King(1), Countess(1), Princess(1)
- Values: Guard=1, Priest=2, Baron=3, Handmaid=4, Prince=5, King=6, Countess=7, Princess=8
- Players: 2-4 (different win token counts: 2p=7 tokens, 3p=5 tokens, 4p=4 tokens)
- Setup: Remove 1 card face-down (3 for 2-player), deal 1 card to each player
- Turn: Draw 1 card, play 1 card (discard and apply effect)
- Round End: Deck empty OR only 1 player left (not eliminated/protected)
- Round Winner: Last standing OR highest card value (ties: highest discarded total)
```

### Current Codebase Structure (Partial - UI examples exist)
```bash
board-game-love-letter/
├── src/
│   ├── components/           # UI components (ignore for Phase 1)
│   │   ├── auth/
│   │   ├── game/
│   │   └── lobby/
│   ├── styles/              # CSS (ignore for Phase 1)
│   └── utils/               # Shared utilities
│       └── animations.js    # GSAP animations (ignore for Phase 1)
├── docs/
│   └── UX_FLOW.md          # User experience design
├── PLANNING.md             # ⭐ READ THIS - Technical architecture
├── TASK.md                 # ⭐ READ THIS - Task breakdown
├── CLAUDE.md               # ⭐ READ THIS - Coding conventions
└── INITIAL.md              # ⭐ READ THIS - Requirements & gotchas
```

### Desired Codebase Tree After Phase 1
```bash
board-game-love-letter/
├── src/
│   ├── game/                  # ⭐ NEW - Core game logic
│   │   ├── Card.js           # Card class (value, name, effect)
│   │   ├── Deck.js           # Deck management (shuffle, draw)
│   │   ├── Player.js         # Player state (hand, tokens, status)
│   │   ├── GameState.js      # Game state manager
│   │   ├── cardEffects.js    # Card effect implementations
│   │   ├── rules.js          # Rule validation functions
│   │   └── constants.js      # Game constants (card data, values)
│   ├── __tests__/            # ⭐ NEW - Test files
│   │   ├── Card.test.js
│   │   ├── Deck.test.js
│   │   ├── Player.test.js
│   │   ├── GameState.test.js
│   │   ├── cardEffects.test.js
│   │   └── gameFlow.test.js  # Integration test
│   ├── components/           # Existing UI (untouched)
│   ├── styles/              # Existing CSS (untouched)
│   └── utils/               # Shared utilities
├── package.json             # ⭐ NEW - Dependencies
├── vite.config.js           # ⭐ NEW - Vite config
├── .eslintrc.js             # ⭐ NEW - ESLint config
└── vitest.config.js         # ⭐ NEW - Vitest config
```

### Known Gotchas & Library Quirks
```javascript
// CRITICAL GAME RULES (from INITIAL.md and PLANNING.md)

// 1. Countess Rule - Must auto-discard if holding King OR Prince (not AND)
if (player.hand.includes(COUNTESS) &&
    (player.hand.includes(KING) || player.hand.includes(PRINCE))) {
  // MUST discard Countess automatically
  // Player cannot choose to discard King/Prince instead
}

// 2. Princess Elimination - Happens on DISCARD, not on being targeted
if (discardedCard === PRINCESS) {
  player.eliminated = true; // Immediate elimination
}

// 3. Guard Restriction - Cannot guess "Guard" (value 1)
if (card === GUARD) {
  const validGuesses = [2, 3, 4, 5, 6, 7, 8]; // 1 is excluded
}

// 4. Handmaid Protection - Lasts until NEXT turn starts, not entire round
player.protected = true; // Set when Handmaid played
// On next turn start (not end):
player.protected = false;

// 5. Deck Setup - Remove cards BEFORE dealing
// 2 players: Remove 3 cards face-down
// 3-4 players: Remove 1 card face-down
const removedCards = playerCount === 2 ? 3 : 1;

// 6. Baron Tie - Both players SURVIVE if same value
if (player1.hand === player2.hand) {
  // Neither is eliminated
}

// 7. All-Protected Targeting - If all others protected, skip turn OR target self
const targetablePlayers = players.filter(p => !p.protected && !p.eliminated);
if (targetablePlayers.length === 0) {
  // Player can skip OR target themselves (depends on card)
}

// 8. Round End Conditions - Deck empty OR only one player remains
const activePlayersCount = players.filter(p => !p.eliminated).length;
if (deck.length === 0 || activePlayersCount === 1) {
  endRound();
}

// 9. Round Winner (Tie-breaking) - Highest card, then highest discard total
const winner = players.reduce((best, p) => {
  if (p.hand > best.hand) return p;
  if (p.hand === best.hand && p.discardTotal > best.discardTotal) return p;
  return best;
});
```

## Implementation Blueprint

### Phase 1 Task List (In Order)

```yaml
Task 0: Project Initialization
  Description: Set up Node.js project with Vite, Vitest, ESLint
  Why First: Need development environment before writing code
  Files to CREATE:
    - package.json (via npm init vite@latest)
    - vite.config.js
    - vitest.config.js
    - .eslintrc.js
    - src/game/ directory
    - src/__tests__/ directory
  Validation: npm run dev starts, npm run test runs

Task 1: Card Constants & Card Class
  Description: Define all 8 card types with metadata and create Card class
  Why First: Foundation for all game logic
  Files to CREATE:
    - src/game/constants.js (card definitions, game rules constants)
    - src/game/Card.js (Card class)
    - src/__tests__/Card.test.js
  Key Logic:
    - Card data: value, name, nameEn, count, effect description
    - Card class: constructor, validation, toString method
  Tests Required:
    - Card creation with valid values
    - Invalid card values throw errors
    - Card properties are immutable
  Validation: npm run test -- Card.test.js

Task 2: Deck Management
  Description: Implement deck creation, shuffling, drawing, setup logic
  Why Second: Need deck before dealing cards to players
  Files to CREATE:
    - src/game/Deck.js
    - src/__tests__/Deck.test.js
  Key Logic:
    - Create full 16-card deck
    - Fisher-Yates shuffle
    - Draw card (remove from deck)
    - Setup: remove N cards face-down based on player count
  Tests Required:
    - Deck has 16 cards initially
    - Shuffle randomizes order
    - Draw reduces deck size
    - Setup removes correct number of cards (1 for 3-4p, 3 for 2p)
    - Cannot draw from empty deck
  Validation: npm run test -- Deck.test.js

Task 3: Player State Management
  Description: Implement Player class with hand, tokens, status
  Why Third: Need player representation before game flow
  Files to CREATE:
    - src/game/Player.js
    - src/__tests__/Player.test.js
  Key Logic:
    - Player properties: id, name, hand[], tokens, eliminated, protected
    - Add/remove cards from hand
    - Discard pile tracking
    - Protection status
  Tests Required:
    - Player initialization
    - Add card to hand (max 2)
    - Remove card from hand
    - Track discard pile
    - Protection flag management
  Validation: npm run test -- Player.test.js

Task 4: Card Effects Implementation
  Description: Implement all 8 card effect functions
  Why Fourth: Core gameplay mechanics
  Files to CREATE:
    - src/game/cardEffects.js
    - src/__tests__/cardEffects.test.js
  Key Logic (one function per card):
    - Guard: Guess opponent's card (2-8 only)
    - Priest: View opponent's hand
    - Baron: Compare hands, lower eliminated
    - Handmaid: Set protection until next turn
    - Prince: Force discard and redraw (or eliminate if Princess)
    - King: Swap hands with opponent
    - Countess: No effect (passive auto-discard rule)
    - Princess: Elimination if discarded
  Tests Required (each card):
    - Guard: Correct guess eliminates, wrong guess nothing, cannot guess 1
    - Priest: Returns opponent's card without modifying
    - Baron: Correct elimination logic, tie handling
    - Handmaid: Sets protection flag
    - Prince: Discard/redraw, Princess elimination, deck empty handling
    - King: Swaps hands correctly
    - Countess: Passive (tested in GameState)
    - Princess: Eliminates player when discarded
    - All: Cannot target protected/eliminated players
  Validation: npm run test -- cardEffects.test.js

Task 5: Rule Validation
  Description: Implement move validation and special rules
  Why Fifth: Ensures legal moves before executing
  Files to CREATE:
    - src/game/rules.js
    - src/__tests__/rules.test.js
  Key Logic:
    - Can player play this card?
    - Countess auto-discard check
    - Valid target selection
    - Protected player handling
    - All-protected scenario
  Tests Required:
    - Countess forced discard when holding King/Prince
    - Cannot target protected players
    - Cannot target eliminated players
    - All-protected scenario handling
    - Valid card play validation
  Validation: npm run test -- rules.test.js

Task 6: Game State Manager
  Description: Orchestrate entire game flow (rounds, turns, win conditions)
  Why Sixth: Brings all components together
  Files to CREATE:
    - src/game/GameState.js
    - src/__tests__/GameState.test.js
  Key Logic:
    - Initialize game (2-4 players)
    - Setup round (deal cards, remove face-down)
    - Process turn (draw, choose card, play card, apply effect)
    - Check round end (deck empty OR 1 player left)
    - Determine round winner (highest card OR tiebreak)
    - Award tokens, check game winner
    - Turn rotation
  Tests Required:
    - Game initialization with 2-4 players
    - Round setup (correct cards dealt/removed)
    - Complete turn execution
    - Round end detection
    - Round winner determination
    - Tie-breaking logic
    - Token awarding
    - Game winner detection (7/5/4 tokens for 2/3/4 players)
    - Turn rotation
  Validation: npm run test -- GameState.test.js

Task 7: Integration Test - Full Game Simulation
  Description: End-to-end test simulating complete games
  Why Last: Validates all components working together
  Files to CREATE:
    - src/__tests__/gameFlow.test.js
  Key Tests:
    - 2-player game to completion
    - 3-player game to completion
    - 4-player game to completion
    - All 8 card types get played
    - Special rules trigger (Countess, Princess, etc.)
    - Edge cases (all protected, deck empty, ties)
  Validation: npm run test -- gameFlow.test.js

Task 8: Code Quality & Documentation
  Description: Ensure code meets quality standards
  Files to MODIFY:
    - All src/game/*.js files (add JSDoc)
    - README.md (update with Phase 1 completion)
    - TASK.md (mark Phase 1 tasks complete)
  Requirements:
    - JSDoc for all public functions
    - ESLint clean (no errors)
    - Test coverage >80%
    - No console.logs in production code
  Validation: npm run lint && npm run test:coverage
```

### Data Models and Structure

```javascript
// src/game/constants.js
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

export const CARD_DATA = {
  1: {
    name: '衛兵',
    nameEn: 'Guard',
    value: 1,
    count: 5,
    description: 'Guess another player\'s card (not Guard)',
  },
  // ... (all 8 cards)
};

export const GAME_RULES = {
  MIN_PLAYERS: 2,
  MAX_PLAYERS: 4,
  WIN_TOKENS: { 2: 7, 3: 5, 4: 4 },
  CARDS_REMOVED: { 2: 3, 3: 1, 4: 1 },
  DECK_SIZE: 16,
};

// src/game/Card.js
export class Card {
  constructor(value) {
    if (!CARD_DATA[value]) throw new Error(`Invalid card value: ${value}`);
    this.value = value;
    this.data = CARD_DATA[value];
  }

  get name() { return this.data.name; }
  get nameEn() { return this.data.nameEn; }
  // ... getters
}

// src/game/Player.js
export class Player {
  constructor(id, name) {
    this.id = id;
    this.name = name;
    this.hand = []; // max 2 cards
    this.discardPile = [];
    this.tokens = 0;
    this.eliminated = false;
    this.protected = false;
  }

  addCard(card) { /* ... */ }
  removeCard(cardValue) { /* ... */ }
  discard(card) { /* ... */ }
  reset() { /* ... */ }
}

// src/game/Deck.js
export class Deck {
  constructor() {
    this.cards = this.createDeck();
  }

  createDeck() { /* Return array of 16 Cards */ }
  shuffle() { /* Fisher-Yates shuffle */ }
  draw() { /* Remove and return top card */ }
  setupForPlayerCount(count) { /* Remove N cards face-down */ }
}

// src/game/GameState.js
export class GameState {
  constructor(playerCount) {
    this.players = [];
    this.deck = new Deck();
    this.currentPlayerIndex = 0;
    this.currentRound = 1;
    this.removedCards = [];
    this.gamePhase = 'setup'; // setup, playing, round_end, game_end
  }

  initializePlayers(names) { /* ... */ }
  startRound() { /* Deal cards, setup deck */ }
  takeTurn(cardToPlay, target, guessValue) { /* Execute turn */ }
  checkRoundEnd() { /* Deck empty OR 1 player left */ }
  determineRoundWinner() { /* Highest card + tiebreak */ }
  awardToken(playerId) { /* Give token */ }
  checkGameWinner() { /* Check if anyone has WIN_TOKENS */ }
}

// src/game/cardEffects.js
export const cardEffects = {
  guard(player, target, guessValue, gameState) { /* ... */ },
  priest(player, target, gameState) { /* ... */ },
  baron(player, target, gameState) { /* ... */ },
  handmaid(player, gameState) { /* ... */ },
  prince(player, target, gameState) { /* ... */ },
  king(player, target, gameState) { /* ... */ },
  countess(player, gameState) { /* ... */ },
  princess(player, gameState) { /* ... */ },
};

// src/game/rules.js
export const rules = {
  mustDiscardCountess(hand) {
    return hand.includes(7) && (hand.includes(5) || hand.includes(6));
  },

  getValidTargets(currentPlayer, allPlayers) {
    return allPlayers.filter(p =>
      p.id !== currentPlayer.id &&
      !p.eliminated &&
      !p.protected
    );
  },

  canPlayCard(card, hand) { /* ... */ },

  handleAllProtected(currentPlayer, card) { /* ... */ },
};
```

### Pseudocode for Critical Functions

```javascript
// Task 6: GameState.takeTurn() - CRITICAL FUNCTION
/**
 * Execute a player's turn
 * @param {number} cardToPlay - Card value to play (1-8)
 * @param {string} [target] - Target player ID (if required)
 * @param {number} [guessValue] - Guess value for Guard (2-8)
 * @returns {Object} Turn result with effects applied
 */
takeTurn(cardToPlay, target = null, guessValue = null) {
  // STEP 1: Validation
  const currentPlayer = this.players[this.currentPlayerIndex];

  // Check if card is in hand
  if (!currentPlayer.hand.includes(cardToPlay)) {
    throw new Error('Card not in hand');
  }

  // CRITICAL: Check Countess rule
  if (rules.mustDiscardCountess(currentPlayer.hand) && cardToPlay !== COUNTESS) {
    throw new Error('Must discard Countess when holding King or Prince');
  }

  // Validate target if required
  if (this.cardRequiresTarget(cardToPlay) && !target) {
    const validTargets = rules.getValidTargets(currentPlayer, this.players);
    if (validTargets.length > 0) {
      throw new Error('Card requires a target');
    }
    // If no valid targets, handle all-protected scenario
    target = rules.handleAllProtected(currentPlayer, cardToPlay);
  }

  // STEP 2: Discard card
  currentPlayer.removeCard(cardToPlay);
  currentPlayer.discard(cardToPlay);

  // CRITICAL: Princess elimination happens immediately on discard
  if (cardToPlay === CARD_TYPES.PRINCESS) {
    currentPlayer.eliminated = true;
    return { eliminated: true, card: cardToPlay };
  }

  // STEP 3: Apply card effect
  const effect = cardEffects[CARD_DATA[cardToPlay].nameEn.toLowerCase()];
  const result = effect(currentPlayer, target, guessValue, this);

  // STEP 4: Clean up protection (if it was their last turn's protection)
  // Handmaid protection lasts until THIS player's NEXT turn
  // So clear protection flags at START of turn, not end

  // STEP 5: Check round end
  if (this.checkRoundEnd()) {
    this.gamePhase = 'round_end';
    const winner = this.determineRoundWinner();
    this.awardToken(winner.id);

    if (this.checkGameWinner()) {
      this.gamePhase = 'game_end';
    }
  } else {
    // STEP 6: Next player
    this.advanceToNextPlayer();
  }

  return result;
}

// checkRoundEnd() - CRITICAL FUNCTION
checkRoundEnd() {
  // Condition 1: Deck is empty (no more cards to draw)
  if (this.deck.cards.length === 0) return true;

  // Condition 2: Only one player remains (not eliminated)
  const activePlayers = this.players.filter(p => !p.eliminated);
  if (activePlayers.length === 1) return true;

  return false;
}

// determineRoundWinner() - CRITICAL TIEBREAKING
determineRoundWinner() {
  const activePlayers = this.players.filter(p => !p.eliminated);

  // Find highest card value
  const maxCardValue = Math.max(...activePlayers.map(p => p.hand[0]));

  // Get all players with highest card
  const tied = activePlayers.filter(p => p.hand[0] === maxCardValue);

  if (tied.length === 1) {
    return tied[0];
  }

  // CRITICAL: Tiebreaker - highest total discard value
  return tied.reduce((best, player) => {
    const playerDiscardTotal = player.discardPile.reduce((sum, c) => sum + c, 0);
    const bestDiscardTotal = best.discardPile.reduce((sum, c) => sum + c, 0);
    return playerDiscardTotal > bestDiscardTotal ? player : best;
  });
}

// cardEffects.prince() - CRITICAL EDGE CASES
prince(player, target, gameState) {
  // Target must discard their hand and draw
  const discardedCard = target.hand[0];
  target.removeCard(discardedCard);
  target.discard(discardedCard);

  // CRITICAL: If Princess is discarded, target is eliminated
  if (discardedCard === CARD_TYPES.PRINCESS) {
    target.eliminated = true;
    return { eliminated: true, discardedCard };
  }

  // CRITICAL: If deck is empty, draw from removed cards
  let newCard;
  if (gameState.deck.cards.length > 0) {
    newCard = gameState.deck.draw();
  } else {
    // EDGE CASE: Deck empty, use removed card
    newCard = gameState.removedCards.pop();
  }

  target.addCard(newCard);

  return { success: true, discardedCard, drewCard: newCard };
}
```

### Integration Points

```yaml
NONE for Phase 1:
  - This phase is pure game logic
  - No database, no API, no React integration yet
  - Only exports: classes and functions for Phase 2 to import

EXPORTS for Phase 2 (React UI):
  - src/game/GameState.js -> GameState class
  - src/game/constants.js -> CARD_DATA, GAME_RULES, CARD_TYPES
  - src/game/Card.js -> Card class
  - src/game/Player.js -> Player class
  - All will be imported by React Context/hooks in Phase 2
```

## Validation Loop

### Level 0: Project Setup
```bash
# Initialize project
npm create vite@latest . -- --template react
npm install
npm install -D vitest @vitest/ui eslint

# Create directories
mkdir -p src/game src/__tests__

# Expected: Project runs
npm run dev
# Expected: localhost:5173 shows Vite + React starter
```

### Level 1: Syntax & Style
```bash
# Configure ESLint
npm install -D eslint-config-airbnb eslint-plugin-react

# Create .eslintrc.js with Airbnb config

# Run linter (fix what's auto-fixable)
npx eslint src/game --fix

# Expected: No errors (warnings OK for now)
# If errors: READ the error message, understand root cause, fix manually
```

### Level 2: Unit Tests (Per Task)

```bash
# Task 1: Card tests
npm run test -- Card.test.js
# Expected: All tests pass (create card, invalid card throws, immutable)

# Task 2: Deck tests
npm run test -- Deck.test.js
# Expected: 16 cards, shuffle works, draw reduces size, setup removes cards

# Task 3: Player tests
npm run test -- Player.test.js
# Expected: Add/remove cards, discard pile, protection flag

# Task 4: Card Effects tests
npm run test -- cardEffects.test.js
# Expected: ALL 8 card effects work correctly
# CRITICAL: Guard cannot guess 1, Prince handles Princess, Baron handles ties

# Task 5: Rules tests
npm run test -- rules.test.js
# Expected: Countess auto-discard, valid targets, all-protected handling

# Task 6: GameState tests
npm run test -- GameState.test.js
# Expected: Full game flow, round end, winner determination, token awarding
# CRITICAL: Tiebreaking works, turn rotation works, game end detection

# Task 7: Integration test
npm run test -- gameFlow.test.js
# Expected: Complete 2p, 3p, 4p games finish correctly
# CRITICAL: All special rules trigger appropriately
```

### Level 3: Coverage Check
```bash
# Run all tests with coverage
npm run test:coverage

# Expected: >80% coverage overall
# Expected: >90% coverage for critical files (cardEffects, GameState, rules)

# If low coverage:
# 1. Identify untested lines in coverage report
# 2. Add tests for uncovered branches
# 3. Re-run until >80%
```

### Level 4: Manual Smoke Test
```bash
# Create simple CLI test script (optional but recommended)
# src/game/playGame.js - Simple script to play a game programmatically

node src/game/playGame.js

# Expected: Game runs to completion without errors
# Expected: Console shows turn-by-turn actions
# Expected: Winner declared with correct token count
```

## Final Validation Checklist

- [ ] **Tests Pass**: `npm run test` shows all green
- [ ] **Coverage Met**: `npm run test:coverage` shows >80%
- [ ] **No Lint Errors**: `npx eslint src/game` returns 0 errors
- [ ] **All Cards Implemented**: Each of 8 card types has tests and works
- [ ] **Edge Cases Covered**: Countess, Princess, Baron tie, all-protected, deck empty
- [ ] **Documentation Complete**: JSDoc on all public functions
- [ ] **File Sizes OK**: No file >500 lines (per CLAUDE.md)
- [ ] **Phase 1 in TASK.md**: All Phase 1 checkboxes marked complete
- [ ] **Manual Test Works**: Can simulate a game programmatically
- [ ] **Ready for Phase 2**: GameState exports ready for React Context

---

## Anti-Patterns to Avoid

- ❌ **Don't mix UI logic**: Keep this pure game logic, no React/DOM
- ❌ **Don't skip edge case tests**: Countess, Princess, Baron ties are CRITICAL
- ❌ **Don't guess at rules**: Refer to PLANNING.md and official rulebook
- ❌ **Don't hardcode numbers**: Use GAME_RULES constants for player counts, tokens
- ❌ **Don't mutate objects directly**: Create new objects/arrays for state changes
- ❌ **Don't ignore protection status**: Always check player.protected before targeting
- ❌ **Don't forget Handmaid timing**: Protection clears at START of next turn
- ❌ **Don't trust card in hand**: Always validate before playing
- ❌ **Don't skip tiebreaking**: Must sum discard pile for ties
- ❌ **Don't forget deck setup**: Must remove 1 (or 3) cards BEFORE dealing

## Success Metrics

**Code Quality**:
- Test coverage >80%
- ESLint clean
- All functions have JSDoc
- No file >500 lines

**Functionality**:
- All 8 cards implemented
- All special rules working
- Round/game winners correct
- 2-4 players supported

**Readiness**:
- Can export for Phase 2
- Pure functions (no side effects)
- Well-tested edge cases
- Documentation complete

## Confidence Score

**9/10** - High confidence for one-pass implementation success

**Why 9/10**:
- ✅ Clear requirements from PLANNING.md
- ✅ Comprehensive examples and documentation
- ✅ Detailed task breakdown
- ✅ Explicit gotchas listed
- ✅ Validation gates are executable
- ✅ Pure logic (no external dependencies)
- ⚠️ -1 point: Love Letter has subtle rule interactions that may require iteration

**Risk Areas** (where agent should be extra careful):
1. Countess auto-discard timing (before vs after choosing)
2. Handmaid protection duration (until next turn START)
3. Prince + Princess interaction (elimination)
4. Prince + empty deck (use removed card)
5. Baron tie handling
6. Round end with multiple protected players

**Mitigation**: Comprehensive test cases specifically for these scenarios will catch issues early.

---

*Generated: 2025-11-16*
*Phase: 1 of 5*
*Next PRP: Phase 2 - React UI Foundation*
