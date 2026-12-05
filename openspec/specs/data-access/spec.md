# data-access

## Purpose

Realtime Database 的讀寫權限與 Cloud Functions 寫入入口，依 repo 的 `database.rules.json` 與 `functions/src/index.js`。

資料配置（`src/services/onlineTable.js`）：

| 路徑 | 內容 | 誰能讀 | 誰能寫 |
|---|---|---|---|
| `lobby/{roomId}` | 大廳摘要 | 登入者 | Cloud Functions |
| `games/{roomId}/public` | 房間與牌局公開資料（手牌只給張數、牌堆只給張數） | 房間成員 | Cloud Functions |
| `games/{roomId}/hands/{uid}` | 該玩家手牌與牧師看到的牌 | 本人 | Cloud Functions |
| `games/{roomId}/secret` | 牌堆與移除的牌 | 無 | Cloud Functions |
| `users/{uid}/room` | 玩家所在房間 | 本人 | Cloud Functions |
| `presence/{roomId}/{uid}` | 在線狀態 | 房間成員 | 本人（且是成員時才能寫入） |

## Requirements

### Requirement: 需要登入

資料庫 SHALL 拒絕未登入者讀取牌桌、大廳與玩家資料。

#### Scenario: 未登入讀取（SEC-1）

- **WHEN** 未帶登入憑證讀取 `games/{id}`、`games/{id}/public`、`lobby`、`users/{uid}`
- **THEN** 都回應 401

### Requirement: 手牌保密

資料庫 SHALL 只讓房間成員讀公開資料，只讓本人讀自己的手牌，牌堆與移除的牌不給任何客戶端。

#### Scenario: 非成員與其他成員的讀取（SEC-2）

- **WHEN** 非成員讀公開資料、任何人的手牌或 secret，或成員讀別人的手牌、secret、整個 `games/{id}`
- **THEN** 都被拒絕；成員讀到的公開資料只有手牌張數與牌堆張數，不含 `hand`、`deck`、`removedCard`、`peek`

#### Scenario: 牧師看牌（SEC-3）

- **WHEN** 玩家打出牧師指定對手
- **THEN** 看到的牌寫在出牌者的 `hands/{uid}/peek`，其他玩家讀不到，公開資料也沒有

### Requirement: 寫入只走 Cloud Functions

客戶端 SHALL 不能直接寫牌桌、大廳與所在房間；Cloud Functions SHALL 拒絕非成員的房間操作。

#### Scenario: 直接寫入（SEC-4）

- **WHEN** 成員改自己的分數、非成員改房名或刪房、改大廳摘要、改 `users/{uid}/room`
- **THEN** 都被拒絕，分數不變

#### Scenario: 非成員呼叫函式與寫在線狀態（SEC-5）

- **WHEN** 非成員對房間準備、開始、抽牌、離開，或寫自己或別人的在線狀態、讀在線狀態
- **THEN** 操作被拒絕或無作用，玩家名單不變

#### Scenario: 成員的在線狀態（SEC-6）

- **WHEN** 成員寫自己的在線狀態
- **THEN** 其他成員讀得到

## Evidence and limits

| 需求 | 條件 | 測試檔 | 測試名稱 | 狀態 |
|---|---|---|---|---|
| 需要登入 | SEC-1 | `tests/current-state/rooms.check.js` | 未登入不能讀取牌桌、大廳或玩家資料 | 通過 |
| 手牌保密 | SEC-2 | `tests/current-state/rooms.check.js` | 非成員讀不到牌桌；成員只讀得到公開資料與自己的手牌 | 通過 |
| 手牌保密 | SEC-3 | `tests/current-state/rooms.check.js` | 牧師看到的牌只有出牌者讀得到 | 通過 |
| 寫入只走 Cloud Functions | SEC-4 | `tests/current-state/rooms.check.js` | 客戶端不能直接寫牌桌、大廳或玩家所在房間 | 通過 |
| 寫入只走 Cloud Functions | SEC-5 | `tests/current-state/rooms.check.js` | 非成員不能用 Cloud Functions 改房，也不能寫在線狀態 | 通過 |
| 寫入只走 Cloud Functions | SEC-6 | `tests/current-state/rooms.check.js` | 成員可以寫自己的在線狀態並讀到其他人的 | 通過 |

- 測試對象是 repo 內的規則檔與 functions emulator。正式專案沒有部署這套規則與函式；Cloud Functions 需要 Blaze 方案。
- 函式沒有 App Check 與頻率限制。
