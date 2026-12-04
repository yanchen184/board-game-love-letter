# online-play

## Purpose

線上對戰的抽牌、出牌、牌效果與計分（`GameRoomService`）。程式基準為 `5d81d35`。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

## Requirements

### Requirement: 輪流抽牌

系統 SHALL 只讓輪到的玩家抽牌，抽牌後進入出牌階段。

#### Scenario: 抽牌（PLAY-1）

- **WHEN** 非輪到與輪到的玩家先後抽牌
- **THEN** 前者被拒絕，後者有兩張手牌

### Requirement: 衛兵

猜中手牌時，系統 SHALL 淘汰目標。

#### Scenario: 猜中（PLAY-2）

- **WHEN** 玩家打出衛兵並猜中對手手牌
- **THEN** 對手被淘汰

### Requirement: 男爵

系統 SHALL 淘汰點數較小的一方，同點時不淘汰。

#### Scenario: 比牌（PLAY-3）

- **WHEN** 玩家剩 6 比對手 5；另一局剩 5 比 5
- **THEN** 第一局對手被淘汰，第二局無人淘汰

### Requirement: 國王

系統 SHALL 交換雙方手牌。

#### Scenario: 換牌（PLAY-4）

- **WHEN** 玩家剩 2，對持有 5 的對手打出國王
- **THEN** 玩家持有 5，對手持有 2

### Requirement: 王子

系統 SHALL 讓目標棄牌重抽，棄到公主則淘汰。

#### Scenario: 棄牌重抽（PLAY-5）

- **WHEN** 王子指定持有侍女的對手；另一局指定持有公主的對手
- **THEN** 前者換成新牌，後者被淘汰

### Requirement: 公主與計分

打出公主的玩家 SHALL 被淘汰；只剩一人時該玩家得一分並開始新一輪。

#### Scenario: 兩人局打出公主（PLAY-6）

- **WHEN** 玩家在兩人局打出公主
- **THEN** 對手得 1 分，進入第 2 輪抽牌階段

### Requirement: 兩人局結束條件

兩人局 SHALL 在有玩家拿到第 7 分時結束。

#### Scenario: 拿到第 7 分（PLAY-7）

- **WHEN** 已有 6 分的玩家贏得一輪
- **THEN** 房間變成已結束，勝者為該玩家

### Requirement: 缺口：第一次出牌就失敗

正常開局後，第一次出牌目前 SHALL 因讀不到空棄牌堆而失敗。

#### Scenario: 開局後出牌（PLAY-8）

- **WHEN** 兩人開局，第一位玩家抽牌後出牌
- **THEN** 操作拋錯，牌局停在出牌階段，手牌仍為 2 張

### Requirement: 缺口：牌堆抽完不會結束一輪

牌堆抽完後，系統目前 SHALL 不結束本輪，下一位玩家抽牌會失敗。

#### Scenario: 抽完最後一張（PLAY-9）

- **WHEN** 玩家抽走最後一張牌並出牌，下一位玩家抽牌
- **THEN** 抽牌拋錯，仍是第 1 輪

### Requirement: 缺口：牌堆空時王子失敗

牌堆抽完後打出王子，目前 SHALL 失敗；原版讓目標拿移除的牌。

#### Scenario: 牌堆空時打出王子（PLAY-10）

- **WHEN** 牌堆已空，玩家對對手打出王子
- **THEN** 操作拋錯

### Requirement: 缺口：侍女保護立刻消失

侍女保護目前 SHALL 在換下一位玩家時清除，等於沒有效果。

#### Scenario: 打出侍女（PLAY-11）

- **WHEN** 玩家打出侍女
- **THEN** 輪到下一位玩家時，保護已消失

### Requirement: 缺口：沒有伯爵夫人限制

系統目前 SHALL 接受持有伯爵夫人時打出國王。

#### Scenario: 持有兩張牌（PLAY-12）

- **WHEN** 玩家持有國王與伯爵夫人，打出國王
- **THEN** 出牌成功，對手拿到伯爵夫人

### Requirement: 缺口：衛兵可以猜衛兵

系統目前 SHALL 接受用衛兵猜衛兵。

#### Scenario: 猜衛兵（PLAY-13）

- **WHEN** 玩家對持有衛兵的對手猜 1
- **THEN** 對手被淘汰

### Requirement: 缺口：可以指定已淘汰的玩家

系統目前 SHALL 接受以已淘汰的玩家為目標。

#### Scenario: 與已淘汰玩家換牌（PLAY-14）

- **WHEN** 玩家對已淘汰且手上仍有公主的對手打出國王
- **THEN** 玩家拿到公主

### Requirement: 缺口：可以不指定目標

需要目標的牌，系統目前 SHALL 接受不指定目標並跳過效果，即使有可指定的對手。

#### Scenario: 男爵不指定目標（PLAY-15）

- **WHEN** 玩家打出男爵但沒有指定目標
- **THEN** 無人淘汰，換下一位玩家

### Requirement: 缺口：兩人局少移除三張

兩人局目前 SHALL 只移除 1 張牌；原版共移除 4 張。

#### Scenario: 兩人開局（PLAY-16）

- **WHEN** 兩人開始遊戲
- **THEN** 牌堆剩 13 張

### Requirement: 缺口：先手不是上一輪勝者

新一輪目前 SHALL 不依上一輪勝者決定先手。

#### Scenario: 第二位玩家贏得上一輪（PLAY-17）

- **WHEN** 第二位玩家獲勝後進入新一輪
- **THEN** 由第一位玩家開始

### Requirement: 缺口：最後一次出牌沒有保存

結束遊戲的出牌，目前 SHALL 只寫入勝者與結束狀態，不寫入牌局變化。

#### Scenario: 獲勝的出牌（PLAY-18）

- **WHEN** 玩家用衛兵淘汰對手並贏得遊戲
- **THEN** 勝者手牌仍為 2 張，對手仍標為存活

## Evidence and limits

| 需求 | 條件 | 測試檔 | 測試名稱 | 狀態 |
|---|---|---|---|---|
| 輪流抽牌 | PLAY-1 | `tests/current-state/play.check.js` | 輪到的玩家抽牌後有兩張手牌，其他人不能抽 | 通過 |
| 衛兵 | PLAY-2 | `tests/current-state/play.check.js` | 衛兵猜中對手手牌會淘汰對手 | 通過 |
| 男爵 | PLAY-3 | `tests/current-state/play.check.js` | 男爵比牌，較小者淘汰；同點無人淘汰 | 通過 |
| 國王 | PLAY-4 | `tests/current-state/play.check.js` | 國王交換手牌 | 通過 |
| 王子 | PLAY-5 | `tests/current-state/play.check.js` | 王子讓目標棄牌重抽，棄到公主則淘汰 | 通過 |
| 公主與計分 | PLAY-6 | `tests/current-state/play.check.js` | 打出公主的玩家淘汰，剩一人時該玩家得一分並開始新一輪 | 通過 |
| 兩人局結束條件 | PLAY-7 | `tests/current-state/play.check.js` | 兩人局拿到第 7 分時遊戲結束 | 通過 |
| 缺口：第一次出牌就失敗 | PLAY-8 | `tests/current-state/play.check.js` | 缺口：正常開局後第一次出牌就失敗，牌局停在出牌階段 | 通過 |
| 缺口：牌堆抽完不會結束一輪 | PLAY-9 | `tests/current-state/play.check.js` | 缺口：牌堆抽完後下一位玩家抽牌失敗，本輪不會結束 | 通過 |
| 缺口：牌堆空時王子失敗 | PLAY-10 | `tests/current-state/play.check.js` | 缺口：牌堆抽完後打出王子失敗，目標拿不到移除的牌 | 通過 |
| 缺口：侍女保護立刻消失 | PLAY-11 | `tests/current-state/play.check.js` | 缺口：侍女保護在換下一位玩家時就消失 | 通過 |
| 缺口：沒有伯爵夫人限制 | PLAY-12 | `tests/current-state/play.check.js` | 缺口：持有國王與伯爵夫人時可以打出國王 | 通過 |
| 缺口：衛兵可以猜衛兵 | PLAY-13 | `tests/current-state/play.check.js` | 缺口：衛兵可以猜衛兵 | 通過 |
| 缺口：可以指定已淘汰的玩家 | PLAY-14 | `tests/current-state/play.check.js` | 缺口：可以指定已淘汰的玩家 | 通過 |
| 缺口：可以不指定目標 | PLAY-15 | `tests/current-state/play.check.js` | 缺口：需要目標的牌可以不指定目標，效果不發生 | 通過 |
| 缺口：兩人局少移除三張 | PLAY-16 | `tests/current-state/play.check.js` | 缺口：兩人局只移除 1 張牌 | 通過 |
| 缺口：先手不是上一輪勝者 | PLAY-17 | `tests/current-state/play.check.js` | 缺口：新一輪不是由上一輪勝者開始 | 通過 |
| 缺口：最後一次出牌沒有保存 | PLAY-18 | `tests/current-state/play.check.js` | 缺口：結束遊戲的最後一次出牌沒有寫入牌局 | 通過 |

- 出牌順序依玩家 id 排列，不依加入順序；id 由 Firebase 隨機產生，所以先手不一定是房主。
- PLAY-1、8、16 從正常開局測試。其餘測試直接寫入牌局，並先在每人棄牌堆放一張牌；因為 PLAY-8，玩家目前走不到這些行為。
- 測試直接呼叫服務，不經過畫面。牧師沒有測試。
