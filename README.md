# 情書 (Love Letter)

2–4 人線上情書，用遊戲王大廳帳號登入，對局在 Cloudflare Worker 上由伺服器裁決。

```
瀏覽器 ─大廳 SDK ticket('love-letter')→ game.yanchen.app ─ES256 票證→ 瀏覽器 ─WebSocket /ws AUTH→ Worker(LoveHub Durable Object) ─JWKS 驗票、jti 一次性→ 對局
```

## 架構

| 部分 | 位置 | 說明 |
|------|------|------|
| 前端 | `src/` | React 18 + Vite + Tailwind + GSAP；連線在 `src/services/gameClient.js` |
| 對局伺服器 | `worker/loveServer.js` | 房間、發牌、出牌全在伺服器；客戶端只收自己的手牌 |
| 驗票 | `worker/lobbyTicket.js` | 驗 `alg` ES256、JWKS 簽章、`iss`、`aud=love-letter`、`exp`/`iat`；`jti` 用過即拒 |
| Worker 入口 | `worker/index.js` | `/ws` 轉給 Durable Object `LoveHub`（`idFromName('global')`），`/health`，其餘走靜態資產 |
| 規則引擎 | `src/game/`、`src/services/online*.js` | 純函式，前後端共用 |
| 儲存 | Durable Object storage（SQLite） | `room:<id>`、`user:<uid>`、`jti:<jti>` |

玩家 uid 是 `lobby-<大廳使用者 id>`，暱稱一律取自票證。沒有訪客登入。

## 本機開發

1. `npm ci`
2. `npm run dev:server`（build 到 `.site/`，`wrangler dev --local` 在 http://localhost:8787）
3. 大廳預設 `https://game.yanchen.app`；本機大廳用 `VITE_LOBBY_ORIGIN`（前端）與 `--var LOBBY_ORIGIN:<網址>`（Worker）指定

| 指令 | 用途 |
|------|------|
| `npx vitest run` | 單元測試（前端、規則引擎、Worker） |
| `npm run lint` | ESLint |
| `npm run sim` | 自我對戰平衡指標，輸出 `docs/balance.json` |
| `npm run test:lobby` | 大廳整合 e2e：測試大廳 + `wrangler dev` + Playwright，兩個帳號打完整場（含輪結算與再來一局），截圖到 `docs/screenshots/lobby-sso/`，版面與尺寸量測寫進 `roundtrip.json` |
| `npm run deploy:site` | build 並部署 Worker `love-letter` 到 `love.yanchen.app`（需 `wrangler login`） |

`npm run test:lobby` 的測試大廳讀 game-lobby 的 `public/`，路徑用 `LOBBY_PUBLIC` 指定（預設 `C:/Users/user/workspace/game-lobby/public`）。真實大廳模式：`LOBBY_MODE=real LOBBY_DIR=<game-lobby checkout> npm run test:lobby`，CI 在 `.github/workflows/lobby-roundtrip.yml`。

## 正式環境

| 項目 | 值 |
|------|----|
| 網址 | https://love.yanchen.app |
| Worker | `love-letter`（`wrangler.toml`），Durable Object `LoveHub` |
| 大廳 | https://game.yanchen.app，`games.json` 的 `love-letter` |
| 費用 | Workers Free 方案；不使用 Firebase |

大廳 session cookie 是 `SameSite=Lax; Domain=.yanchen.app`，前端必須在 `*.yanchen.app` 底下。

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

## 文件

- `docs/lobby-sso.md`：大廳登入與對局伺服器的驗證紀錄
- `docs/ACCEPTANCE.md`：驗收清單（邏輯、遊戲性、UI／UX 像素對齊差異表）
- 影片：https://html.yanchen.app/love-letter-videos/ （宣傳片＋驗收片，製作工具在 `tools/vdd/`）
- `openspec/specs/`：現況規格
- `PLANNING.md`、`TASK.md`、`INITIAL.md`

## License

MIT
