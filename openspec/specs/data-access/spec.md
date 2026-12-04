# data-access

## Purpose

Realtime Database 的讀寫權限，依 repo 的 `database.rules.json`。程式基準為 `5d81d35`。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

## Requirements

### Requirement: 需要登入

資料庫 SHALL 拒絕未登入者讀取房間。

#### Scenario: 未登入讀取（SEC-1）

- **WHEN** 未帶登入憑證讀取 `rooms`
- **THEN** 回應 401

### Requirement: 缺口：手牌沒有保密

資料庫目前 SHALL 讓任何登入者讀到所有手牌、牌堆與移除的牌。

#### Scenario: 非成員讀取牌局（SEC-2）

- **WHEN** 不在房內的玩家讀取牌局
- **THEN** 看得到手牌、牌堆與移除的牌

### Requirement: 缺口：非成員可以改寫房間

資料庫目前 SHALL 讓任何登入者修改分數與刪除房間。

#### Scenario: 非成員改分與刪房（SEC-3）

- **WHEN** 不在房內的玩家把別人的分數改成 99，再刪除房間
- **THEN** 兩個操作都成功

## Evidence and limits

| 需求 | 條件 | 測試檔 | 測試名稱 | 狀態 |
|---|---|---|---|---|
| 需要登入 | SEC-1 | `tests/current-state/rooms.check.js` | 未登入不能讀取房間 | 通過 |
| 缺口：手牌沒有保密 | SEC-2 | `tests/current-state/rooms.check.js` | 缺口：非房間成員可以讀到所有手牌、牌堆與移除的牌 | 通過 |
| 缺口：非成員可以改寫房間 | SEC-3 | `tests/current-state/rooms.check.js` | 缺口：非房間成員可以改分數並刪除房間 | 通過 |

- 測試對象是 repo 內的規則檔。正式資料庫目前部署的規則未確認。
