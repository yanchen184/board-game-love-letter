# lobby-account

## Purpose

用遊戲王大廳帳號登入情書，這是唯一的登入方式。遊戲向大廳要短效票證，經 WebSocket 送給對局伺服器（Cloudflare Worker 的 Durable Object `LoveHub`），伺服器驗票後把這條連線綁定到大廳帳號。依 `worker/lobbyTicket.js`、`worker/loveServer.js`、`src/services/lobby.js`、`src/services/gameClient.js`、`src/services/AuthService.js`、`src/components/auth/LobbyAccountPanel.jsx`、`src/hooks/useRestoreSession.js`。

流程：

| 步驟 | 誰 | 做什麼 |
|---|---|---|
| 1 | 遊戲頁 | 載入 `<大廳>/sdk/yc-game-auth.js`，`session()` 判斷是否已登入大廳 |
| 2 | 遊戲頁 | 每次建立連線都用 `ticket('love-letter')` 取得新的 ES256 票證，連到同網域的 `/ws`（有設定 `VITE_GAME_SERVER_URL` 時改連該網址），送出 `AUTH` |
| 3 | `LoveHub` | 以 `<大廳>/.well-known/jwks.json` 驗簽與 `alg`、`iss`、`aud`、`exp`、`iat`、`sub`、`jti`；公鑰快取 10 分鐘，找不到 `kid` 時重取，重取至少間隔 1 分鐘 |
| 4 | `LoveHub` | 把 `jti:<jti>` 寫進 DO storage 記為已用，順帶刪除最多 100 筆已過期 30 秒的紀錄 |
| 5 | `LoveHub` | 這條連線的身分設為 uid `lobby-<sub>`、名稱為大廳暱稱（截到 20 字，空白時為「大廳玩家」），回覆 `{ user, roomId }` 並推送大廳列表 |

大廳網址：前端讀 `VITE_LOBBY_ORIGIN`，Worker 讀 `wrangler.toml` 的 `LOBBY_ORIGIN`；都沒設定時是 `https://game.yanchen.app`。票證的 `iss` 必須等於大廳網址（去掉結尾斜線），`aud` 必須是 `love-letter`。

## Requirements

### Requirement: 大廳帳號登入

已登入大廳的玩家 SHALL 自動以大廳帳號進入遊戲，uid 為 `lobby-<大廳帳號 id>`，顯示名稱為大廳暱稱。

#### Scenario: 自動進入（LOBBY-1）

- **WHEN** 玩家在大廳註冊或登入後回到遊戲頁
- **THEN** 直接進入遊戲大廳，頂部顯示大廳暱稱與「大廳帳號」標籤；伺服器登入回覆的 uid 為 `lobby-<大廳 users.id>`

#### Scenario: 未登入大廳（LOBBY-2）

- **WHEN** 玩家沒有登入大廳時開啟遊戲
- **THEN** 登入頁只顯示「登入遊戲王大廳」，沒有訪客登入與帳密表單；按下後轉到大廳登入頁

#### Scenario: 再次登入（LOBBY-3）

- **WHEN** 玩家登出後再從大廳登入
- **THEN** 以同一個大廳暱稱與同一個 uid 進入

#### Scenario: 連不上大廳（LOBBY-11）

- **WHEN** 遊戲頁載入大廳 SDK 失敗
- **THEN** 登入頁提示稍後再試，不提供其他登入方式

### Requirement: 票證驗證

伺服器 SHALL 拒絕簽章、演算法、簽發者、對象、時間、帳號或一次性編號不符的票證，把原因回給畫面並以 4401 關閉連線；客戶端收到 4401 SHALL 不自動重連。

#### Scenario: 錯誤票證（LOBBY-4）

- **WHEN** 遊戲送出給別款遊戲的票證、改過帳號的票證、不是 JWT 的字串、已經用過的票證
- **THEN** 分別回「票證不是給這款遊戲的」「票證簽章無效」「票證格式錯誤」「票證已使用過」，畫面顯示原因並留在登入頁；之後用新票證可以進入

#### Scenario: 其他無效票證（LOBBY-5）

- **WHEN** 票證演算法不是 ES256、簽發者不符、過期超過 30 秒、簽發時間比現在晚 30 秒以上、找不到公鑰、缺帳號、帳號不符 `^[A-Za-z0-9-]{1,64}$`、缺 `jti` 或 `jti` 不符 `^[A-Za-z0-9_-]{1,64}$`、大廳公鑰取不到
- **THEN** 分別回「票證演算法不符」「票證簽發者不符」「票證已過期」「票證時間無效」「找不到對應的大廳公鑰」「票證缺少帳號」「票證帳號格式不符」「票證缺少一次性編號」「無法取得大廳公鑰（…）」

#### Scenario: 一次性（LOBBY-10）

- **WHEN** 同一張票證第二次送到伺服器
- **THEN** 回「票證已使用過」並關閉連線；已過期的 `jti` 紀錄在下次登入時被刪除

### Requirement: 伺服器採用大廳暱稱

建房與加入時，伺服器 SHALL 用票證帶來的大廳暱稱當玩家名稱，忽略客戶端送來的 `playerName`。

#### Scenario: 冒名（LOBBY-7）

- **WHEN** 大廳帳號建房時送 `playerName: '冒名'`
- **THEN** 房間玩家名稱是大廳暱稱

### Requirement: 大廳帳號的權限

伺服器 SHALL 拒絕未登入連線的操作、拒絕非自己回合的抽牌、拒絕已登入連線換帳號，並拒絕坐在未結束房間的玩家另建房間。

#### Scenario: 權限（LOBBY-8）

- **WHEN** 未登入連線送 `DRAW_CARD`；大廳帳號在非自己回合送 `DRAW_CARD`；坐在房內時送 `CREATE_ROOM`；已登入後再送 `AUTH`
- **THEN** 依序回「請先登入」「不是你的回合」「你已在其他房間中，請先離開」「已經登入」，房間不變

### Requirement: 登出

大廳帳號登出遊戲時 SHALL 關閉對局連線並一併登出大廳；大廳登出失敗只記警告，遊戲仍登出。

#### Scenario: 登出（LOBBY-9）

- **WHEN** 大廳帳號按登出
- **THEN** 回到登入頁，大廳 `/api/session` 的 `user` 為 null，重新整理後顯示未登入大廳

## Evidence and limits

| 需求 | 條件 | 測試檔 | 測試名稱 | 狀態 |
|---|---|---|---|---|
| 大廳帳號登入 | LOBBY-1 | `tests/lobby/roundtrip.ui.js` | 大廳帳號登入、兩人整場（桌機 1440＋手機 390）、伺服器權限、錯票與登出 | 通過（測試大廳） |
| 大廳帳號登入 | LOBBY-1 | `worker/test/loveServer.test.js` | 有效票證登入，uid 為 lobby-<大廳帳號>，並收到大廳房間列表 | 通過 |
| 大廳帳號登入 | LOBBY-1 | `src/__tests__/useRestoreSession.test.jsx` | 已登入大廳時還原登入並帶回所在房間 | 通過 |
| 大廳帳號登入 | LOBBY-2 | `src/__tests__/LoginPage.test.jsx` | 沒有訪客登入與帳密表單 | 通過 |
| 大廳帳號登入 | LOBBY-2 | `src/__tests__/LoginPage.test.jsx` | 未登入大廳時轉到大廳登入頁 | 通過 |
| 大廳帳號登入 | LOBBY-2 | `src/__tests__/useRestoreSession.test.jsx` | 沒登入大廳時結束還原且沒有 session | 通過 |
| 大廳帳號登入 | LOBBY-2 | `tests/lobby/roundtrip.ui.js` | 大廳帳號登入、兩人整場（桌機 1440＋手機 390）、伺服器權限、錯票與登出 | 通過（測試大廳） |
| 大廳帳號登入 | LOBBY-3 | `tests/lobby/roundtrip.ui.js` | 大廳帳號登入、兩人整場（桌機 1440＋手機 390）、伺服器權限、錯票與登出 | 通過（測試大廳） |
| 大廳帳號登入 | LOBBY-11 | `src/__tests__/LoginPage.test.jsx` | 連不上大廳時只提示稍後再試，不提供訪客入口 | 通過 |
| 大廳帳號登入 | LOBBY-11 | `src/__tests__/useRestoreSession.test.jsx` | 連不上大廳或伺服器時停在登入頁 | 通過 |
| 票證驗證 | LOBBY-4 | `tests/lobby/roundtrip.ui.js` | 大廳帳號登入、兩人整場（桌機 1440＋手機 390）、伺服器權限、錯票與登出 | 通過（測試大廳） |
| 票證驗證 | LOBBY-4 | `worker/test/loveServer.test.js` | 不是給情書的票證拒絕 | 通過 |
| 票證驗證 | LOBBY-4 | `worker/test/lobbyTicket.test.js` | 竄改內容後簽章無效 | 通過 |
| 票證驗證 | LOBBY-4 | `worker/test/lobbyTicket.test.js` | 格式錯誤、缺票都拒絕 | 通過 |
| 票證驗證 | LOBBY-4 | `src/services/gameClient.test.js` | 伺服器拒絕票證時丟出伺服器原因 | 通過 |
| 票證驗證 | LOBBY-4 | `src/services/gameClient.test.js` | 票證被拒（4401）時不重連 | 通過 |
| 票證驗證 | LOBBY-4 | `src/services/lobby.test.js` | 對局伺服器拒絕時回傳伺服器原因 | 通過 |
| 票證驗證 | LOBBY-5 | `worker/test/lobbyTicket.test.js` | 演算法、簽發者、遊戲、期限、帳號不符都拒絕 | 通過 |
| 票證驗證 | LOBBY-5 | `worker/test/lobbyTicket.test.js` | 缺少或格式不符的 jti 拒絕 | 通過 |
| 票證驗證 | LOBBY-5 | `worker/test/lobbyTicket.test.js` | 別把鑰匙簽的票證：kid 相同但簽章不符 | 通過 |
| 票證驗證 | LOBBY-5 | `worker/test/lobbyTicket.test.js` | 未知 kid 會重取一次公鑰，仍找不到就拒絕 | 通過 |
| 票證驗證 | LOBBY-5 | `worker/test/lobbyTicket.test.js` | 10 分鐘內用快取；refresh 至少間隔 1 分鐘 | 通過 |
| 票證驗證 | LOBBY-5 | `worker/test/lobbyTicket.test.js` | 大廳連不到或回錯誤時丟出 TicketError | 通過 |
| 票證驗證 | LOBBY-5 | `worker/test/lobbyTicket.test.js` | createLobbyVerifier 以大廳網址作為簽發者、love-letter 作為對象 | 通過 |
| 票證驗證 | LOBBY-5 | `worker/test/lobbyTicket.test.js` | 有效票證回傳大廳帳號、暱稱與一次性編號 | 通過 |
| 票證驗證 | LOBBY-5 | `worker/test/lobbyTicket.test.js` | 暱稱依字元截到 20 字，空白暱稱用預設名稱 | 通過 |
| 票證驗證 | LOBBY-10 | `worker/test/loveServer.test.js` | 同一張票證只能用一次，第二次拒絕並關閉連線 | 通過 |
| 票證驗證 | LOBBY-10 | `worker/test/loveServer.test.js` | 過期的 jti 紀錄會被清掉 | 通過 |
| 票證驗證 | LOBBY-10 | `tests/lobby/roundtrip.ui.js` | 大廳帳號登入、兩人整場（桌機 1440＋手機 390）、伺服器權限、錯票與登出 | 通過（測試大廳） |
| 伺服器採用大廳暱稱 | LOBBY-7 | `worker/test/loveServer.test.js` | 建房用大廳暱稱，不採用客戶端送來的名字；大廳列表即時更新 | 通過 |
| 大廳帳號的權限 | LOBBY-8 | `worker/test/loveServer.test.js` | 沒登入不能操作房間 | 通過 |
| 大廳帳號的權限 | LOBBY-8 | `worker/test/loveServer.test.js` | 登入後不能再換帳號 | 通過 |
| 大廳帳號的權限 | LOBBY-8 | `worker/test/loveServer.test.js` | 還坐在未結束的房間時不能建房或加入別間；離開或房間結束後可以 | 通過 |
| 大廳帳號的權限 | LOBBY-8 | `tests/lobby/roundtrip.ui.js` | 大廳帳號登入、兩人整場（桌機 1440＋手機 390）、伺服器權限、錯票與登出 | 通過（測試大廳） |
| 登出 | LOBBY-9 | `tests/lobby/roundtrip.ui.js` | 大廳帳號登入、兩人整場（桌機 1440＋手機 390）、伺服器權限、錯票與登出 | 通過（測試大廳） |
| 登出 | LOBBY-9 | `src/services/gameClient.test.js` | 主動關閉後不重連並清空狀態 | 通過 |

- 「通過」為本次 `npx vitest run` 的結果（31 個測試檔、520 個測試全數通過）；roundtrip 為本機對測試大廳跑的結果（1 passed，1.2 分鐘）。
- LOBBY-6（票證 email 寫入帳號）已撤銷：伺服器不處理票證的 email，玩家只有 uid 與暱稱。
- `tests/lobby/roundtrip.ui.js` 預設用 `tests/lobby/fakeLobby.mjs` 這個測試大廳：照 game-lobby 的 API 合約簽 ES256 票證（含 `jti`），登入頁與 SDK 讀 `LOBBY_PUBLIC`（預設 `C:/Users/user/workspace/game-lobby/public`）。情書 Worker 由 `tests/lobby/gameServer.mjs` 以 `wrangler dev` 起在 localhost:5298。小花用 390×844 手機 context，檢查無水平捲動。
- 執行：`npm run test:lobby`。
- LOBBY-3 的 uid 比對只在阿明是 roundtrip 中送非自己回合 `DRAW_CARD` 的那一方時才執行（`idlePage === a`）；暱稱比對每次都執行。
- `LOBBY_MODE=real` 時同一支測試改連 game-lobby 本身的 Worker（`tests/lobby/realLobby.mjs` 在 `LOBBY_DIR` 執行 `wrangler dev`，資料寫到 `LOBBY_STATE`）。這個模式只在 CI 跑：`.github/workflows/lobby-roundtrip.yml` checkout `yanchen184/game-lobby@ad2d1fa77020b15f1587f02e41aeaa2f62c9e449`，需要 `GAME_LOBBY_DEPLOY_KEY` secret，沒有時整個 job 跳過。本次未在本機跑 real 模式，也沒有對正式 `game.yanchen.app` 跑過。
- 兩種模式都檢查票證 `alg` 為 ES256、`iss` 等於大廳網址、`aud` 為 `love-letter`、帶 `jti`。
- 大廳只對 `src/games.json` 中該遊戲 `origins` 內的來源簽票；正式大廳要登記 `https://love.yanchen.app` 才會對情書簽票，本 repo 無法驗證正式大廳的登記狀態。
- 登入沒有頻率限制。
