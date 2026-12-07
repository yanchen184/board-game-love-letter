# online-play

## Purpose

線上對戰的抽牌、出牌、牌效果與計分（`GameRoomService`）。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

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

### Requirement: 出牌寫回

正常開局後，系統 SHALL 把出牌結果寫回並換下一位。

#### Scenario: 開局後出牌（PLAY-8）

- **WHEN** 兩人開局，第一位玩家抽牌後出牌
- **THEN** 出牌者剩 1 張，輪到另一位玩家抽牌

### Requirement: 牌堆抽完結算

牌堆抽完時，系統 SHALL 比手牌點數，較大者得分並開下一輪；同點比棄牌總和。

#### Scenario: 抽完最後一張（PLAY-9）

- **WHEN** 玩家抽走最後一張牌並出牌
- **THEN** 手牌較大者得 1 分，進入第 2 輪

### Requirement: 牌堆空時的王子

牌堆抽完後打出王子，目標 SHALL 改拿開局移除的牌。

#### Scenario: 牌堆空時打出王子（PLAY-10）

- **WHEN** 牌堆已空，玩家對對手打出王子
- **THEN** 目標拿到移除的牌

### Requirement: 侍女保護

侍女保護 SHALL 持續到該玩家自己的下一回合抽牌，期間不能被指定。

#### Scenario: 打出侍女（PLAY-11）

- **WHEN** 玩家打出侍女，下一位玩家指定他
- **THEN** 指定被拒絕；保護者再次抽牌後保護解除

### Requirement: 伯爵夫人限制

持有伯爵夫人與國王或王子時，系統 SHALL 只接受打出伯爵夫人。

#### Scenario: 持有兩張牌（PLAY-12）

- **WHEN** 玩家持有國王與伯爵夫人，打出國王
- **THEN** 操作被拒絕

### Requirement: 衛兵猜測限制

系統 SHALL 拒絕用衛兵猜衛兵。

#### Scenario: 猜衛兵（PLAY-13）

- **WHEN** 玩家用衛兵猜 1
- **THEN** 操作被拒絕

### Requirement: 不能指定已淘汰者

系統 SHALL 拒絕以已淘汰的玩家為目標。

#### Scenario: 指定已淘汰玩家（PLAY-14）

- **WHEN** 玩家對已淘汰的對手打出國王
- **THEN** 操作被拒絕

### Requirement: 目標必填與無目標

需要目標的牌，有可指定的對手時 SHALL 必須指定；其他人都受保護時 SHALL 照常棄牌、效果不發生。

#### Scenario: 男爵的目標（PLAY-15）

- **WHEN** 玩家不指定目標打出男爵；另一局對手全受保護
- **THEN** 前者被拒絕，後者棄牌並記錄效果不發生

### Requirement: 兩人局移除牌

兩人局 SHALL 移除 1 張面朝下與 3 張面朝上的牌。

#### Scenario: 兩人開局（PLAY-16）

- **WHEN** 兩人開始遊戲
- **THEN** 公開 3 張，抽牌前牌堆剩 10 張

### Requirement: 新一輪先手

新一輪 SHALL 由上一輪勝者先手。

#### Scenario: 第二位玩家贏得上一輪（PLAY-17）

- **WHEN** 第二位玩家獲勝後進入新一輪
- **THEN** 由第二位玩家開始

### Requirement: 最後一次出牌

結束遊戲的出牌 SHALL 連同牌局變化一起寫入。

#### Scenario: 獲勝的出牌（PLAY-18）

- **WHEN** 玩家用衛兵淘汰對手並贏得遊戲
- **THEN** 勝者剩 1 張手牌，對手標為淘汰，房間已結束

### Requirement: 牌堆已空時離座

牌堆已空時輪到者離座，系統 SHALL 依牌堆抽完的規則讓剩下的存活者比牌結算本輪；牌堆已空時 SHALL 拒絕抽牌。

#### Scenario: 抽完最後一張後離座（PLAY-19）

- **WHEN** 三人局輪到者抽完最後一張牌後離開房間
- **THEN** 剩下兩人比手牌，較大者得 1 枚代幣並開始第 2 輪，沒有人手上出現空牌

#### Scenario: 空牌堆抽牌（PLAY-20）

- **WHEN** 牌堆已空時輪到者送出抽牌
- **THEN** 回傳「牌堆已空」，手牌不變

### Requirement: 同時送出操作

同一房間同時送出的操作 SHALL 依序在交易內結算，每個操作都以前一個操作的結果驗證。

#### Scenario: 搶最後一個座位（CONC-1）

- **WHEN** 兩位玩家同時加入只剩一個座位的房間
- **THEN** 一人加入，另一人收到「房間已滿」，房間共 2 人

#### Scenario: 重複出牌（CONC-2）

- **WHEN** 輪到的玩家同時送出兩次出牌
- **THEN** 只有一次成功，手牌剩 1 張、棄牌多 1 張，輪到下一位

#### Scenario: 重複抽牌（CONC-3）

- **WHEN** 輪到的玩家同時送出兩次抽牌
- **THEN** 只有一次成功，手牌 2 張，牌堆少 1 張

#### Scenario: 開局與離開同時發生（CONC-4）

- **WHEN** 房主開局的同時另一位玩家離開
- **THEN** 房間成員與牌局出牌順序一致，離開者不在牌局中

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
| 出牌寫回 | PLAY-8 | `tests/current-state/play.check.js` | 正常開局後抽牌、出牌都會寫回並換下一位 | 通過 |
| 牌堆抽完結算 | PLAY-9 | `tests/current-state/play.check.js` | 牌堆抽完後比手牌，較大者得分並開下一輪 | 通過 |
| 牌堆空時的王子 | PLAY-10 | `tests/current-state/play.check.js` | 牌堆抽完時王子的目標改拿開局移除的牌 | 通過 |
| 侍女保護 | PLAY-11 | `tests/current-state/play.check.js` | 侍女保護持續到自己的下一回合，期間不能被指定 | 通過 |
| 伯爵夫人限制 | PLAY-12 | `tests/current-state/play.check.js` | 持有國王與伯爵夫人時必須打出伯爵夫人 | 通過 |
| 衛兵猜測限制 | PLAY-13 | `tests/current-state/play.check.js` | 衛兵不能猜衛兵 | 通過 |
| 不能指定已淘汰者 | PLAY-14 | `tests/current-state/play.check.js` | 不能指定已淘汰的玩家 | 通過 |
| 目標必填與無目標 | PLAY-15 | `tests/current-state/play.check.js` | 有可指定玩家時必須指定；其他人都受保護時效果不發生 | 通過 |
| 兩人局移除牌 | PLAY-16 | `tests/current-state/play.check.js` | 兩人局移除 1 張面朝下與 3 張面朝上 | 通過 |
| 新一輪先手 | PLAY-17 | `tests/current-state/play.check.js` | 新一輪由上一輪勝者先手 | 通過 |
| 最後一次出牌 | PLAY-18 | `tests/current-state/play.check.js` | 結束遊戲的最後一次出牌會寫入牌局 | 通過 |
| 牌堆已空時離座 | PLAY-19 | `tests/current-state/play.check.js` | 輪到者抽完最後一張後離座，剩下的人直接比牌 | 通過 |
| 牌堆已空時離座 | PLAY-20 | `tests/current-state/play.check.js` | 牌堆空了時不能抽牌 | 通過 |
| 同時送出操作 | CONC-1 | `tests/current-state/concurrency.check.js` | 兩人同時搶最後一個座位，只有一人加入 | 通過 |
| 同時送出操作 | CONC-2 | `tests/current-state/concurrency.check.js` | 同一位玩家同時送出兩次出牌，只結算一次 | 通過 |
| 同時送出操作 | CONC-3 | `tests/current-state/concurrency.check.js` | 同時送出兩次抽牌，只抽一張 | 通過 |
| 同時送出操作 | CONC-4 | `tests/current-state/concurrency.check.js` | 房主開局與玩家離開同時發生，房間與牌局的玩家一致 | 通過 |

- 出牌順序依加入房間的時間（`startGameData`），第一局由最早加入者（房主）先手。
- PLAY-1、8、16 從正常開局測試，其餘測試直接寫入指定牌局。
- 測試經 `GameRoomService` 呼叫 functions emulator，不經過畫面。牧師在 `src/__tests__/onlinePlay.test.js` 有單元測試。
- 牧師看到的牌寫在 `games/{id}/hands/{uid}/peek`，只有出牌者讀得到（見 SEC-3），畫面見 UI-12。
- CONC 測試以 `Promise.allSettled` 從同一個 Node 程序送出，Functions emulator 的請求順序不保證與真實多地連線相同。
- 三人以上的局有人離座後，勝利所需代幣依剩下人數重算（例如 3 人變 2 人時由 5 枚變 7 枚）；規則書沒有規定中途離座，未改。
