# player-interface

## Purpose

大廳、等待室、牌桌與結算畫面（`GameLobbyFirebase`、`GameBoardFirebase` 及其子元件）。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

## Requirements

### Requirement: 大廳帳號登入

登入頁 SHALL 只提供「登入遊戲王大廳」，沒有訪客登入與帳密表單；登入後顯示大廳。

#### Scenario: 大廳帳號登入（UI-1）

- **WHEN** 使用者在登入頁點「登入遊戲王大廳」並在大廳登入
- **THEN** 回到遊戲後以大廳帳號進入大廳，畫面沒有訪客登入鈕

### Requirement: 創建房間

大廳送出創建房間後，系統 SHALL 建立房間並進入等待室。

#### Scenario: 創建房間（UI-2）

- **WHEN** 玩家填寫房間名稱並送出
- **THEN** 伺服器有 1 個等待中的房間，房主為該玩家，畫面進入等待室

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
- **THEN** 勝者拿到 7 枚代幣，兩人都看到結算畫面

### Requirement: 三到四人對局

三或四位玩家 SHALL 能從大廳開局並打到整場結算，對手手牌只顯示張數。

#### Scenario: 三人整場（UI-8）

- **WHEN** 三位玩家從大廳建房、加入、開局並持續出牌
- **THEN** 勝者拿到 5 枚代幣，三人都看到結算畫面，頁面沒有錯誤

#### Scenario: 四人整場（UI-9）

- **WHEN** 四位玩家從大廳建房、加入、開局並持續出牌
- **THEN** 勝者拿到 4 枚代幣，四人都看到結算畫面，頁面沒有錯誤

### Requirement: 手機尺寸

大廳、等待室與牌桌在 390×844 SHALL 沒有水平捲動，且能用觸控操作。

#### Scenario: 手機對局（UI-10）

- **WHEN** 兩位玩家以 390×844 觸控裝置建房、加入、開局並出牌
- **THEN** 每個畫面都沒有水平捲動，觸控出牌有效

### Requirement: 斷線重連

玩家重新整理、關閉分頁或斷網後 SHALL 能回到牌桌，對手看得到離線與恢復；連線中斷時畫面 SHALL 提示重連中或離線。

#### Scenario: 重連（UI-11）

- **WHEN** 玩家重新整理、關閉分頁後重開、斷網後恢復
- **THEN** 回到牌桌並看到自己的手牌；離線期間對手畫面顯示「離線」，恢復後消失；之後仍能繼續出牌

### Requirement: 牧師看牌畫面

打出牧師的玩家 SHALL 在自己的牌桌看到目標的手牌，直到自己下一回合抽牌；其他玩家只看到「查看了」的紀錄。

#### Scenario: 牧師看牌（UI-12）

- **WHEN** 房主打出牧師指定對手，對手出一回合後房主抽牌
- **THEN** 房主看到「你看到 Guest 的手牌：國王」，對手畫面只有「Host 查看了 Guest 的手牌」；房主抽牌後提示消失

### Requirement: 大廳進場動畫

大廳的進場動畫 SHALL 只作用在本元件內，元件卸載或重新掛載時還原，頂部導航最後完整顯示。大廳 SHALL NOT 顯示沒有資料來源的玩家統計。

#### Scenario: 結算後返回大廳（UI-13）

- **WHEN** 玩家在「遊戲結束」對話框按「返回大廳」
- **THEN** 頂部導航（含登出鈕）完整在畫面內且不透明度為 1，登出鈕可以點；頁面沒有「玩家統計」

### Requirement: 上一輪結算橫幅

新一輪開始後，牌桌 SHALL 在手牌區上方顯示非對話框的「上一輪結算」（`RoundSummary`）：輪次與原因、獲得代幣的玩家、比牌時各家手牌與棄牌合計、開局蓋掉的牌。橫幅出現時捲進畫面，可收起，不擋操作。

#### Scenario: 輪結算（UI-14）

- **WHEN** 一輪結束、下一輪開始
- **THEN** 牌桌顯示「上一輪結算」，沒有 `role="dialog"`；按收起後消失

### Requirement: 記牌表

牌桌 SHALL 顯示每種牌還沒現身的張數（`CardTracker`、`src/services/cardCount.js`），只扣玩家看得到的牌：公開移除、所有棄牌與自己的手牌；觀戰者不扣手牌。

#### Scenario: 記牌（UI-15）

- **WHEN** 牌局有公開移除與棄牌
- **THEN** 各牌種的剩餘數等於總數減去上述已見張數

### Requirement: 侍女保護標示

對手受侍女保護且未淘汰時，對手卡 SHALL 顯示「侍女保護中」徽章；自己受保護時手牌副標顯示「侍女保護中」。

#### Scenario: 保護徽章（UI-16）

- **WHEN** 對手打出侍女
- **THEN** 對手卡出現「🛡️ 侍女保護中」，該玩家淘汰後不顯示

### Requirement: 整場結束後再來一局

整場結束的對話框 SHALL 讓房主看到「再來一局」；其他玩家只看到等待房主的提示與「返回大廳」。標題 SHALL 只對勝者顯示「🎉 你贏得遊戲！」，其他玩家看到「<勝者> 贏得遊戲」，不帶慶祝符號。

#### Scenario: 再來一局畫面（UI-17）

- **WHEN** 整場結束
- **THEN** 房主按「再來一局」後所有人回到等待室

#### Scenario: 落敗方不顯示慶祝（UI-17）

- **WHEN** 整場結束，玩家不是勝者
- **THEN** 對話框標題是「<勝者> 贏得遊戲」，畫面沒有 🎉
- **AND** 遊戲紀錄的整場結束訊息是「<勝者> 贏得遊戲！」，不帶 🎉

### Requirement: 觸控尺寸與版面

牌桌、等待室與結算畫面的可點擊元素 SHALL 至少 44×44px；桌機 1440 與手機 390 SHALL 沒有水平捲動。牌桌主要元素尺寸以 `docs/ACCEPTANCE.md` U-7 的目標圖差異表為準（字級差 ≤2px、尺寸差 ≤4px）。

#### Scenario: 版面量測（UI-18）

- **WHEN** e2e 在等待室、牌桌、輪結算與整場結束時量測
- **THEN** `roundtrip.json` 的 `checks.layout` 每個畫面 `small` 為空且 `scrollWidth` 等於 viewport 寬

### Requirement: 手牌進場動畫

手牌進場 SHALL 從側面（-90°）轉到正面，任何時刻轉角不超過 90°，玩家看不到鏡像牌面；使用者偏好減少動態時只淡入不旋轉。

#### Scenario: 抽到新牌（UI-19）

- **WHEN** 手牌區出現一張新牌
- **THEN** 進場過程的 rotateY 介於 -90° 到 0°；`prefers-reduced-motion: reduce` 時沒有 rotateY

## Evidence and limits

| 需求 | 條件 | 測試檔 | 測試名稱 | 狀態 |
|---|---|---|---|---|
| 大廳帳號登入 | UI-1 | `tests/lobby/roundtrip.ui.js`、`src/__tests__/LoginPage.test.jsx` | 大廳帳號登入、兩人整場（桌機 1440＋手機 390）、伺服器權限、錯票與登出；沒有訪客登入與帳密表單 | 通過 |
| 創建房間 | UI-2 | `tests/lobby/roundtrip.ui.js`、`src/__tests__/components.test.jsx` | 同上（步驟 3）；送出時帶入去除空白的房名與人數 | 通過 |
| 加入房間 | UI-3 | `tests/lobby/roundtrip.ui.js`、`src/__tests__/components.test.jsx` | 同上（步驟 3）；等待中的房間可以加入、滿房時不能加入 | 通過 |
| 開始遊戲 | UI-4 | `tests/lobby/roundtrip.ui.js` | 同上（步驟 4） | 通過 |
| 對手存活狀態 | UI-5 | `src/__tests__/PlayerArea.test.jsx` | 離線時顯示離線，淘汰時顯示已淘汰 | 通過 |
| 衛兵出牌畫面 | UI-6 | `src/__tests__/components.test.jsx` | 衛兵要選目標與 2~8 的猜測才能打出 | 通過（只測元件，未測淘汰後的計分畫面） |
| 完整對局 | UI-7 | `tests/lobby/roundtrip.ui.js` | 同上（步驟 5） | 通過 |
| 三到四人對局 | UI-8 | — | — | 未覆蓋（舊 emulator 測試已隨 Firebase 移除） |
| 三到四人對局 | UI-9 | — | — | 未覆蓋（舊 emulator 測試已隨 Firebase 移除） |
| 手機尺寸 | UI-10 | `tests/lobby/roundtrip.ui.js` | 同上（小花用 390 寬手機打完整場，檢查 scrollWidth） | 通過 |
| 斷線重連 | UI-11 | `src/__tests__/ConnectionBanner.test.jsx`、`src/__tests__/useRestoreSession.test.jsx`、`src/__tests__/PlayerArea.test.jsx` | 斷線重連與離線時提示；已登入大廳時還原登入並帶回所在房間；離線時顯示離線 | 部分（E2E 未覆蓋重新整理與斷網） |
| 牧師看牌畫面 | UI-12 | — | — | 未覆蓋（舊 emulator 測試已隨 Firebase 移除） |
| 大廳進場動畫 | UI-13 | `tests/lobby/roundtrip.ui.js` | 同上（步驟 8，返回大廳後點登出） | 通過 |
| 上一輪結算橫幅 | UI-14 | `src/__tests__/tableUi.test.jsx` | 顯示勝者、比牌揭示與蓋掉的牌，且不是對話框 | 通過 |
| 上一輪結算橫幅 | UI-14 | `src/__tests__/tableUi.test.jsx` | 只剩一人獲勝時沒有比牌揭示 | 通過 |
| 上一輪結算橫幅 | UI-14 | `src/__tests__/tableUi.test.jsx` | 出現時捲進畫面（出牌後頁面停在手牌，結算才不會在畫面外） | 通過 |
| 上一輪結算橫幅 | UI-14 | `src/__tests__/tableUi.test.jsx` | 點收起後消失 | 通過 |
| 記牌表 | UI-15 | `src/__tests__/tableUi.test.jsx` | 扣掉公開移除、所有棄牌與自己的手牌 | 通過 |
| 記牌表 | UI-15 | `src/__tests__/tableUi.test.jsx` | 觀戰者不扣手牌 | 通過 |
| 侍女保護標示 | UI-16 | `src/__tests__/tableUi.test.jsx` | 受侍女保護時顯示徽章，淘汰後不顯示 | 通過 |
| 侍女保護標示 | UI-16 | `src/__tests__/tableUi.test.jsx` | 進行中顯示上一輪結算、記牌、目標代幣與對手保護狀態 | 通過 |
| 整場結束後再來一局 | UI-17 | `src/__tests__/tableUi.test.jsx` | 房主看到再來一局並可點擊 | 通過 |
| 整場結束後再來一局 | UI-17 | `src/__tests__/tableUi.test.jsx` | 非房主只看到等待提示與返回大廳 | 通過 |
| 整場結束後再來一局 | UI-17 | `src/__tests__/tableUi.test.jsx` | 整場結束時房主可再來一局 | 通過 |
| 整場結束後再來一局 | UI-17 | `src/__tests__/components.test.jsx` | 落敗的玩家看到勝者名字，不顯示慶祝符號 | 通過 |
| 整場結束後再來一局 | UI-17 | `src/__tests__/onlineRound.test.js` | 整場結束的紀錄所有人都看得到，不帶慶祝符號 | 通過 |
| 整場結束後再來一局 | UI-17 | `tests/lobby/roundtrip.ui.js` | 大廳帳號登入、兩人整場（桌機 1440＋手機 390）、伺服器權限、錯票與登出 | 通過（步驟 5b 再來一局） |
| 觸控尺寸與版面 | UI-18 | `tests/lobby/roundtrip.ui.js` | 大廳帳號登入、兩人整場（桌機 1440＋手機 390）、伺服器權限、錯票與登出 | 通過 |
| 手牌進場動畫 | UI-19 | `src/__tests__/cardMotion.test.js` | 進場轉角不超過 90°，不會露出鏡像牌面 | 通過 |
| 手牌進場動畫 | UI-19 | `src/__tests__/cardMotion.test.js` | 減少動態時不旋轉，只淡入 | 通過 |

- `tests/lobby/roundtrip.ui.js` 以本機 `wrangler dev` 跑大廳與情書 Worker：阿明用 1440×900、小花用 390×844，只用畫面操作打完整場。
- 手機只測 Chromium 模擬的 390×844，沒有實機。
