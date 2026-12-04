# rules-engine

## Purpose

`src/game/` 的規則模組。線上遊戲不使用它，實際對戰行為見 `online-play`。程式基準為 `5d81d35`。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

## Requirements

### Requirement: 開局發牌

引擎 SHALL 在三人局移除 1 張牌，並發給每人 1 張。

#### Scenario: 三人開局（ENG-1）

- **WHEN** 三人開始新一輪
- **THEN** 移除 1 張、每人 1 張手牌、牌堆剩 12 張

### Requirement: 伯爵夫人強制打出

玩家同時持有伯爵夫人與國王或王子時，引擎 SHALL 只接受打出伯爵夫人。

#### Scenario: 改打國王或王子（ENG-2）

- **WHEN** 玩家持有伯爵夫人，卻打出國王（或王子）
- **THEN** 操作被拒絕

### Requirement: 衛兵猜測限制

引擎 SHALL 拒絕用衛兵猜衛兵。

#### Scenario: 猜衛兵（ENG-3）

- **WHEN** 玩家打出衛兵並猜 1
- **THEN** 操作被拒絕

### Requirement: 完全同分

手牌與棄牌總和都相同時，引擎 SHALL 只讓座位較前的玩家得勝。2012 版規則沒有規定這種情況。

#### Scenario: 完全同分（ENG-8）

- **WHEN** 兩位玩家手牌相同、棄牌總和相同
- **THEN** 座位較前的玩家得勝

### Requirement: 缺口：侍女保護太早消失

侍女保護目前 SHALL 在下一位玩家的回合開始時清除；原版持續到自己的下一回合開始。

#### Scenario: 換下一位玩家（ENG-4）

- **WHEN** 玩家打出侍女後換下一位玩家
- **THEN** 保護已消失

### Requirement: 缺口：不合法出牌會改變手牌

引擎目前 SHALL 先抽牌再檢查，被拒絕的出牌仍留下抽到的牌。

#### Scenario: 出牌被拒絕後重試（ENG-5）

- **WHEN** 玩家打出手上沒有的牌，再改打合法的牌
- **THEN** 第一次被拒絕但手牌變成 2 張，第二次因手牌已滿失敗

### Requirement: 缺口：對手全受保護時無法正常出牌

引擎目前 SHALL 在棄牌後因缺少目標而拋錯；原版是照常棄牌、沒有效果。

#### Scenario: 沒有可指定的目標（ENG-6）

- **WHEN** 對手全受保護，玩家打出衛兵、牧師、男爵或國王
- **THEN** 牌已進棄牌堆，操作拋出錯誤

### Requirement: 缺口：先手不是上一輪勝者

新一輪目前 SHALL 固定由第一位玩家開始；原版由上一輪勝者開始。

#### Scenario: 第二位玩家贏得上一輪（ENG-7）

- **WHEN** 第二位玩家獲勝後開始新一輪
- **THEN** 仍由第一位玩家開始

### Requirement: 缺口：兩人局少移除一張

兩人局目前 SHALL 移除 3 張牌；原版移除 1 張蓋牌加 3 張明牌，共 4 張。

#### Scenario: 兩人開局（ENG-9）

- **WHEN** 兩人開始新一輪
- **THEN** 移除 3 張，牌堆剩 11 張

### Requirement: 缺口：還原存檔改變牌堆

還原存檔目前 SHALL 只保留牌堆張數，不保留內容。

#### Scenario: 還原存檔（ENG-10）

- **WHEN** 牌堆為公主、伯爵夫人、國王時存檔再還原
- **THEN** 牌堆變成三張衛兵

## Evidence and limits

| 需求 | 條件 | 測試檔 | 測試名稱 | 狀態 |
|---|---|---|---|---|
| 開局發牌 | ENG-1 | `tests/current-state/engine.check.js` | 三人開局移除 1 張並各發 1 張，共 16 張 | 通過 |
| 伯爵夫人強制打出 | ENG-2 | `tests/current-state/engine.check.js` | 伯爵夫人與 %i 同時在手時只能打伯爵夫人 | 通過 |
| 衛兵猜測限制 | ENG-3 | `tests/current-state/engine.check.js` | 衛兵不能猜衛兵 | 通過 |
| 完全同分 | ENG-8 | `tests/current-state/engine.check.js` | 手牌與棄牌總和都相同時，只有座位較前的玩家得勝 | 通過 |
| 缺口：侍女保護太早消失 | ENG-4 | `tests/current-state/engine.check.js` | 缺口：侍女保護在下一位玩家回合開始時就消失 | 通過 |
| 缺口：不合法出牌會改變手牌 | ENG-5 | `tests/current-state/engine.check.js` | 缺口：不合法出牌後手牌多一張，重試會失敗 | 通過 |
| 缺口：對手全受保護時無法正常出牌 | ENG-6 | `tests/current-state/engine.check.js` | 缺口：對手全受保護時打出 %i 會在棄牌後拋錯 | 通過 |
| 缺口：先手不是上一輪勝者 | ENG-7 | `tests/current-state/engine.check.js` | 缺口：新一輪固定由第一位玩家開始 | 通過 |
| 缺口：兩人局少移除一張 | ENG-9 | `tests/current-state/engine.check.js` | 缺口：兩人局只移除 3 張 | 通過 |
| 缺口：還原存檔改變牌堆 | ENG-10 | `tests/current-state/engine.check.js` | 缺口：還原存檔後牌堆內容與存檔時不同 | 通過 |

- 引擎另有既有單元測試 281 個，全部通過，`src/game` 敘述覆蓋率 98.3%。
