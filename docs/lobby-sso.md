# 情書：大廳帳號登入與 Worker 對局伺服器

情書只用遊戲王大廳帳號登入。對局伺服器是 Cloudflare Worker 上的 Durable Object，不使用 Firebase。規格見 `openspec/specs/lobby-account/spec.md`。

```
遊戲頁 ─SDK session()/ticket('love-letter')→ 大廳 ─ES256 票證→ 遊戲頁 ─WS /ws {type:AUTH,ticket}→ LoveHub ─JWKS 驗票、jti 寫入 storage→ uid lobby-<sub>
```

## 驗票

| 檢查 | 失敗時畫面顯示 |
|---|---|
| JWT 三段、header `alg` ES256 | 票證格式錯誤 |
| `kid` 對到 `<大廳>/.well-known/jwks.json`，簽章正確 | 票證簽章無效 |
| `iss` 等於 `LOBBY_ORIGIN` | 票證簽發者不符 |
| `aud` 為 `love-letter` | 票證不是給這款遊戲的 |
| `exp`／`iat` | 票證已過期／票證時間無效 |
| `sub` 存在且只含英數與 `-`；`jti` 存在 | 票證缺少帳號／票證帳號格式不符／票證缺少一次性編號 |
| `jti` 沒用過（`jti:<jti>` 存到過期為止） | 票證已使用過 |

驗票失敗時伺服器以 close code 4401 關閉連線。暱稱一律取自票證，客戶端送的 `playerName` 不採用。

## 伺服器裁決

| 操作 | 拒絕條件與回覆 |
|---|---|
| 任何房間操作 | 未 AUTH：「請先登入」 |
| `DRAW_CARD`／`PLAY_CARD` | 不是自己回合：「不是你的回合」 |
| `CREATE_ROOM`／`JOIN_ROOM` | 還坐在未結束的房間：「你已在其他房間中，請先離開」 |
| `WATCH` | 非成員收到 `null`；成員只收到自己的手牌，牌堆與移除的牌不外送 |

## 執行

```powershell
npx vitest run
$env:LOBBY_PUBLIC = 'C:/Users/user/workspace/game-lobby/public'
npm run test:lobby
```

`npm run test:lobby` 啟動兩個 web server：`tests/lobby/fakeLobby.mjs`（測試大廳，port 8797）與 `tests/lobby/gameServer.mjs`（build `.site/` 後 `wrangler dev --local --port 5298 --var LOBBY_ORIGIN:http://localhost:8797`，DO 資料在 `node_modules/.cache/lobby-ui/game-state`，每次清空）。

真實大廳模式：`LOBBY_MODE=real LOBBY_DIR=<game-lobby checkout> npm run test:lobby`。CI 在 `.github/workflows/lobby-roundtrip.yml`，需要 `GAME_LOBBY_DEPLOY_KEY`。

## 截圖

位置：`docs/screenshots/lobby-sso/`，數據在 `roundtrip.json`。

| 檔名 | 內容 |
|---|---|
| 01-login-signed-out | 未登入大廳，登入頁只有「登入遊戲王大廳」 |
| 02-lobby-register／m02 | 桌機阿明、手機小花在大廳註冊 |
| 04-lobby-signed-in／m04 | 自動進入遊戲大廳，頂部顯示大廳暱稱與「大廳帳號」 |
| 05-waiting-room／m05 | 兩人等待室 |
| 06-table-ming／m07-table-hua-mobile | 牌桌（桌機 1440、手機 390） |
| 08-finished-ming／m08-finished-hua-mobile | 整場結算 |
| 09–11a | 錯票：給別款遊戲、改過內容、非 JWT、重複使用 |
| 12-real-ticket-after-wrong | 錯票之後用新票證進入 |
| 13a-back-to-lobby | 結算後返回大廳 |
| 13-logout-lobby-account | 登出，大廳 session 一併登出 |
| 15-relogin | 再次登入，uid 不變 |
| d01-db-lobby-users | 測試大廳 SQLite 的 users 與 sessions（不列密碼雜湊） |
| d02-db-lovehub-storage | LoveHub DO storage：`jti:*`、`room:*`（finished）、`user:*` |
