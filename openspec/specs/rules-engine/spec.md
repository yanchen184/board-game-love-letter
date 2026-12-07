# rules-engine

## Purpose

`src/game/` 的規則模組。線上遊戲不使用它，實際對戰行為見 `online-play`。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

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

### Requirement: 侍女保護期間

侍女保護 SHALL 持續到打出者自己的下一回合開始。

#### Scenario: 其他玩家的回合（ENG-4）

- **WHEN** 玩家打出侍女後換下一位玩家
- **THEN** 保護仍在；輪回打出者時保護才消失

### Requirement: 不合法出牌不改變狀態

被拒絕的出牌 SHALL 讓手牌與牌堆維持出牌前的內容與順序。

#### Scenario: 出牌被拒絕後重試（ENG-5）

- **WHEN** 玩家打出手上沒有的牌，再改打合法的牌
- **THEN** 第一次被拒絕、手牌與牌堆不變，第二次成功

### Requirement: 沒有可指定的目標

對手全受保護時，打出需要指定他人的牌 SHALL 照常棄牌、沒有效果，不需要目標或猜測。

#### Scenario: 對手全受保護（ENG-6）

- **WHEN** 對手全受保護，玩家打出衛兵、牧師、男爵或國王
- **THEN** 牌進棄牌堆，結果標示沒有目標，對手手牌不變

### Requirement: 上一輪勝者先手

新一輪 SHALL 由上一輪勝者開始；第一輪由第一位玩家開始。

#### Scenario: 第二位玩家贏得上一輪（ENG-7）

- **WHEN** 第二位玩家獲勝後開始新一輪
- **THEN** 由第二位玩家開始

### Requirement: 缺口：兩人局少移除一張

兩人局目前 SHALL 移除 3 張牌；AEG 2012 版移除 1 張蓋牌加 3 張明牌，共 4 張，線上對戰也是 4 張。專案 `CLAUDE.md` 寫 3 張，與規則書不同，所以引擎維持原樣待決。

#### Scenario: 兩人開局（ENG-9）

- **WHEN** 兩人開始新一輪
- **THEN** 移除 3 張，牌堆剩 11 張

### Requirement: 還原存檔保留牌堆

還原存檔 SHALL 保留牌堆的內容與順序；沒有牌堆內容的存檔（隱藏手牌的輸出）SHALL 被拒絕還原。

#### Scenario: 還原存檔（ENG-10）

- **WHEN** 牌堆為公主、伯爵夫人、國王時存檔再還原
- **THEN** 牌堆仍是公主、伯爵夫人、國王，順序相同

## Evidence and limits

| 需求 | 條件 | 測試檔 | 測試名稱 | 狀態 |
|---|---|---|---|---|
| 開局發牌 | ENG-1 | `src/__tests__/engineRegression.test.js` | ENG-1 三人開局移除 1 張並各發 1 張，共 16 張 | 通過 |
| 伯爵夫人強制打出 | ENG-2 | `src/__tests__/engineRegression.test.js` | ENG-2 伯爵夫人與 %i 同時在手時只能打伯爵夫人 | 通過 |
| 衛兵猜測限制 | ENG-3 | `src/__tests__/engineRegression.test.js` | ENG-3 衛兵不能猜衛兵 | 通過 |
| 完全同分 | ENG-8 | `src/__tests__/engineRegression.test.js` | ENG-8 手牌與棄牌總和都相同時，只有座位較前的玩家得勝 | 通過 |
| 侍女保護期間 | ENG-4 | `src/__tests__/engineRegression.test.js` | ENG-4 侍女保護持續到自己的下一回合開始 | 通過 |
| 不合法出牌不改變狀態 | ENG-5 | `src/__tests__/engineRegression.test.js` | ENG-5 不合法出牌不改變手牌與牌堆，可重試 | 通過 |
| 沒有可指定的目標 | ENG-6 | `src/__tests__/engineRegression.test.js` | ENG-6 對手全受保護時打出 %i：棄牌、不發動、不需目標與猜測 | 通過 |
| 上一輪勝者先手 | ENG-7 | `src/__tests__/engineRegression.test.js` | ENG-7 新一輪由上一輪勝者開始 | 通過 |
| 缺口：兩人局少移除一張 | ENG-9 | `src/__tests__/engineRegression.test.js` | ENG-9 規則不明（未改）：兩人局只移除 3 張，與線上版 1 暗 + 3 明不同 | 通過 |
| 還原存檔保留牌堆 | ENG-10 | `src/__tests__/engineRegression.test.js` | ENG-10 還原存檔後牌堆內容與順序和存檔時相同 | 通過 |

- ENG-4～7、ENG-10 的依據：`PLANNING.md`「Handmaid: Protection until next turn」、`INITIAL.md` 侍女說明、AEG 2012 版規則書；線上對戰已有相同行為（PLAY-11、PLAY-15、PLAY-17）。
- 「通過」為本次 `npx vitest run` 的結果（22 個測試檔、431 個測試全數通過）。
- `src/__tests__/GameState.test.js`、`gameFlow.test.js` 另有對應單元測試。
