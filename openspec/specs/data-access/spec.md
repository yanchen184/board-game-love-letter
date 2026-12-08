# data-access

## Purpose

對局資料的存放位置與客戶端能拿到什麼，依 `worker/index.js`、`worker/loveServer.js`、`worker/rangeResponse.js` 與 `src/services/onlineTable.js`。

所有資料都在 Cloudflare Durable Object `LoveHub` 的 storage，全站共用一個實例（`LOVE_HUB.idFromName('global')`）。客戶端不能直接讀寫 storage，只能經 `wss://<網域>/ws` 送訊息：

| storage key | 內容 | 客戶端怎麼拿到 |
|---|---|---|
| `room:<roomId>` | 完整房間，含所有手牌、牌堆、開局移除的牌、`version` | 只有成員收到 `TABLE`，內容是去掉別人手牌與牌堆的畫面 |
| `user:<uid>` | 玩家所在房間 | 登入回覆的 `roomId` |
| `jti:<jti>` | 已用過的大廳票證編號與到期時間 | 不給客戶端 |

| 訊息 | 方向 | 內容 |
|---|---|---|
| `AUTH` | 客戶端 → 伺服器 | 大廳票證；成功回覆 `{ user: { uid, name }, roomId }` |
| `CREATE_ROOM`、`JOIN_ROOM`、`LEAVE_ROOM`、`TOGGLE_READY`、`START_GAME`、`DRAW_CARD`、`PLAY_CARD`、`WATCH` | 客戶端 → 伺服器 | 附請求編號；伺服器以 `REPLY` 回 `ok` 與資料或 `error` |
| `PING` | 客戶端 → 伺服器 | 伺服器回 `PONG` |
| `LOBBY` | 伺服器 → 客戶端 | 所有房間摘要：名稱、狀態、房主、人數上限、人數、建立時間、`version`，依建立時間新到舊 |
| `TABLE` | 伺服器 → 客戶端 | 觀看中房間的個人畫面；非成員收到 `null` |

`GET /health` 回 `{ status: 'ok', connections }`；`/ws` 沒有 WebSocket upgrade 時回 426。

## Requirements

### Requirement: 需要登入

伺服器 SHALL 拒絕未登入連線的所有房間操作；登入失敗的連線 SHALL 被關閉。

#### Scenario: 未登入操作（SEC-1）

- **WHEN** 連線未送 `AUTH` 就送出 `CREATE_ROOM` 或 `DRAW_CARD`；另一條連線送出已用過的票證
- **THEN** 回傳「請先登入」，storage 不變；登入失敗的連線以 4401 關閉

### Requirement: 手牌保密

伺服器 SHALL 只把房間畫面送給成員；畫面中 SHALL 只有自己的手牌，其他人只有手牌張數，牌堆只有張數，開局移除的牌不外流。

#### Scenario: 非成員與其他成員看到的內容（SEC-2）

- **WHEN** 非成員觀看房間；兩人開局後成員觀看房間
- **THEN** 非成員收到 `null`；成員看到自己的 `hand`、對方的 `handCount`、`deckCount`，沒有對方的 `hand` 與 `deck`

#### Scenario: 牧師看牌（SEC-3）

- **WHEN** 玩家打出牧師指定對手
- **THEN** 看到的牌記在出牌者座位的 `peek`，只出現在出牌者自己的畫面，公開資料沒有

### Requirement: 身分與操作只由伺服器決定

客戶端 SHALL 只能送出上表列出的訊息類型，其他類型回傳「不支援的操作」；玩家身分 SHALL 取自票證，客戶端送來的名字不採用；登入後 SHALL 不能換帳號。

#### Scenario: 冒名與不支援的操作（SEC-4）

- **WHEN** 客戶端建房時附上別的名字、送出未列出的訊息類型、或已登入後再送 `AUTH`
- **THEN** 座位名稱是大廳暱稱；未列出的類型回傳「不支援的操作」；再送 `AUTH` 回傳「已經登入」

### Requirement: 非成員不能操作房間

伺服器 SHALL 拒絕非成員對房間切換準備或出牌，房間不變。

#### Scenario: 非成員操作（SEC-5）

- **WHEN** 非成員對房間切換準備或出牌
- **THEN** 回傳「你不在這個房間」

### Requirement: 在線狀態

伺服器 SHALL 依該玩家是否還有已登入的連線標示在線；最後一條連線關閉時 SHALL 推播畫面讓同房玩家看到離線，重新連線後 SHALL 帶回所在房間。

#### Scenario: 斷線與重連（SEC-6）

- **WHEN** 房內玩家關閉連線，之後用新票證重新登入
- **THEN** 同房玩家先看到他 `isOnline: false`，重連後變回 `true`；登入回覆的 `roomId` 是原房間

### Requirement: 訊息大小與格式

伺服器 SHALL 以 1009 關閉超過 4096 bytes 的訊息的連線，忽略無法解析的 JSON，並對 `PING` 回 `PONG`。

#### Scenario: 過大與壞掉的訊息（SEC-7）

- **WHEN** 客戶端送出超過 4096 bytes 的訊息；另一條連線送出 `PING` 與壞掉的 JSON
- **THEN** 前者連線被關閉；後者只收到一則 `PONG`

### Requirement: 影片分段下載

`/media/*` 的請求 SHALL 先經 Worker（`wrangler.toml` 的 `run_worker_first`），由 `worker/rangeResponse.js` 處理 `Range`：單段範圍回 206 與 `Content-Range`，起點超出檔案回 416，多段或格式不符時忽略並回完整 200；所有 200 回應帶 `Accept-Ranges: bytes`。

#### Scenario: 播放器只要一段（MED-1）

- **WHEN** 瀏覽器對 `/media/promo.mp4` 送 `Range: bytes=10-19`
- **THEN** 回 206、`Content-Range: bytes 10-19/<檔案大小>`，內容只有那 10 個位元組

#### Scenario: 範圍超出檔案（MED-1）

- **WHEN** `Range` 的起點大於等於檔案大小
- **THEN** 回 416、`Content-Range: bytes */<檔案大小>`

## Evidence and limits

| 需求 | 條件 | 測試檔 | 測試名稱 | 狀態 |
|---|---|---|---|---|
| 需要登入 | SEC-1 | `worker/test/loveServer.test.js` | 沒登入不能操作房間 | 通過 |
| 需要登入 | SEC-1 | `worker/test/loveServer.test.js` | 同一張票證只能用一次，第二次拒絕並關閉連線 | 通過 |
| 需要登入 | SEC-1 | `tests/lobby/roundtrip.ui.js` | 大廳帳號登入、兩人整場（桌機 1440＋手機 390）、伺服器權限、錯票與登出 | 通過（測試大廳） |
| 手牌保密 | SEC-2 | `worker/test/loveServer.test.js` | 兩人開局後只看得到自己的手牌，牌堆不外流 | 通過 |
| 手牌保密 | SEC-2 | `worker/test/loveServer.test.js` | 非成員觀看房間收到 null | 通過 |
| 手牌保密 | SEC-2 | `src/__tests__/onlineTable.test.js` | shows a non-player viewer no hand at all | 通過 |
| 手牌保密 | SEC-3 | `src/__tests__/onlineTable.test.js` | moves hands, peek, deck and removed card out of public | 通過 |
| 手牌保密 | SEC-3 | `src/__tests__/onlineTable.test.js` | adds only the viewer hand and marks presence | 通過 |
| 手牌保密 | SEC-3 | `src/__tests__/onlinePlay.test.js` | 牧師記錄看到的牌 | 通過 |
| 身分與操作只由伺服器決定 | SEC-4 | `worker/test/loveServer.test.js` | 建房用大廳暱稱，不採用客戶端送來的名字；大廳列表即時更新 | 通過 |
| 身分與操作只由伺服器決定 | SEC-4 | `worker/test/loveServer.test.js` | 不支援的操作拒絕 | 通過 |
| 身分與操作只由伺服器決定 | SEC-4 | `worker/test/loveServer.test.js` | 登入後不能再換帳號 | 通過 |
| 非成員不能操作房間 | SEC-5 | `src/__tests__/onlineRoom.test.js` | only lets members toggle while waiting | 通過 |
| 非成員不能操作房間 | SEC-5 | `src/__tests__/onlineRoom.test.js` | rejects non-members and games that have not started | 通過 |
| 在線狀態 | SEC-6 | `worker/test/loveServer.test.js` | 重新連線時帶回所在房間；斷線時同房玩家看到離線 | 通過 |
| 訊息大小與格式 | SEC-7 | `worker/test/loveServer.test.js` | 過大的訊息直接關閉連線 | 通過 |
| 訊息大小與格式 | SEC-7 | `worker/test/loveServer.test.js` | PING 回 PONG，壞掉的 JSON 忽略 | 通過 |
| 影片分段下載 | MED-1 | `worker/test/rangeResponse.test.js` | bytes=a-b 回 206 與對應片段 | 通過 |
| 影片分段下載 | MED-1 | `worker/test/rangeResponse.test.js` | 起點超出檔案回 416 | 通過 |
| 影片分段下載 | MED-1 | `worker/test/rangeResponse.test.js` | 看不懂的 Range（多段）忽略，回完整 200 | 通過 |

- 「通過」為本次 `npx vitest run` 的結果（28 個測試檔、495 個測試全數通過）；roundtrip 為本機對測試大廳跑的結果（1 passed，1.2 分鐘），並截圖 DO storage（`room:<id>` 狀態 `finished`、`jti:` 至少 6 筆、玩家 ID 為 `lobby-<大廳帳號>`）。
- MED-1 另在正式環境以 curl 驗證：`love.yanchen.app/media/promo.mp4` 帶 `Range: bytes=0-1023` 回 206、`Content-Range: bytes 0-1023/12734829`。
- `worker/test/loveServer.test.js` 以記憶體假 storage 與假 WebSocket 測 `LoveServer`，不經過 Cloudflare runtime；經過 `wrangler dev` 的只有 roundtrip 與 MED-1 的 Range 實測（206）。
- 沒有頻率限制：同一連線送出的請求數量不受限。
- 全站只有一個 Durable Object 實例，所有房間與連線都在同一個實例內處理。
- `room:<roomId>` 存完整牌局（含所有手牌），應用層沒有另外加密；手牌保密只靠伺服器端的畫面裁切。
