# player-interface

## Purpose

大廳與牌桌畫面。程式基準為 `5d81d35`。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

## Requirements

### Requirement: 訪客登入

訪客登入後，系統 SHALL 顯示大廳。

#### Scenario: 訪客登入（UI-1）

- **WHEN** 使用者點訪客登入
- **THEN** 進入大廳

### Requirement: 缺口：無法建立房間

大廳送出創建房間後，目前 SHALL 不建立房間。

#### Scenario: 創建房間（UI-2）

- **WHEN** 玩家填寫房間名稱並送出
- **THEN** 視窗關閉，資料庫沒有房間，玩家留在大廳

### Requirement: 缺口：無法加入房間

大廳的「加入遊戲」按鈕，目前 SHALL 沒有作用。

#### Scenario: 加入房間（UI-3）

- **WHEN** 玩家點「加入遊戲」
- **THEN** 房間成員沒有增加

### Requirement: 缺口：開始遊戲後畫面空白

遊戲開始後，牌桌目前 SHALL 因手牌顯示錯誤而變成空白。

#### Scenario: 開始遊戲（UI-4）

- **WHEN** 第二位玩家準備，房主開始遊戲
- **THEN** 兩位玩家的畫面都空白

### Requirement: 缺口：存活的對手顯示為已淘汰

牌桌目前 SHALL 把存活的對手標為「已淘汰」。

#### Scenario: 查看對手（UI-5）

- **WHEN** 玩家在牌桌上查看存活的對手
- **THEN** 對手標為「已淘汰」

## Evidence and limits

| 需求 | 條件 | 測試檔 | 測試名稱 | 狀態 |
|---|---|---|---|---|
| 訪客登入 | UI-1 | `tests/current-state/flow.ui.js` | 訪客登入後進入大廳 | 通過 |
| 缺口：無法建立房間 | UI-2 | `tests/current-state/flow.ui.js` | 缺口：送出創建房間後沒有建立房間 | 通過 |
| 缺口：無法加入房間 | UI-3 | `tests/current-state/flow.ui.js` | 缺口：點「加入遊戲」沒有加入房間 | 通過 |
| 缺口：開始遊戲後畫面空白 | UI-4 | `tests/current-state/flow.ui.js` | 缺口：準備後開始遊戲，兩位玩家的畫面都變空白 | 通過 |
| 缺口：存活的對手顯示為已淘汰 | UI-5 | `tests/current-state/flow.ui.js` | 缺口：存活的對手顯示為已淘汰 | 通過 |

- UI-4、UI-5 由測試頁直接開啟真正的牌桌元件，因為大廳進不去牌桌。
- 只測 1440×900 的 Chrome，沒有測手機尺寸。
