# 情書接入遊戲王大廳帳號

情書可以用遊戲王大廳帳號一鍵登入。規格見 `openspec/specs/lobby-account/spec.md`。

```
遊戲頁 ─session()/ticket('love-letter')→ 大廳 ─ES256 票證→ 遊戲頁 ─callable lobbyLogin→ Cloud Function ─JWKS 驗票→ 自訂 token(uid lobby-<sub>) → signInWithCustomToken
```

## 驗證範圍

- 只在**隔離的測試大廳**驗過：`tests/lobby/fakeLobby.mjs` 照 game-lobby 的 API 合約簽 ES256 票證，登入頁與 SDK 讀 game-lobby 的 `public/`。
- **還沒有對真實大廳跑通。** 原因：本機 game-lobby 工作區的 `src/crypto.js` 被 Microsoft Defender 偵測並刪除，game-lobby 的 Worker 無法在本機啟動（見下節）。
- 沒有連過正式大廳 game.yanchen.app，也沒有改任何正式資料。

## 本機 game-lobby 的 Defender 偵測

| 項目 | 內容 |
|---|---|
| 偵測名稱 | `Trojan:Script/ObfusScript.A!ml`（ID 2147842389） |
| 檔案 | `C:/Users/user/workspace/game-lobby/src/crypto.js` |
| 工作區狀態 | `git status` 顯示 ` D src/crypto.js`，整檔刪除，其他檔案沒有未提交變更 |
| HEAD | `5d959d6` |
| 該檔最後一次提交 | `45fa847` |
| 處理 | 沒有還原、沒有改 Defender 設定、沒有加排除；原工作區保持原狀 |

是否需要還原或送審，由尊上決定。

## 不改防毒設定、驗證真實大廳的做法

| 做法 | 需要 | 說明 |
|---|---|---|
| GitHub Actions（ubuntu） | 對 game-lobby 的讀取權限（deploy key） | 已實作：`.github/workflows/lobby-roundtrip.yml`。卡在 secret，見下節 |
| Mac | 尊上的 Mac | 同一套指令在 Mac 上跑（見「執行」） |
| 本機 WSL／Docker | Windows HCS 正常 | 目前本機 HCS 無法使用 |

## CI 真實大廳 round-trip

```
runner ─checkout→ love-letter + game-lobby@<SHA>(.lobby) ─wrangler dev --local→ localhost:8797
       ─Firebase 模擬器(demo-love-letter) + Vite 5298 + Playwright Chromium→ roundtrip.ui.js
```

| 項目 | 內容 |
|---|---|
| 大廳來源 | `yanchen184/game-lobby@5d959d6822ca8355b05088b3e98921592ccdd600`（`feat/lobby`），`workflow_dispatch` 可用 `lobby_ref` 換 SHA；checkout 後比對 `git rev-parse HEAD`，不符就失敗，來源寫進 step summary 與 `roundtrip.json` 的 `lobby.source` |
| 啟動 | `tests/lobby/realLobby.mjs`：`wrangler dev --local --ip localhost --port 8797 --infer-origin-from-routes=false --upstream-protocol http --persist-to $LOBBY_STATE`。`--local` 不用 Cloudflare 帳號；關掉 route 推導，Worker 才以 `http://localhost:8797` 當票證 `iss` |
| 隔離資料 | Durable Object 資料在 `RUNNER_TEMP/lobby-state`，啟動前清空；Firebase 全在模擬器；帳號是每次新註冊的 `*@example.test` |
| 憑證 | game-lobby checkout 用 `persist-credentials: false`；workflow `permissions: contents: read` |
| 額外檢查 | 票證 header `alg` 為 ES256、`iss` 等於大廳網址、`aud` 為 `love-letter`；d01 截圖改查 wrangler 的 AccountStore SQLite |
| 依賴 | Node 22（wrangler 4.171.0 要求 ≥22.12）、Java 21（Firebase 模擬器）、`npm ci` 三份 lockfile（含 workerd）、Playwright Chromium |
| 資源 | ubuntu-latest，timeout 30 分；本機測試大廳模式約 2.1 分 |
| 產出 | artifact `lobby-roundtrip-real`（`docs/screenshots/lobby-sso-real/` 與 Playwright results，保留 14 天） |

**阻礙：** game-lobby 與 board-game-love-letter 都是 private repo，runner 讀 game-lobby 需要唯讀 deploy key。目前 love-letter 沒有 `GAME_LOBBY_DEPLOY_KEY` secret，job 會輸出 notice 並跳過，**真實大廳模式尚未跑過**。建立 deploy key 與 secret 需尊上同意。

## 正式部署缺口

依建議順序：

1. **Firebase 方案**：`love-letter-84713` 需 Blaze 才能部署 Cloud Functions。
2. **IAM**：Functions 的服務帳戶要有 `Service Account Token Creator`，`createCustomToken` 才能簽 token。
3. **部署 Functions**：`lobbyLogin` 與改過的 `createRoom`、`joinRoom`。`LOBBY_ORIGIN` 不設時是 `https://game.yanchen.app`。
4. **網域**：遊戲放在 `*.yanchen.app` 子網域。大廳 `validate.js` 的 `isAllowedOrigin` 與 `safeReturnUrl` 已信任 `https://*.yanchen.app`，不用改白名單。
5. **前端**：`VITE_LOBBY_ORIGIN` 不設時是 `https://game.yanchen.app`；部署 Hosting。
6. **大廳 `src/games.json`**：`love-letter` 已存在，`/api/ticket?aud=love-letter` 會簽票；仍是 `status: preparing`、沒有 `url`，要改成上線狀態並填網址（這是大廳 repo 的改動，本次沒動）。
7. **其他**
   - 過期、未來時間等票證只有單元測試（`functions/test/lobbyLogin.test.js`）。
   - 測試大廳模式需要 game-lobby 的 `public/`，不在 CI；真實大廳模式在 CI，但缺 secret 會跳過。
   - 正式大廳的票證不帶 `email_verified`，大廳帳號在 Auth 不會有 email。

## 順手修掉的問題

大廳進場動畫（`GameLobbyFirebase.jsx`）用全域選擇器、卸載不還原。結算後按「返回大廳」，頂部導航會卡在 `translateY(-96px)`，登出鈕在畫面外點不到。改成 `gsap.context(fn, rootRef)`，卸載時 `revert()`。測試 `waitLobbySettled` 檢查頂部導航完整在畫面內、側欄不透明度為 1（spec UI-13）。

## 執行

```powershell
# 單元與函式測試
npm test
npm --prefix functions test

# 大廳整合（Firebase 模擬器 + 測試大廳 + Playwright）
$env:LOBBY_PUBLIC = 'C:/Users/user/workspace/game-lobby/public'
npm run test:lobby
```

真實大廳模式（需 game-lobby checkout 且已 `npm ci`，`functions/.env.local` 為 `LOBBY_ORIGIN=http://localhost:8797`）：

```bash
LOBBY_MODE=real LOBBY_DIR=/path/to/game-lobby npm run test:lobby
```

本次結果：測試大廳模式 `npm run test:lobby` 1 passed（2.1m）；vitest 370 passed；functions 26 passed；lint 通過；真實大廳模式未跑。

## 截圖

位置：`docs/screenshots/lobby-sso/`，數據在 `roundtrip.json`（run `mxc88ooa`）。真實大廳模式的截圖寫到 `docs/screenshots/lobby-sso-real/`（CI artifact），尚無。

| 檔名 | 內容 |
|---|---|
| 01-login-signed-out | 未登入大廳，登入頁顯示「登入遊戲王大廳」 |
| 02-lobby-register | 在測試大廳註冊 |
| 03-lobby-enter-button | 回到遊戲，出現「以大廳帳號進入」 |
| 04-lobby-signed-in | 進入遊戲大廳，頂部顯示大廳暱稱與標籤 |
| 05-waiting-room | 兩個大廳帳號與一位訪客的等待室 |
| 06-table-ming / 07-table-hua | 三人牌桌 |
| 08-finished-ming | 整場結算（訪客 5 枚獲勝） |
| 09–11 | 錯票：給別款遊戲、改過帳號、非 JWT，各顯示原因 |
| 12-real-ticket-after-wrong | 錯票之後用正確票證進入 |
| 13a-back-to-lobby-header-visible | 結算返回大廳，頂部導航完整 |
| 13-logout-lobby-account | 大廳帳號登出，大廳 session 一併登出 |
| 14-logout-guest | 訪客登出 |
| 15-relogin-same-uid | 再次登入，uid 不變 |
| d01-db-lobby-users | 測試大廳 SQLite 的 users 與 sessions（不列密碼雜湊） |
| d02-db-auth-accounts | Auth 模擬器帳號：uid `lobby-<users.id>`、顯示名稱、ID token 的 `lobby`／`lobbyName`；訪客沒有 |
| d03-db-rtdb-rooms | RTDB 房間在越權讀寫後未變、權限檢查結果、冒名測試房的暱稱是大廳暱稱 |
