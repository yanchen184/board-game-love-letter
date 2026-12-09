# online-play

## Purpose

線上對戰的抽牌、出牌、牌效果與計分。規則是 `src/services/onlinePlay.js`、`onlineRound.js` 的純函式，由 Durable Object `LoveHub`（`worker/loveServer.js`）在收到 `DRAW_CARD`、`PLAY_CARD`、`LEAVE_ROOM` 時呼叫，結果寫回 DO storage 的 `room:<roomId>` 後推播給房間成員。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

## Requirements

### Requirement: 輪流抽牌

系統 SHALL 只讓輪到的玩家在抽牌階段抽牌，抽牌後進入出牌階段，並解除該玩家的侍女保護與上次牧師看到的牌。

#### Scenario: 抽牌（PLAY-1）

- **WHEN** 非輪到的玩家送出抽牌，之後輪到的玩家在抽牌階段送出抽牌
- **THEN** 前者收到「不是你的回合」，後者有兩張手牌、進入出牌階段

### Requirement: 衛兵

衛兵猜中手牌時，系統 SHALL 淘汰目標；猜錯時 SHALL 不淘汰並換下一位。

#### Scenario: 猜中與猜錯（PLAY-2）

- **WHEN** 兩人局玩家打出衛兵猜對手手牌 3；另一局猜 5
- **THEN** 第一局對手被淘汰、玩家得 1 枚代幣並進入第 2 輪；第二局對手仍存活，輪到對手

### Requirement: 男爵

系統 SHALL 淘汰點數較小的一方，同點時不淘汰。

#### Scenario: 比牌（PLAY-3）

- **WHEN** 玩家剩 2，對持有 5 的對手打出男爵；另一局剩 5 比 5
- **THEN** 第一局玩家被淘汰，第二局無人淘汰

### Requirement: 國王

系統 SHALL 交換雙方手牌。

#### Scenario: 換牌（PLAY-4）

- **WHEN** 玩家剩 2，對持有 8 的對手打出國王
- **THEN** 玩家持有 8，對手持有 2

### Requirement: 王子

系統 SHALL 讓目標棄牌重抽，棄到公主則淘汰。

#### Scenario: 棄牌重抽（PLAY-5）

- **WHEN** 王子指定持有 3 的對手；另一局指定持有公主的對手
- **THEN** 前者換成牌堆頂的新牌，後者被淘汰

### Requirement: 公主與計分

打出公主的玩家 SHALL 被淘汰；只剩一人時該玩家 SHALL 得 1 枚代幣並開始新一輪。

#### Scenario: 打出公主（PLAY-6）

- **WHEN** 三人局玩家打出公主；另一局只剩一位存活者
- **THEN** 打出者被淘汰；存活者得 1 枚代幣

### Requirement: 整場結束條件

玩家的代幣 SHALL 在達到人數對應的數量（2 人 7 枚、3 人 5 枚、4 人 4 枚）時結束整場。

#### Scenario: 拿到第 7 枚（PLAY-7）

- **WHEN** 兩人局已有 6 枚的玩家贏得一輪
- **THEN** 牌局階段變成結束，勝者為該玩家

### Requirement: 出牌寫回

伺服器 SHALL 把出牌結果寫回房間並換下一位存活的玩家。

#### Scenario: 開局後出牌（PLAY-8）

- **WHEN** 兩人開局，輪到的玩家抽牌後出牌，牌局沒有結束
- **THEN** 出牌者剩 1 張，輪到另一位玩家抽牌

### Requirement: 牌堆抽完結算

牌堆抽完時，系統 SHALL 比手牌點數，較大者得分並開下一輪；同點比棄牌總和，兩項都同分時全部列為勝者。

#### Scenario: 抽完最後一張（PLAY-9）

- **WHEN** 牌堆已空，出牌結束時一人手牌 8、一人手牌 2
- **THEN** 持有 8 者得 1 枚代幣

### Requirement: 牌堆空時的王子

牌堆抽完後打出王子，目標 SHALL 改拿開局移除的牌。

#### Scenario: 牌堆空時打出王子（PLAY-10）

- **WHEN** 牌堆已空，玩家對持有 3 的對手打出王子
- **THEN** 目標棄掉 3 並拿到開局移除的牌，隨後比牌結算本輪

### Requirement: 侍女保護

侍女保護 SHALL 持續到該玩家自己的下一回合抽牌，期間不能被指定。

#### Scenario: 打出侍女（PLAY-11）

- **WHEN** 玩家打出侍女，另一位玩家指定他；之後保護者抽牌
- **THEN** 指定回傳「不能指定這位玩家」；保護者抽牌後保護解除

### Requirement: 伯爵夫人限制

持有伯爵夫人與國王或王子時，系統 SHALL 只接受打出伯爵夫人。

#### Scenario: 持有兩張牌（PLAY-12）

- **WHEN** 玩家持有伯爵夫人與國王（或王子），打出國王（或王子）
- **THEN** 回傳「持有伯爵夫人與國王或王子時，必須打出伯爵夫人」

### Requirement: 衛兵猜測限制

系統 SHALL 拒絕用衛兵猜衛兵。

#### Scenario: 猜衛兵（PLAY-13）

- **WHEN** 玩家用衛兵猜 1
- **THEN** 回傳「衛兵要猜 2 到 8 的牌，不能猜衛兵」

### Requirement: 可指定的目標

可指定的目標 SHALL 排除自己、已淘汰者與受保護者；王子 SHALL 可以指定自己。

#### Scenario: 列出目標（PLAY-14）

- **WHEN** 四人局中一人受保護、一人已淘汰，玩家打出衛兵；另一局對手受保護，玩家打出王子
- **THEN** 衛兵只能指定剩下的那位；王子只能指定自己

### Requirement: 目標必填與無目標

需要目標的牌，有可指定的對手時 SHALL 必須指定；其他人都受保護時 SHALL 照常棄牌、效果不發生。

#### Scenario: 目標（PLAY-15）

- **WHEN** 玩家不指定目標打出衛兵；另一局對手全受保護時打出牧師
- **THEN** 前者回傳「請選擇目標玩家」；後者棄牌，紀錄「沒有可指定的玩家，效果不發生」，對手仍存活

### Requirement: 兩人局移除牌

兩人局 SHALL 移除 1 張面朝下與 3 張面朝上的牌；三人以上 SHALL 只移除 1 張面朝下的牌。

#### Scenario: 兩人開局（PLAY-16）

- **WHEN** 兩人開始新一輪
- **THEN** 公開 3 張，各發 1 張後牌堆剩 10 張

### Requirement: 新一輪先手

新一輪 SHALL 由上一輪勝者先手。

#### Scenario: 第二位玩家贏得上一輪（PLAY-17）

- **WHEN** 第二位玩家贏得一輪
- **THEN** 他得 1 枚代幣，第 2 輪由他開始

### Requirement: 最後一次出牌

結束整場的出牌 SHALL 連同牌局變化一起寫入房間，房間狀態變成已結束。

#### Scenario: 獲勝的出牌（PLAY-18）

- **WHEN** 兩人局一路打到有人達到 7 枚代幣
- **THEN** 雙方畫面出現遊戲結束視窗，DO storage 的 `room:<id>` 狀態為 `finished`

### Requirement: 牌堆已空時離座

牌堆已空時輪到者離座，系統 SHALL 讓剩下的存活者比牌結算本輪；非輪到者離座時 SHALL 由輪到者照常出牌；牌堆已空時 SHALL 拒絕抽牌。

#### Scenario: 輪到者離座（PLAY-19）

- **WHEN** 三人局牌堆已空，輪到者離開房間
- **THEN** 剩下兩人比手牌，較大者得 1 枚代幣並開始第 2 輪

#### Scenario: 空牌堆抽牌（PLAY-20）

- **WHEN** 牌堆已空時輪到者送出抽牌
- **THEN** 回傳「牌堆已空」

### Requirement: 牌局中離座

離座者 SHALL 從出牌順序移除；輪到離座者時 SHALL 換下一位；只剩一人時該玩家 SHALL 贏得整場；不在牌局中的玩家離座 SHALL 不改變牌局。

#### Scenario: 離座（PLAY-21）

- **WHEN** 三人局輪到的玩家離座；另一局兩人局有人離座
- **THEN** 第一局輪到下一位；第二局剩下的玩家贏得整場

### Requirement: 同時送出操作

同一房間的操作 SHALL 依序結算，每個操作都以前一個操作的結果驗證。伺服器把每個房間操作與逾時清理排進同一列（`inOrder`），前一個操作寫回後才處理下一個。

#### Scenario: 搶最後一個座位（CONC-1）

- **WHEN** 兩位玩家同時加入只剩一個座位的房間
- **THEN** 一人加入，另一人收到「房間已滿」

#### Scenario: 重複出牌（CONC-2）

- **WHEN** 輪到的玩家同時送出兩次出牌
- **THEN** 只有一次成功，第二次收到「不是你的回合」或「當前無法抽牌/出牌」

#### Scenario: 重複抽牌（CONC-3）

- **WHEN** 輪到的玩家同時送出兩次抽牌
- **THEN** 只有一次成功，手牌 2 張

#### Scenario: 開局與離開同時發生（CONC-4）

- **WHEN** 房主開局的同時另一位玩家離開
- **THEN** 房間成員與牌局出牌順序一致

### Requirement: 輪結算紀錄

每輪結束時 `finishRound`（`src/services/onlineRound.js`）SHALL 在牌局寫入 `lastRound`：輪次、原因（`showdown` 牌堆抽完比牌／`last-standing` 只剩一人）、勝者、比牌時每位存活者的手牌與棄牌點數合計、開局蓋掉的牌。只剩一人獲勝時 SHALL NOT 揭示勝者手牌。整場結束時也保留最後一輪的紀錄。

#### Scenario: 比牌揭示（PLAY-22）

- **WHEN** 牌堆抽完時有兩位以上存活者
- **THEN** `lastRound.reveals` 列出每位存活者的手牌與棄牌合計，`removedCard` 是開局蓋掉的牌

#### Scenario: 只剩一人（PLAY-23）

- **WHEN** 其他人都被淘汰
- **THEN** `lastRound.reason` 是 `last-standing`，`reveals` 為空

## Evidence and limits

| 需求 | 條件 | 測試檔 | 測試名稱 | 狀態 |
|---|---|---|---|---|
| 輪流抽牌 | PLAY-1 | `src/__tests__/onlinePlay.test.js` | 抽牌並解除侍女保護與查看紀錄 | 通過 |
| 輪流抽牌 | PLAY-1 | `src/__tests__/onlinePlay.test.js` | 不是自己的回合或階段不對時拒絕 | 通過 |
| 輪流抽牌 | PLAY-1 | `tests/lobby/roundtrip.ui.js` | 大廳帳號登入、兩人整場（桌機 1440＋手機 390）、伺服器權限、錯票與登出 | 通過（測試大廳） |
| 衛兵 | PLAY-2 | `src/__tests__/onlinePlay.test.js` | 衛兵猜中淘汰對手並結算本輪 | 通過 |
| 衛兵 | PLAY-2 | `src/__tests__/onlinePlay.test.js` | 衛兵猜錯不淘汰 | 通過 |
| 男爵 | PLAY-3 | `src/__tests__/onlinePlay.test.js` | 男爵點小者淘汰，平手都留下 | 通過 |
| 國王 | PLAY-4 | `src/__tests__/onlinePlay.test.js` | 國王交換手牌 | 通過 |
| 王子 | PLAY-5 | `src/__tests__/onlinePlay.test.js` | 王子讓目標棄牌重抽；棄掉公主即淘汰 | 通過 |
| 公主與計分 | PLAY-6 | `src/__tests__/onlinePlay.test.js` | 打出公主自己淘汰 | 通過 |
| 公主與計分 | PLAY-6 | `src/__tests__/onlineRound.test.js` | 只剩一人時該玩家勝 | 通過 |
| 整場結束條件 | PLAY-7 | `src/__tests__/onlineRound.test.js` | 達到代幣數時整場結束 | 通過 |
| 整場結束條件 | PLAY-7 | `src/__tests__/onlineRound.test.js` | 2/3/4 人分別需要 7/5/4 枚 | 通過 |
| 出牌寫回 | PLAY-8 | `src/__tests__/onlineRound.test.js` | 其他情況換下一位 | 通過 |
| 出牌寫回 | PLAY-8 | `tests/lobby/roundtrip.ui.js` | 大廳帳號登入、兩人整場（桌機 1440＋手機 390）、伺服器權限、錯票與登出 | 通過（測試大廳） |
| 牌堆抽完結算 | PLAY-9 | `src/__tests__/onlineRound.test.js` | 牌堆空時比牌結算 | 通過 |
| 牌堆抽完結算 | PLAY-9 | `src/__tests__/onlineRound.test.js` | 手牌大者勝 | 通過 |
| 牌堆抽完結算 | PLAY-9 | `src/__tests__/onlineRound.test.js` | 手牌同點比棄牌總和 | 通過 |
| 牌堆抽完結算 | PLAY-9 | `src/__tests__/onlineRound.test.js` | 兩項都同分時全部列為勝者 | 通過 |
| 牌堆空時的王子 | PLAY-10 | `src/__tests__/onlinePlay.test.js` | 牌堆空時王子的目標抽開局移除的牌 | 通過 |
| 侍女保護 | PLAY-11 | `src/__tests__/onlinePlay.test.js` | 侍女給予保護 | 通過 |
| 侍女保護 | PLAY-11 | `src/__tests__/onlinePlay.test.js` | 不能指定受保護的玩家；沒有可指定的人時效果不發生 | 通過 |
| 侍女保護 | PLAY-11 | `src/__tests__/onlinePlay.test.js` | 抽牌並解除侍女保護與查看紀錄 | 通過 |
| 伯爵夫人限制 | PLAY-12 | `src/__tests__/onlinePlay.test.js` | 持伯爵夫人與國王或王子時必須打出伯爵夫人 | 通過 |
| 衛兵猜測限制 | PLAY-13 | `src/__tests__/onlinePlay.test.js` | 衛兵不能猜衛兵，有目標時必須指定 | 通過 |
| 可指定的目標 | PLAY-14 | `src/__tests__/onlinePlay.test.js` | 排除自己、已淘汰與受保護者 | 通過 |
| 可指定的目標 | PLAY-14 | `src/__tests__/onlinePlay.test.js` | 王子可以指定自己 | 通過 |
| 目標必填與無目標 | PLAY-15 | `src/__tests__/onlinePlay.test.js` | 衛兵不能猜衛兵，有目標時必須指定 | 通過 |
| 目標必填與無目標 | PLAY-15 | `src/__tests__/onlinePlay.test.js` | 不能指定受保護的玩家；沒有可指定的人時效果不發生 | 通過 |
| 兩人局移除牌 | PLAY-16 | `src/__tests__/onlineRound.test.js` | 2 人局：1 張蓋牌移除、3 張公開移除、各發 1 張、剩 10 張 | 通過 |
| 兩人局移除牌 | PLAY-16 | `src/__tests__/onlineRound.test.js` | 3 人局沒有公開移除 | 通過 |
| 新一輪先手 | PLAY-17 | `src/__tests__/onlineRound.test.js` | 勝者得代幣，由勝者先手開下一輪 | 通過 |
| 最後一次出牌 | PLAY-18 | `tests/lobby/roundtrip.ui.js` | 大廳帳號登入、兩人整場（桌機 1440＋手機 390）、伺服器權限、錯票與登出 | 通過（測試大廳） |
| 牌堆已空時離座 | PLAY-19 | `src/__tests__/onlinePlay.test.js` | 牌堆已空時輪到者離座，剩下的人比牌結算本輪 | 通過 |
| 牌堆已空時離座 | PLAY-19 | `src/__tests__/onlinePlay.test.js` | 牌堆已空時非輪到者離座，輪到者照常出牌 | 通過 |
| 牌堆已空時離座 | PLAY-20 | `src/__tests__/onlinePlay.test.js` | 牌堆空了時拒絕抽牌 | 通過 |
| 牌局中離座 | PLAY-21 | `src/__tests__/onlinePlay.test.js` | 輪到離座者時換下一位 | 通過 |
| 牌局中離座 | PLAY-21 | `src/__tests__/onlinePlay.test.js` | 剩一人時該玩家贏得整場 | 通過 |
| 牌局中離座 | PLAY-21 | `src/__tests__/onlinePlay.test.js` | 不在牌局中的玩家離座不改變牌局 | 通過 |
| 輪結算紀錄 | PLAY-22 | `src/__tests__/onlineRound.test.js` | 比牌時揭示存活者手牌、棄牌總和與移除牌 | 通過 |
| 輪結算紀錄 | PLAY-22 | `src/__tests__/onlineRound.test.js` | 整場結束時也留下最後一輪紀錄 | 通過 |
| 輪結算紀錄 | PLAY-23 | `src/__tests__/onlineRound.test.js` | 只剩一人時不揭示勝者手牌 | 通過 |
| 同時送出操作 | CONC-1 | `worker/test/loveServer.test.js` | 兩人同時加入最後一個座位，一人成功、另一人收到房間已滿且沒有記座位 | 通過 |
| 同時送出操作 | CONC-2 | `worker/test/loveServer.test.js` | 同一位玩家同時送出兩次出牌，只有一次生效，手牌剩 1 張 | 通過 |
| 同時送出操作 | CONC-3 | `worker/test/loveServer.test.js` | 同一位玩家同時送出兩次抽牌，只有一次生效，牌堆只少 1 張 | 通過 |
| 同時送出操作 | CONC-4 | `worker/test/loveServer.test.js` | 房主開局同時有人離座，房間成員與出牌順序一致、離座者不在牌局中 | 通過 |

- 「通過」為本次 `npx vitest run` 的結果（31 個測試檔、520 個測試全數通過；`npx vitest run worker/` 46 個測試通過）；roundtrip 為本機對測試大廳（`tests/lobby/fakeLobby.mjs`）跑的結果（1 passed，1.2 分鐘）。
- 出牌順序依加入房間的時間（`startGameData`），第一局由最早加入者（房主）先手。
- 規則測試直接呼叫純函式，不經過 Durable Object；經伺服器的抽牌與出牌由 roundtrip 的兩人整場、multiplayer 的三人與四人整場覆蓋；`worker/test/loveServer.test.js` 另外測同時送出的 `DRAW_CARD`、`PLAY_CARD`。
- 牧師看到的牌記在出牌者座位的 `peek`，只出現在出牌者自己的牌桌畫面（見 SEC-3），畫面見 UI-12。
- 三人以上的局有人離座後，勝利所需代幣依剩下人數重算（例如 3 人變 2 人時由 5 枚變 7 枚）；規則書沒有規定中途離座，未改。
