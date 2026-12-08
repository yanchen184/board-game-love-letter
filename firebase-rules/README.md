# Firebase 全拒規則

5 個 Firebase 專案的 RTDB 與 2 個專案的 Firestore 改成全拒（`.read/.write: false`、`allow read, write: if false`）。
資料流：本資料夾規則 → `firebase deploy` → 各專案線上規則。

| 專案 | RTDB | Firestore | 正式站依賴（2026-12-08 查） |
|---|---|---|---|
| love-letter-84713 | 全拒 | 未啟用 | love.yanchen.app 走 Cloudflare Worker，bundle 無 Firebase |
| the-vale-of-eternity | 全拒 | 全拒 | vale.yanchen.app 走 Cloudflare Worker，bundle 無 Firebase 端點 |
| game-hub-d2bbf | 全拒 | 全拒 | 只用 Auth（blackjack Worker 驗 ID token）；pixel-badminton／pixel-squash bundle 無 Firebase |
| sea-salt-5fb51 | 全拒 | 不動 | salt.yanchen.app 只打 Firestore |
| choicelight-99618 | 全拒 | 不動 | chess.yanchen.app 走 Cloudflare Worker，bundle 無 Firebase |

部署前的線上規則備份在 `../firebase-rules-backup/<project>/`。

## 驗證與部署

1. emulator 測試（需 Java 21）：`npm run test:rules`
2. 部署 RTDB：`cd firebase-rules && firebase deploy --only database --project <project>`
3. 部署 Firestore（只有 the-vale-of-eternity、game-hub-d2bbf）：`cd firebase-rules && firebase deploy --only firestore:rules --project <project>`
4. 回滾：把 `../firebase-rules-backup/<project>/` 的檔案複製到本資料夾後重跑步驟 2／3。
