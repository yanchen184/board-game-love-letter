# player-interface

## Purpose

大廳、等待室、牌桌與結算畫面（`GameLobbyFirebase`、`GameBoardFirebase` 及其子元件）。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

## Requirements

### Requirement: 訪客登入

訪客登入後，系統 SHALL 顯示大廳。

#### Scenario: 訪客登入（UI-1）

- **WHEN** 使用者點訪客登入
- **THEN** 進入大廳

### Requirement: 創建房間

大廳送出創建房間後，系統 SHALL 建立房間並進入等待室。

#### Scenario: 創建房間（UI-2）

- **WHEN** 玩家填寫房間名稱並送出
- **THEN** 資料庫有 1 個等待中的房間，房主為該玩家，畫面進入等待室

### Requirement: 加入房間

大廳的「加入遊戲」SHALL 把玩家加入房間並進入等待室。

#### Scenario: 加入房間（UI-3）

- **WHEN** 另一位玩家點「加入遊戲」
- **THEN** 房內 2 人，畫面出現「準備」按鈕

### Requirement: 開始遊戲

全員準備後房主開始遊戲，兩位玩家 SHALL 看到牌桌與手牌。

#### Scenario: 開始遊戲（UI-4）

- **WHEN** 第二位玩家準備，房主開始遊戲
- **THEN** 兩人各看到 1 張手牌與公開移除的牌，頁面沒有錯誤

### Requirement: 對手存活狀態

牌桌 SHALL 依 `isAlive` 標示對手。

#### Scenario: 查看對手（UI-5）

- **WHEN** 一位對手存活、一位已淘汰
- **THEN** 只有已淘汰者標為「已淘汰」

### Requirement: 衛兵出牌畫面

打出需要目標的牌時，畫面 SHALL 要求選目標；衛兵另要選 2～8 的猜測。

#### Scenario: 衛兵出牌（UI-6）

- **WHEN** 玩家選對手、猜 3 男爵後打出
- **THEN** 選好前不能打出、沒有衛兵選項；對手被淘汰，房主得 1 分並進入第 2 輪

### Requirement: 完整對局

兩位玩家 SHALL 能從大廳一路打到整場結算並返回大廳。

#### Scenario: 整場遊戲（UI-7）

- **WHEN** 兩位玩家建房、加入、開局並持續出牌
- **THEN** 勝者拿到 7 枚代幣，兩人都看到結算畫面；返回大廳後房間被移除

## Evidence and limits

| 需求 | 條件 | 測試檔 | 測試名稱 | 狀態 |
|---|---|---|---|---|
| 訪客登入 | UI-1 | `tests/current-state/flow.ui.js` | 訪客登入後進入大廳 | 通過 |
| 創建房間 | UI-2 | `tests/current-state/flow.ui.js` | 送出創建房間後建立房間並進入等待室 | 通過 |
| 加入房間 | UI-3 | `tests/current-state/flow.ui.js` | 點「加入遊戲」會加入房間並進入等待室 | 通過 |
| 開始遊戲 | UI-4 | `tests/current-state/flow.ui.js` | 準備後開始遊戲，兩位玩家都看到牌桌與手牌 | 通過 |
| 對手存活狀態 | UI-5 | `tests/current-state/flow.ui.js` | 對手的存活狀態依 isAlive 顯示 | 通過 |
| 衛兵出牌畫面 | UI-6 | `tests/current-state/flow.ui.js` | 衛兵出牌：選目標、猜牌後淘汰對手 | 通過 |
| 完整對局 | UI-7 | `tests/current-state/flow.ui.js` | 兩位玩家從大廳建房、加入、開局，打到整場結算 | 通過 |

- UI-5、UI-6 由測試頁直接寫入指定牌局，再開啟正式的牌桌元件；UI-2、3、4、7 從大廳操作。
- 只測 1440×900 的 Chrome，沒有測手機尺寸。
