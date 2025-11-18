## FEATURE:

Love Letter Board Game - Web-based multiplayer card game implementation using React and Firebase.

### Core Features:
- **Full game implementation** of the classic Love Letter card game with all 8 card types and complete rule set
- **Multiplayer support** for 2-4 players with real-time synchronization via Firebase Realtime Database
- **Authentication system** with email/password, Google OAuth, and anonymous guest play
- **Game lobby** with room creation, joining, and matchmaking features
- **Interactive UI** with card animations, drag-and-drop gameplay, and responsive mobile design
- **Secure gameplay** with client-side encryption for hidden cards and server-side validation
- **Statistics tracking** including wins, losses, achievements, and player profiles
- **Deployment-ready** configuration for Firebase Hosting with CI/CD pipeline

### Technical Stack:
- **Frontend**: React 18.2 + Vite + Tailwind CSS + GSAP animations
- **Backend**: Firebase (Authentication, Realtime Database, Cloud Functions, Hosting)
- **State Management**: Context API + useReducer
- **Testing**: Vitest + React Testing Library
- **Deployment**: Firebase Hosting with GitHub Actions CI/CD

## EXAMPLES:

In the `src/` folder, there are example components created by the frontend-ui-designer agent:

- `src/components/auth/LoginPage.jsx` - Authentication UI with elegant design
- `src/components/game/GameBoard.jsx` - Main game interface layout
- `src/components/game/CardComponent.jsx` - Individual card display with animations
- `src/components/lobby/GameLobby.jsx` - Room creation and joining interface
- `src/utils/animations.js` - GSAP animation library for card effects
- `src/components/COMPONENT_ARCHITECTURE.md` - Component hierarchy and architecture
- `src/styles/theme.css` - Custom theme with Japanese court aesthetic

Also reference:
- `PLANNING.md` - Complete technical architecture and development phases
- `TASK.md` - Detailed task breakdown for all 5 development phases
- `docs/UX_FLOW.md` - User experience journey and interaction flows

Don't copy these examples directly without understanding them. They serve as templates following best practices for React component design, Firebase integration patterns, and game state management.

## DOCUMENTATION:

### Firebase Documentation:
- Firebase Authentication: https://firebase.google.com/docs/auth
- Firebase Realtime Database: https://firebase.google.com/docs/database
- Firebase Security Rules: https://firebase.google.com/docs/database/security
- Firebase Hosting: https://firebase.google.com/docs/hosting
- Firebase Cloud Functions: https://firebase.google.com/docs/functions

### React & Tooling:
- React 18 Documentation: https://react.dev/
- Vite Documentation: https://vitejs.dev/
- Tailwind CSS: https://tailwindcss.com/docs
- GSAP Animation: https://greensock.com/docs/

### Game Rules Reference:
- Love Letter Rules: https://www.orderofgamers.com/downloads/LoveLetter_v3.pdf
- Game design considerations in `PLANNING.md` sections "Game Mechanics Analysis"

### Deployment Guide:
- Reference: D:\claude mode\CLAUDE.md section "CI/CD 部署指南"
- GitHub Pages alternative deployment instructions
- Manual gh-pages branch setup before CI/CD automation

## OTHER CONSIDERATIONS:

### Security & Privacy:
- **Never expose private card data** in Firebase - use client-side encryption before storing
- **Validate all moves server-side** using Cloud Functions to prevent cheating
- Implement **rate limiting** on game actions to prevent abuse
- Use **Firebase Security Rules** to ensure only the current player can modify their turn

### Performance Requirements:
- Page load time: < 3 seconds
- Real-time sync latency: < 100ms
- Support 50+ concurrent games
- Bundle size: < 500KB gzipped
- Mobile-responsive (320px+ width)

### Testing Strategy:
- **Unit tests required** for all card effects and game logic (>80% coverage)
- Test edge cases: Countess auto-discard, Princess elimination, all-protected scenarios
- Integration tests for Firebase sync and multiplayer flow
- E2E tests for complete game sessions

### Common AI Coding Assistant Gotchas:
- **Don't forget the Countess rule**: Must auto-discard if holding King or Prince
- **Princess elimination**: Player loses immediately if Princess is discarded (not just played on them)
- **Guard cannot guess Guard**: When playing Guard card, cannot name Guard (value 1)
- **Handmaid protection**: Lasts only until the player's next turn, not the entire round
- **Round end conditions**: Either deck empty OR only one player remains (not eliminated/protected)
- **Firebase transactions**: Always use transactions for concurrent game state updates to avoid race conditions
- **Component file size limit**: Keep components under 200 lines, split into smaller modules if needed
- **Mobile-first design**: Start with mobile layout, then enhance for desktop

### Development Environment:
- Use **Node.js v18+** and **npm** for package management
- Create `.env.local` file for Firebase configuration (never commit to git)
- Enable **ESLint + Prettier** for code quality
- Use **Husky** for pre-commit hooks (linting, testing)
- Recommended IDE: VS Code with ESLint, Prettier, Tailwind CSS IntelliSense extensions

### Firebase Project Setup:
1. Create new Firebase project at https://console.firebase.google.com
2. Enable Authentication providers (Email/Password, Google)
3. Create Realtime Database with security rules from `PLANNING.md`
4. Enable Hosting and link to GitHub repository
5. Generate web app config and add to `.env.local`
6. Install Firebase CLI: `npm install -g firebase-tools`

### Art Assets Needed:
- Card illustrations for all 8 character types
- Card back design
- Game board background (court/castle theme)
- Player avatar placeholders
- Sound effects (optional but recommended)

### Deployment Checklist:
- [ ] Environment variables configured in Firebase Hosting
- [ ] Security rules reviewed and tested
- [ ] Performance budget met (Lighthouse > 90)
- [ ] All critical bugs resolved
- [ ] README updated with deployment URL
- [ ] Analytics configured (optional)
- [ ] Custom domain setup (optional)

---

**Start with Phase 1** from `TASK.md` - implement core game logic before touching Firebase or UI.
**Always read `PLANNING.md`** before making architectural decisions.
**Update `TASK.md`** as you complete tasks and discover new requirements.
