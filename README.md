# 情書 (Love Letter) - Web Board Game

A multiplayer web-based implementation of the classic card game "Love Letter" built with React and Firebase.

## 🎮 About the Game

Love Letter is a game of risk, deduction, and luck for 2-4 players. Players attempt to deliver their love letter to the Princess while preventing other players from doing the same. The game features 8 unique character cards, each with special abilities that can help you eliminate opponents or protect yourself from their actions.

## 🚀 Tech Stack

- **Frontend**: React 18.2 + Vite
- **Styling**: Tailwind CSS + GSAP Animations
- **Backend**: Firebase
  - Authentication (Email/Password, Google OAuth, Anonymous)
  - Realtime Database (Game state synchronization)
  - Cloud Functions (Server-side validation)
  - Hosting (Deployment)
- **State Management**: Context API + useReducer
- **Testing**: Vitest + React Testing Library
- **CI/CD**: GitHub Actions

## 📁 Project Structure

```
board-game-love-letter/
├── src/
│   ├── components/
│   │   ├── auth/              # Authentication components
│   │   ├── game/              # Game board and card components
│   │   ├── lobby/             # Lobby and matchmaking
│   │   └── shared/            # Reusable UI components
│   ├── hooks/                 # Custom React hooks
│   ├── services/
│   │   ├── firebase.js        # Firebase configuration
│   │   ├── gameEngine.js      # Core game logic
│   │   └── cardActions.js     # Card effect implementations
│   ├── utils/                 # Utility functions
│   └── styles/               # Global styles and theme
├── docs/                      # Documentation
├── PLANNING.md               # Technical architecture
├── TASK.md                   # Task tracking
├── INITIAL.md                # Feature requirements
└── CLAUDE.md                 # AI development guidelines
```

## 🎯 Features

### Current Status: Planning Phase

- [x] Project architecture design
- [x] UI/UX design system
- [ ] Core game logic implementation
- [ ] React component development
- [ ] Firebase integration
- [ ] Multiplayer synchronization
- [ ] Deployment

See `TASK.md` for detailed progress tracking.

## 🛠️ Setup Instructions

### Prerequisites

- Node.js v18 or higher
- npm or yarn
- Firebase account (free tier is sufficient)
- Git

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/board-game-love-letter.git
cd board-game-love-letter

# Install dependencies
npm install

# Copy environment template
cp .env.example .env.local

# Add your Firebase configuration to .env.local
# (See Firebase Setup section below)

# Start development server
npm run dev
```

### Firebase Setup

1. Create a new Firebase project at [Firebase Console](https://console.firebase.google.com)
2. Enable the following services:
   - Authentication (Email/Password and Google providers)
   - Realtime Database
   - Hosting
   - Cloud Functions (optional, for advanced features)
3. Get your web app configuration:
   - Go to Project Settings > General
   - Scroll to "Your apps" > Web apps
   - Copy the config object
4. Add to `.env.local`:

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

### Available Scripts

```bash
# Development
npm run dev              # Start dev server
npm run build           # Build for production
npm run preview         # Preview production build

# Testing
npm run test            # Run unit and component tests (src/**/*.test.{js,jsx})
npm run test:ui         # Run tests with UI
npm run test:coverage   # Coverage for src/game and src/services/online*.js

# Multiplayer tests against local Firebase emulators (requires firebase-tools)
npm --prefix functions install && npm --prefix functions run build
firebase emulators:exec --config tests/current-state/firebase.json --only auth,database,functions --project demo-love-letter "npx vitest run --silent --config tests/current-state/vitest.config.js"
firebase emulators:exec --config tests/current-state/firebase.json --only auth,database,functions --project demo-love-letter "npx playwright test --config tests/current-state/playwright.config.js"

# Linting
npm run lint            # Check code quality
npm run lint:fix        # Fix auto-fixable issues

# Deployment（見下方「正式環境」）
npm run deploy:site              # 前端：build 到 .site/ 並部署 Cloudflare Worker love.yanchen.app
npm run firebase:deploy:backend  # 後端：Cloud Functions + Realtime Database 規則
```

### 正式環境

`https://love.yanchen.app`（Cloudflare Worker 靜態站）→ Firebase `love-letter-84713`（Cloud Functions + Realtime Database）→ 大廳 `https://game.yanchen.app` 驗票。

| 部分 | 位置 | 部署 |
|------|------|------|
| 前端 | Cloudflare Worker `love-letter`，`wrangler.toml` | `npm run deploy:site`（需 `wrangler login`） |
| 後端 | Firebase `love-letter-84713`，`firebase.json` | `npm --prefix functions ci && npm run firebase:deploy:backend`（需 Blaze 方案） |
| 大廳登記 | `yanchen184/game-lobby` `src/games.json` 的 `love-letter` | `origins: ["https://love.yanchen.app"]` |

大廳 session cookie 是 `SameSite=Lax; Domain=.yanchen.app`，前端必須在 `*.yanchen.app` 底下才能用大廳帳號登入；GitHub Pages（`deploy.yml`）那份只能訪客登入。

Current behaviour, known gaps and how to run the emulator tests: [`openspec/baseline-report.md`](openspec/baseline-report.md).

## 🎲 Game Rules

### Card Types (16 cards total)

1. **Guard** (5 cards) - Value 1: Guess another player's hand
2. **Priest** (2 cards) - Value 2: Look at another player's hand
3. **Baron** (2 cards) - Value 3: Compare hands, lower value eliminated
4. **Handmaid** (2 cards) - Value 4: Protection until next turn
5. **Prince** (2 cards) - Value 5: Force a player to discard and draw
6. **King** (1 card) - Value 6: Trade hands with another player
7. **Countess** (1 card) - Value 7: Must discard if with King/Prince
8. **Princess** (1 card) - Value 8: Eliminated if discarded

### How to Win

- **Round Win**: Be the last player remaining OR have the highest card when deck runs out
- **Game Win**: First to collect target tokens:
  - 2 players: 7 tokens
  - 3 players: 5 tokens
  - 4 players: 4 tokens

## 📚 Documentation

- **[PLANNING.md](./PLANNING.md)**: Complete technical architecture and development phases
- **[TASK.md](./TASK.md)**: Detailed task breakdown and progress tracking
- **[INITIAL.md](./INITIAL.md)**: Feature requirements and important considerations
- **[CLAUDE.md](./CLAUDE.md)**: Development guidelines for AI assistants
- **[docs/UX_FLOW.md](./docs/UX_FLOW.md)**: User experience and interaction flows

## 🤝 Contributing

This is currently a personal project, but contributions are welcome! Please:

1. Read `CLAUDE.md` for coding conventions
2. Check `TASK.md` for available tasks
3. Follow the established patterns in `src/components/`
4. Write tests for new features
5. Ensure all tests pass before submitting PR

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🎨 Design Credits

- UI/UX Design: Custom design with Japanese court aesthetic
- Card Artwork: [To be added]
- Font: Cinzel (Google Fonts)
- Color Palette: Custom cherry blossom theme

## 🔗 Links

- **Live**: https://love.yanchen.app
- **Documentation**: See `docs/` folder
- **Issue Tracker**: GitHub Issues
- **Firebase Console**: [Your Firebase Project]

## 📊 Development Status

| Phase | Status | Progress |
|-------|--------|----------|
| Phase 1: Core Game Logic | 🔴 Not Started | 0% |
| Phase 2: React UI | 🔴 Not Started | 0% |
| Phase 3: Firebase Integration | 🔴 Not Started | 0% |
| Phase 4: Multiplayer Features | 🔴 Not Started | 0% |
| Phase 5: Polish & Deployment | 🔴 Not Started | 0% |

**Estimated Timeline**: 8-10 weeks
**Current Sprint**: Project Setup

See `TASK.md` for detailed progress and next steps.

---

**Note**: This project uses Context Engineering principles to guide AI-assisted development. See `INITIAL.md` and `CLAUDE.md` for the comprehensive context that enables effective AI collaboration.

---

Made with ❤️ and Claude Code
