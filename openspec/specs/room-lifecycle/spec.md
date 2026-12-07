# room-lifecycle

## Purpose

房間的建立、加入、準備、開始與離開（`GameRoomService`）。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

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

### Requirement: 服務建立的房間

`GameRoomService.createRoom` SHALL 同時寫入 `host` 與 `hostId`，房間通過資料庫規則並可被加入。

#### Scenario: 用服務建立房間（ROOM-4）

- **WHEN** 已登入的玩家呼叫 `createRoom`，另一位玩家加入
- **THEN** 房間為等待中，`host`、`hostId` 皆為建立者，房內兩人

### Requirement: 只有 host 的房間

系統 SHALL 以 `hostId` 或 `host` 任一判斷房主。

#### Scenario: 只有 host 的房間（ROOM-5）

- **WHEN** 房間只有 `host`，房主開始遊戲
- **THEN** 開始成功

### Requirement: 房主交接

房主離開等待室後，系統 SHALL 把房主交給最早加入的玩家。

#### Scenario: 房主離開等待室（ROOM-6）

- **WHEN** 房主離開
- **THEN** `host` 與 `hostId` 都變成最早加入的玩家，新房主可以開始

### Requirement: 中途離開

輪到的玩家中途離開後，系統 SHALL 把該玩家移出牌局並輪到下一位；只剩一人時該玩家贏得整場。

#### Scenario: 輪到時離開（ROOM-7）

- **WHEN** 三人局中輪到的玩家離開，下一位玩家抽牌
- **THEN** 抽牌成功

## Evidence and limits

| 需求 | 條件 | 測試檔 | 測試名稱 | 狀態 |
|---|---|---|---|---|
| 開始遊戲條件 | ROOM-1 | `tests/current-state/rooms.check.js` | 加入、準備後房主可以開始遊戲 | 通過 |
| 人數下限 | ROOM-2 | `tests/current-state/rooms.check.js` | 少於兩人不能開始 | 通過 |
| 加入限制 | ROOM-3 | `tests/current-state/rooms.check.js` | 房間不存在或已滿時不能加入 | 通過 |
| 服務建立的房間 | ROOM-4 | `tests/current-state/rooms.check.js` | GameRoomService 建立的房間通過資料庫規則，其他人可以加入 | 通過 |
| 只有 host 的房間 | ROOM-5 | `tests/current-state/rooms.check.js` | 只寫 host 的大廳房間，房主仍可以開始遊戲 | 通過 |
| 房主交接 | ROOM-6 | `tests/current-state/rooms.check.js` | 房主離開等待室後由最早加入的玩家接任 | 通過 |
| 中途離開 | ROOM-7 | `tests/current-state/rooms.check.js` | 輪到的玩家中途離開後，輪到下一位 | 通過 |

- ROOM-5 由測試移除 `hostId`，模擬只寫 `host` 的房間。
- 同時加入與斷線處理沒有測試。
