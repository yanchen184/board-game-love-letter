# room-lifecycle

## Purpose

房間的建立、加入、準備、開始與離開（`GameRoomService`）。程式基準為 `5d81d35`。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

## Requirements

### Requirement: 開始遊戲條件

系統 SHALL 在全員準備後只讓房主開始遊戲，開始後不再接受加入。

#### Scenario: 兩人開始遊戲（ROOM-1）

- **WHEN** 第二位玩家準備後由房主開始
- **THEN** 房間變成遊戲中；準備前開始、非房主開始、開始後加入都被拒絕

### Requirement: 人數下限

系統 SHALL 拒絕少於兩人的開局。

#### Scenario: 一人開始（ROOM-2）

- **WHEN** 房內只有房主時開始遊戲
- **THEN** 操作被拒絕

### Requirement: 加入限制

系統 SHALL 拒絕加入已滿或不存在的房間。

#### Scenario: 加入已滿或不存在的房間（ROOM-3）

- **WHEN** 玩家加入已滿的房間，或不存在的房間
- **THEN** 兩者都被拒絕

### Requirement: 缺口：服務建立的房間被拒絕

`GameRoomService.createRoom` 目前 SHALL 只寫 `hostId`，因缺少資料庫規則要求的 `host` 而失敗。

#### Scenario: 用服務建立房間（ROOM-4）

- **WHEN** 已登入的玩家呼叫 `createRoom`
- **THEN** 資料庫拒絕寫入

### Requirement: 缺口：大廳房間的房主無法開始

系統目前 SHALL 只用 `hostId` 判斷房主，而大廳的建房程式只寫 `host`。

#### Scenario: 只有 host 的房間（ROOM-5）

- **WHEN** 房間只有 `host`，房主開始遊戲
- **THEN** 操作被拒絕，訊息為「只有房主可以開始遊戲」

### Requirement: 缺口：房主離開後沒有新房主

房主離開等待室後，`hostId` 目前 SHALL 仍指向已離開的玩家。

#### Scenario: 房主離開等待室（ROOM-6）

- **WHEN** 房主離開，另一位玩家開始遊戲
- **THEN** 操作被拒絕

### Requirement: 缺口：離開的玩家卡住牌局

輪到的玩家中途離開後，牌局目前 SHALL 仍等待該玩家。

#### Scenario: 輪到時離開（ROOM-7）

- **WHEN** 三人局中輪到的玩家離開，下一位玩家抽牌
- **THEN** 離開者仍算存活，下一位玩家不能抽牌

## Evidence and limits

| 需求 | 條件 | 測試檔 | 測試名稱 | 狀態 |
|---|---|---|---|---|
| 開始遊戲條件 | ROOM-1 | `tests/current-state/rooms.check.js` | 加入、準備後房主可以開始遊戲 | 通過 |
| 人數下限 | ROOM-2 | `tests/current-state/rooms.check.js` | 少於兩人不能開始 | 通過 |
| 加入限制 | ROOM-3 | `tests/current-state/rooms.check.js` | 房間不存在或已滿時不能加入 | 通過 |
| 缺口：服務建立的房間被拒絕 | ROOM-4 | `tests/current-state/rooms.check.js` | 缺口：GameRoomService 建立的房間缺少 host，被資料庫規則拒絕 | 通過 |
| 缺口：大廳房間的房主無法開始 | ROOM-5 | `tests/current-state/rooms.check.js` | 缺口：只寫 host 的大廳房間，房主無法開始遊戲 | 通過 |
| 缺口：房主離開後沒有新房主 | ROOM-6 | `tests/current-state/rooms.check.js` | 缺口：房主離開等待室後沒有人能開始遊戲 | 通過 |
| 缺口：離開的玩家卡住牌局 | ROOM-7 | `tests/current-state/rooms.check.js` | 缺口：輪到的玩家中途離開後，牌局停在該玩家 | 通過 |

- ROOM-4 以外的測試房間同時寫入 `host` 與 `hostId`，ROOM-5 再移除 `hostId`。程式自己的兩條建房路徑都只寫其中一個。
- 同時加入與斷線處理沒有測試。
