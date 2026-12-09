# room-lifecycle

## Purpose

房間的建立、加入、準備、開始與離開。客戶端經 WebSocket 送 `CREATE_ROOM`、`JOIN_ROOM`、`TOGGLE_READY`、`START_GAME`、`LEAVE_ROOM`、`REMATCH`，Durable Object `LoveHub`（`worker/loveServer.js`）以 `src/services/onlineRoom.js` 的純函式結算，房間存在 DO storage 的 `room:<roomId>`，玩家所在房間存在 `user:<uid>`。每次變更後推播 `TABLE` 給觀看該房的成員、推播 `LOBBY` 給所有已登入的連線。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

## Requirements

### Requirement: 開始遊戲條件

系統 SHALL 在全員準備後只讓房主開始遊戲，開始後不再接受加入或切換準備。

#### Scenario: 兩人開始遊戲（ROOM-1）

- **WHEN** 第二位玩家加入後，先由非房主開始、再由房主在對方準備前開始，最後對方準備後由房主開始
- **THEN** 前兩次分別回傳「只有房主可以開始遊戲」「所有玩家都必須準備」，第三次房間變成遊戲中；之後加入回傳「遊戲進行中，無法加入」

### Requirement: 人數下限

系統 SHALL 拒絕少於兩人的開局，並拒絕 2 到 4 人以外的房間人數設定。

#### Scenario: 一人開始（ROOM-2）

- **WHEN** 房內只有房主時開始遊戲；或建房時人數填 1、5、2.5 或非數字
- **THEN** 前者回傳「至少需要 2 名玩家」，後者回傳「玩家人數需為 2 到 4 人」

### Requirement: 加入限制

系統 SHALL 拒絕加入已滿、不存在或房間 ID 格式不符的房間；已在房內的玩家重複加入 SHALL 不改變房間。

#### Scenario: 加入已滿或不存在的房間（ROOM-3）

- **WHEN** 玩家加入已滿的房間、`room_nope`，或 `../x`
- **THEN** 依序回傳「房間已滿」「房間不存在」「房間不存在」

### Requirement: 建立房間

`CREATE_ROOM` SHALL 建立等待中的房間，`host`、`hostId` 都是建立者，建立者已入座並已準備；玩家名稱 SHALL 取自大廳票證，不採用客戶端送來的名字；房名空白 SHALL 被拒絕。

#### Scenario: 建立房間（ROOM-4）

- **WHEN** 已登入的玩家送出 `CREATE_ROOM`，並附上 `playerName: '冒名'`
- **THEN** 房間為等待中，`host`、`hostId` 皆為建立者，座位名稱是大廳暱稱；其他已登入玩家收到的大廳列表出現這間房

### Requirement: 房主交接

房主離開等待室後，系統 SHALL 把房主交給最早加入的玩家。

#### Scenario: 房主離開等待室（ROOM-6）

- **WHEN** 房主離開，房內還有較早與較晚加入的兩位玩家
- **THEN** `host` 與 `hostId` 都變成較早加入的玩家，他標為房主並已準備

### Requirement: 中途離開

玩家在牌局中離開時，系統 SHALL 把該玩家移出牌局；兩人局有人離開時 SHALL 由另一人贏得整場，房間變成已結束。

#### Scenario: 兩人局離開（ROOM-7）

- **WHEN** 兩人局開始後其中一人離開
- **THEN** 房間狀態變成 `finished`

### Requirement: 一次只坐一間房

玩家還坐在未結束的房間時，系統 SHALL 拒絕他建立或加入另一間房；離開或原房間結束後 SHALL 允許。

#### Scenario: 已在別的房間（ROOM-8）

- **WHEN** 坐在等待中房間的玩家建立新房或加入別間
- **THEN** 回傳「你已在其他房間中，請先離開」；原房間結束後加入別間成功，`user:<uid>` 改成新房間

### Requirement: 最後一人離開

最後一位玩家離開時，系統 SHALL 刪除 `room:<roomId>` 並清掉該玩家的 `user:<uid>`；非成員離開 SHALL 不改變房間。

#### Scenario: 房間清空（ROOM-9）

- **WHEN** 只有房主的房間，房主送出 `LEAVE_ROOM`
- **THEN** DO storage 不再有該房間與該玩家的所在房間

### Requirement: 只有成員能操作

非成員對房間切換準備或出牌時，系統 SHALL 回傳「你不在這個房間」；牌局尚未開始時出牌 SHALL 回傳「遊戲尚未開始」。

#### Scenario: 非成員操作（ROOM-10）

- **WHEN** 非成員切換準備或出牌；成員在等待中出牌
- **THEN** 前者回傳「你不在這個房間」，後者回傳「遊戲尚未開始」

### Requirement: 再來一局

整場結束後，房主送出 `REMATCH` 時系統 SHALL 以 `rematchData`（`src/services/onlineRoom.js`）把房間帶回等待中：清掉牌局，保留座位，只有房主是已準備；已經坐到別間未結束房間的玩家 SHALL NOT 保留座位。非房主 SHALL 收到「只有房主可以再來一局」；遊戲未結束 SHALL 收到「遊戲還沒結束」。

#### Scenario: 房主再來一局（ROOM-11）

- **WHEN** 兩人局結束後房主送出 `REMATCH`
- **THEN** 房間狀態回到 `waiting`，兩人仍在房內，對手要重新準備

#### Scenario: 不能再來一局（ROOM-12）

- **WHEN** 非房主送出 `REMATCH`，或遊戲還在進行時送出
- **THEN** 分別收到「只有房主可以再來一局」與「遊戲還沒結束」

## Evidence and limits

| 需求 | 條件 | 測試檔 | 測試名稱 | 狀態 |
|---|---|---|---|---|
| 開始遊戲條件 | ROOM-1 | `src/__tests__/onlineRoom.test.js` | requires host, 2+ players and everyone ready | 通過 |
| 開始遊戲條件 | ROOM-1 | `src/__tests__/onlineRoom.test.js` | rejects a full or started room | 通過 |
| 開始遊戲條件 | ROOM-1 | `src/__tests__/onlineRoom.test.js` | only lets members toggle while waiting | 通過 |
| 開始遊戲條件 | ROOM-1 | `worker/test/loveServer.test.js` | 規則錯誤回傳原因：非房主不能開始 | 通過 |
| 人數下限 | ROOM-2 | `src/__tests__/onlineRoom.test.js` | requires host, 2+ players and everyone ready | 通過 |
| 人數下限 | ROOM-2 | `src/__tests__/onlineRoom.test.js` | rejects player count %s | 通過 |
| 加入限制 | ROOM-3 | `src/__tests__/onlineRoom.test.js` | rejects a full or started room | 通過 |
| 加入限制 | ROOM-3 | `src/__tests__/onlineRoom.test.js` | seats a new player as not ready and is idempotent | 通過 |
| 加入限制 | ROOM-3 | `worker/test/loveServer.test.js` | 房間 ID 格式不符或不存在都回「房間不存在」 | 通過 |
| 建立房間 | ROOM-4 | `src/__tests__/onlineRoom.test.js` | creates a waiting room with the host seated and ready | 通過 |
| 建立房間 | ROOM-4 | `src/__tests__/onlineRoom.test.js` | rejects a blank room name and defaults a blank player name | 通過 |
| 建立房間 | ROOM-4 | `worker/test/loveServer.test.js` | 建房用大廳暱稱，不採用客戶端送來的名字；大廳列表即時更新 | 通過 |
| 房主交接 | ROOM-6 | `src/__tests__/onlineRoom.test.js` | hands host to the earliest remaining player | 通過 |
| 中途離開 | ROOM-7 | `src/__tests__/onlineRoom.test.js` | ends a 2-player game when one player leaves | 通過 |
| 一次只坐一間房 | ROOM-8 | `worker/test/loveServer.test.js` | 還坐在未結束的房間時不能建房或加入別間；離開或房間結束後可以 | 通過 |
| 一次只坐一間房 | ROOM-8 | `tests/lobby/roundtrip.ui.js` | 大廳帳號登入、兩人整場（桌機 1440＋手機 390）、伺服器權限、錯票與登出 | 通過（測試大廳） |
| 最後一人離開 | ROOM-9 | `worker/test/loveServer.test.js` | 最後一人離開時刪除房間並清掉所在房間 | 通過 |
| 最後一人離開 | ROOM-9 | `src/__tests__/onlineRoom.test.js` | returns null when the last player leaves and ignores non-members | 通過 |
| 只有成員能操作 | ROOM-10 | `src/__tests__/onlineRoom.test.js` | only lets members toggle while waiting | 通過 |
| 只有成員能操作 | ROOM-10 | `src/__tests__/onlineRoom.test.js` | rejects non-members and games that have not started | 通過 |
| 再來一局 | ROOM-11 | `src/__tests__/onlineRoom.test.js` | 房主把已結束的房間帶回等待中，保留座位且只有房主準備 | 通過 |
| 再來一局 | ROOM-11 | `src/__tests__/onlineRoom.test.js` | 已坐到別間的玩家不保留座位 | 通過 |
| 再來一局 | ROOM-11 | `worker/test/loveServer.test.js` | 再來一局：房主把結束的房間帶回等待中；已坐到別間的玩家不保留 | 通過 |
| 再來一局 | ROOM-11 | `tests/lobby/roundtrip.ui.js` | 大廳帳號登入、兩人整場（桌機 1440＋手機 390）、伺服器權限、錯票與登出 | 通過（測試大廳） |
| 再來一局 | ROOM-12 | `src/__tests__/onlineRoom.test.js` | 非房主、非成員或未結束的房間不能再來一局 | 通過 |
| 再來一局 | ROOM-12 | `worker/test/loveServer.test.js` | 再來一局：房主把結束的房間帶回等待中；已坐到別間的玩家不保留 | 通過 |

- 「通過」為本次 `npx vitest run` 的結果（31 個測試檔、520 個測試全數通過）；roundtrip 為本機對測試大廳跑的結果（1 passed，1.2 分鐘）。
- ROOM-5（只寫 `host` 的舊房間）已撤銷：房間只能經 `CREATE_ROOM` 建立，`createRoomData` 一定同時寫 `host` 與 `hostId`。`hostOf` 仍以 `host ?? hostId` 判斷房主。
- 三人以上的局輪到者離開後換下一位，見 PLAY-21。
- 同時加入（CONC-1）沒有測試；斷線不會讓玩家離開房間，只在畫面標示離線（SEC-6）。
