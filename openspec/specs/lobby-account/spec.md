# lobby-account

## Purpose

用遊戲王大廳帳號登入情書：遊戲向大廳要短效票證，Cloud Function `lobbyLogin` 驗票後換成 Firebase 自訂 token。依 `functions/src/lobbyAuth.js`、`functions/src/lobbyLogin.js`、`functions/src/index.js`、`src/services/lobby.js`、`src/services/AuthService.js`、`src/components/auth/LobbyAccountPanel.jsx`。

流程：

| 步驟 | 誰 | 做什麼 |
|---|---|---|
| 1 | 遊戲頁 | 載入 `<大廳>/sdk/yc-game-auth.js`，`session()` 判斷是否已登入大廳 |
| 2 | 遊戲頁 | `ticket('love-letter')` 取得 ES256 票證 |
| 3 | `lobbyLogin` | 以 `<大廳>/.well-known/jwks.json` 驗簽與 `iss`、`aud`、`exp`、`iat`、`sub`、`jti`；`jti` 以 RTDB `lobbyTickets/{sha256("jti:"+jti)}` 交易記為已用 |
| 4 | `lobbyLogin` | 建立或更新 uid `lobby-<sub>`，回傳帶 `{ lobby: true, lobbyName }` 的自訂 token |
| 5 | 遊戲頁 | `signInWithCustomToken`，之後的房間操作都用這個 uid |

大廳網址：前端讀 `VITE_LOBBY_ORIGIN`，函式讀 `LOBBY_ORIGIN`；都沒設定時是 `https://game.yanchen.app`。

## Requirements

### Requirement: 大廳帳號登入

已登入大廳的玩家 SHALL 能一鍵以大廳帳號進入遊戲，Firebase uid 為 `lobby-<大廳帳號 id>`，顯示名稱為大廳暱稱。

#### Scenario: 一鍵進入（LOBBY-1）

- **WHEN** 玩家在大廳註冊或登入後回到遊戲，按「以大廳帳號「<暱稱>」進入」
- **THEN** 進入遊戲大廳，頂部顯示大廳暱稱與「大廳帳號」標籤；Auth 帳號 uid 為 `lobby-<大廳 users.id>`，顯示名稱等於大廳暱稱

#### Scenario: 未登入大廳（LOBBY-2）

- **WHEN** 玩家沒有登入大廳時開啟遊戲
- **THEN** 登入頁顯示「登入遊戲王大廳」，訪客登入仍可使用

#### Scenario: 再次登入（LOBBY-3）

- **WHEN** 玩家登出後再從大廳登入
- **THEN** 回到同一個 uid

### Requirement: 票證驗證

`lobbyLogin` SHALL 拒絕簽章、簽發者、對象、時間、帳號或一次性編號不符的票證，並把原因回給畫面。每張票證只能換一次 Firebase token。

#### Scenario: 錯誤票證（LOBBY-4）

- **WHEN** 遊戲送出給別款遊戲的票證、改過帳號的票證、不是 JWT 的字串、已經換過 token 的票證
- **THEN** 分別回「票證不是給這款遊戲的」「票證簽章無效」「票證格式錯誤」「票證已使用過」，畫面顯示原因並留在登入頁；之後用新票證可以進入

#### Scenario: 其他無效票證（LOBBY-5）

- **WHEN** 票證過期、簽發時間在未來、簽發者不符、演算法不是 ES256、找不到公鑰、缺帳號、帳號含 `[A-Za-z0-9-]` 以外的字元、缺 `jti` 或 `jti` 超過 128 字
- **THEN** 拒絕，回應 `unauthenticated`

#### Scenario: 一次性（LOBBY-10）

- **WHEN** 同一張票證第二次送到 `lobbyLogin`
- **THEN** 回「票證已使用過」，不建立或更新帳號；驗證失敗的票證不記為已用。`lobbyTickets` 客戶端讀寫都回 401

#### Scenario: email（LOBBY-6）

- **WHEN** 票證帶 email
- **THEN** 只有 `email_verified` 為 `true` 時寫入 Auth 帳號；該 email 已被其他帳號使用時改建無 email 的帳號

### Requirement: 伺服器採用大廳暱稱

大廳帳號呼叫 `createRoom`、`joinRoom` 時，伺服器 SHALL 用 token 的 `lobbyName` 當玩家名稱，忽略客戶端送來的 `playerName`；其他登入方式沿用客戶端名稱。

#### Scenario: 冒名（LOBBY-7）

- **WHEN** 大廳帳號建房送 `playerName: '冒名者'`，另一個大廳帳號加入送 `'冒名者二號'`
- **THEN** 房間玩家名稱是兩人的大廳暱稱

### Requirement: 大廳帳號的權限

大廳帳號 SHALL 與其他登入者受相同的資料庫規則與函式檢查。

#### Scenario: 權限（LOBBY-8）

- **WHEN** 大廳帳號讀自己的手牌與所在房間公開資料、讀別人的手牌與 secret、寫房間狀態、寫自己的名字、寫大廳摘要、讀寫 `lobbyTickets`；未登入呼叫 `drawCard`；非自己回合呼叫 `drawCard`
- **THEN** 只有前兩項讀取成功；寫入與其他讀取回 401；未登入回 `UNAUTHENTICATED`；非自己回合回 `FAILED_PRECONDITION` 且房間不變

### Requirement: 登出

大廳帳號登出遊戲時 SHALL 一併登出大廳；大廳登出失敗只記警告，遊戲仍登出。

#### Scenario: 登出（LOBBY-9）

- **WHEN** 大廳帳號按登出
- **THEN** 回到登入頁，大廳 `/api/session` 的 `user` 為 null，重新整理後顯示未登入大廳

## Evidence and limits

| 需求 | 條件 | 測試檔 | 測試名稱 | 狀態 |
|---|---|---|---|---|
| 大廳帳號登入 | LOBBY-1、2、3 | `tests/lobby/roundtrip.ui.js` | 大廳帳號登入、三人整場、伺服器權限、錯票與登出 | 通過（測試大廳） |
| 票證驗證 | LOBBY-4 | `tests/lobby/roundtrip.ui.js` | 同上 | 通過（測試大廳） |
| 票證驗證 | LOBBY-10 | `functions/test/lobbyLogin.test.js`、`tests/lobby/roundtrip.ui.js` | 同一張票證第二次使用：拒絕且不再建帳號；新票證可再登入；票證驗證失敗時不消耗 jti；大廳帳號登入、三人整場、伺服器權限、錯票與登出 | 通過 |
| 票證驗證 | LOBBY-5、6 | `functions/test/lobbyLogin.test.js` | 過期票證：拒絕；簽發時間在未來：拒絕；票證 email_verified 為 true：寫入 email 並標記已驗證 等 | 通過 |
| 伺服器採用大廳暱稱 | LOBBY-7 | `tests/lobby/roundtrip.ui.js`、`functions/test/lobbyLogin.test.js` | 同上；playerNameFor：大廳 token 用伺服器記下的暱稱，其他登入用客戶端名字 | 通過 |
| 大廳帳號的權限 | LOBBY-8 | `tests/lobby/roundtrip.ui.js` | 同上 | 通過（測試大廳） |
| 登出 | LOBBY-9 | `tests/lobby/roundtrip.ui.js` | 同上 | 通過（測試大廳） |

- `tests/lobby/roundtrip.ui.js` 預設用 `tests/lobby/fakeLobby.mjs` 這個測試大廳：照 game-lobby 的 API 合約簽 ES256 票證（含 `jti`），登入頁與 SDK 讀 game-lobby 的 `public/`。小花用 390×844 手機 context，檢查無水平捲動。
- 執行：`npm run test:lobby`（需本機有 game-lobby 的 `public/`，路徑由 `LOBBY_PUBLIC` 指定）。
- `LOBBY_MODE=real` 時同一支測試改連 game-lobby 本身的 Worker（`tests/lobby/realLobby.mjs` 在 `LOBBY_DIR` 執行 `wrangler dev --local`，資料寫到 `LOBBY_STATE`），並檢查票證 `iss` 等於大廳網址、`aud` 為 `love-letter`。CI 在 `.github/workflows/lobby-roundtrip.yml`，checkout `yanchen184/game-lobby@ad2d1fa77020b15f1587f02e41aeaa2f62c9e449`；需要 `GAME_LOBBY_DEPLOY_KEY` secret，沒有時整個 job 跳過。沒有對正式 `game.yanchen.app` 跑過。
- `lobby` 與 `lobbyName` 只在 ID token 內，不存進 Auth 使用者記錄。
- 正式專案沒有部署 `lobbyLogin`。大廳 ad2d1fa 只對 `src/games.json` 該遊戲 `origins` 內的來源簽票（大廳本身在 localhost 時另放行 http://localhost、127.0.0.1）；`love-letter` 沒有登記 `origins`，正式大廳不會對情書網域簽票，上線前要在大廳登記情書的網域並重新部署大廳。
- `lobbyTickets` 每次 `lobbyLogin` 順帶刪除最多 50 筆 `exp` 已過 60 秒的紀錄，需要 `database.rules.json` 的 `.indexOn: .value`。
- 正式大廳簽的票證不帶 `email_verified`，所以大廳帳號在 Auth 不會有 email。
