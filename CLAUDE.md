### 🔄 Project Awareness & Context
- **Always read `PLANNING.md`** at the start of a new conversation to understand the project's architecture, goals, style, and constraints.
- **Always read `INITIAL.md`** to understand the feature requirements, tech stack, and important gotchas specific to this Love Letter game project.
- **Check `TASK.md`** before starting a new task. If the task isn't listed, add it with a brief description and today's date.
- **Use consistent naming conventions, file structure, and architecture patterns** as described in `PLANNING.md`.

### 🧱 Code Structure & Modularity
- **Never create a file longer than 200 lines of code for components.** React components should be focused and single-responsibility. If a component approaches this limit, refactor by splitting it into smaller components or custom hooks.
- **Organize code into clearly separated modules**, grouped by feature or responsibility.
  For React components this looks like:
    - `ComponentName.jsx` - Main component definition
    - `useComponentName.js` - Custom hooks for component logic
    - `ComponentName.test.jsx` - Component tests
    - `ComponentName.module.css` - Component-specific styles (if not using Tailwind)
- **Use clear, consistent imports** (prefer named imports, organize by external -> internal -> relative).
- **Use environment variables** for Firebase config and sensitive data - store in `.env.local` (never commit to git).

### 🧪 Testing & Reliability
- **Always create Vitest + React Testing Library tests for new features** (components, hooks, utilities, etc).
- **After updating any logic**, check whether existing tests need to be updated. If so, do it.
- **Tests should live in `__tests__` folders** or co-located with the component as `ComponentName.test.jsx`.
  - Include at least:
    - 1 test for expected render/behavior
    - 1 edge case (empty state, error state, etc.)
    - 1 user interaction test (click, input, etc.)
- **Test coverage should be > 80%** especially for game logic in `services/` folder.

### ✅ Task Completion
- **Mark completed tasks in `TASK.md`** immediately after finishing them.
- Add new sub-tasks or TODOs discovered during development to `TASK.md` under a "Discovered During Work" section.
- Update the progress metrics at the bottom of `TASK.md` regularly.

### 📎 Style & Conventions
- **Use JavaScript ES6+** with modern React patterns (hooks, functional components).
- **Follow Airbnb JavaScript Style Guide** and configure ESLint accordingly.
- **Use React best practices**:
  - Functional components with hooks (no class components)
  - PropTypes or TypeScript for type checking
  - Context API for global state (as per PLANNING.md decision)
  - Custom hooks for reusable logic
  - Memo/useMemo/useCallback for performance optimization
- **Component naming**: PascalCase for components, camelCase for functions/variables
- **File naming**:
  - Components: `ComponentName.jsx`
  - Hooks: `useHookName.js`
  - Utils: `utilityName.js`
  - Tests: `*.test.jsx` or `*.test.js`
- **Write JSDoc comments for complex functions**:
  ```javascript
  /**
   * Validates if a card play is legal according to game rules
   * @param {Object} gameState - Current game state
   * @param {string} cardId - ID of card being played
   * @param {string} playerId - ID of player making the move
   * @returns {boolean} True if move is valid
   */
  function isValidMove(gameState, cardId, playerId) {
    // implementation
  }
  ```

### 🎨 Styling Conventions
- **Use Tailwind CSS** as the primary styling method (as specified in tech stack)
- **Follow mobile-first approach**: Start with mobile styles, add breakpoints for larger screens
- **Use GSAP for animations** (not CSS animations for complex sequences)
- **Custom theme**: Refer to `src/styles/theme.css` for color palette and design tokens
- **Responsive breakpoints**:
  - Mobile: 320px - 640px (sm)
  - Tablet: 641px - 1024px (md)
  - Desktop: 1025px+ (lg, xl)

### 🔥 Firebase Conventions
- **Never expose sensitive data** in client-side code or Firebase Realtime Database
- **Always use Firebase Security Rules** to validate data access
- **Use Firebase Transactions** for concurrent updates to prevent race conditions
- **Encrypt private game data** (player hands) before storing in database
- **Handle offline state**: Implement proper connection state handling and offline queues
- **Use Cloud Functions** for server-side game validation and anti-cheat measures

### 🎮 Game Logic Conventions
- **Game rules are sacred**: Always implement exact Love Letter rules from PLANNING.md
- **Test edge cases thoroughly**: Countess auto-discard, Princess elimination, Guard restrictions
- **Validate moves**: Both client-side (for UX) and server-side (for security)
- **Maintain state consistency**: Use transactions and optimistic updates correctly
- **Round vs Game**: Remember round = single deal of cards, game = multiple rounds to target tokens

### 📚 Documentation & Explainability
- **Update `README.md`** when new features are added, dependencies change, or setup steps are modified.
- **Update `TASK.md`** when completing tasks or discovering new ones.
- **Comment non-obvious code** and ensure everything is understandable to a mid-level React developer.
- **For complex game logic**, add inline `// Reason:` comments explaining the "why", not just the "what".
- **Document component props** using PropTypes or JSDoc.

### 🧠 AI Behavior Rules
- **Never assume missing context. Ask questions if uncertain.**
- **Never hallucinate libraries or packages** – only use known, verified npm packages.
- **Always confirm file paths exist** before referencing them in imports or tests.
- **Never delete or overwrite existing code** unless explicitly instructed to or if part of a task from `TASK.md`.
- **Follow the phase order**: Don't jump ahead to Phase 3 (Firebase) if Phase 1 (Game Logic) isn't complete.
- **Security first**: Always consider security implications, especially for multiplayer game state.
- **Performance matters**: Keep bundle size small, use code splitting, lazy load routes.

### 🚨 Critical Gotchas for Love Letter Implementation
- **Countess Rule**: Must be automatically discarded if player holds King OR Prince (not AND)
- **Princess Rule**: Player is eliminated immediately when Princess is discarded (even if forced by Prince)
- **Guard Restriction**: Cannot guess "Guard" (value 1) when playing a Guard card
- **Handmaid Duration**: Protection lasts only until player's next turn starts (not entire round)
- **Deck Setup**: Remove 1 card face-down at start; in 2-player also remove 3 cards face-up (4 removed in total, AEG 2012 rulebook)
- **Baron Tie**: If both players have same value card, neither is eliminated
- **Protected Targeting**: If all other players are protected, current player can skip their turn or must target themselves if card requires target

### 📦 Project-Specific Requirements
- **Component file size limit**: 200 lines maximum
- **Test coverage minimum**: 80% for game logic, 60% for UI components
- **Performance budget**:
  - Bundle size < 500KB gzipped
  - Lighthouse score > 90
  - Page load < 3 seconds
- **Browser support**: Modern browsers (Chrome, Firefox, Safari, Edge) - last 2 versions
- **Mobile-first**: Always design and test mobile experience first

### 🛠️ Development Workflow
1. **Before coding**: Read PLANNING.md, check TASK.md
2. **During coding**:
   - Keep files modular and under line limits
   - Write tests alongside features
   - Update TASK.md as you discover new requirements
3. **After coding**:
   - Run linter and tests
   - Update documentation
   - Mark tasks complete in TASK.md
   - Check performance impact

---

**Remember**: This is a multiplayer real-time game. Every decision should consider:
- ✅ Network latency and synchronization
- ✅ Security and anti-cheat measures
- ✅ User experience during connection issues
- ✅ Performance under concurrent load
- ✅ Mobile usability and touch interactions
