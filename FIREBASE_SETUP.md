# Firebase 設定指南

## 🔥 Firebase Console 設定步驟

### 1️⃣ 啟用 Firebase Authentication (必須！)

1. 前往 Firebase Console: https://console.firebase.google.com/
2. 選擇你的專案: `love-letter-84713`
3. 在左側選單點擊 **Authentication**
4. 點擊 **Get Started** (如果是第一次使用)
5. 切換到 **Sign-in method** 分頁
6. 找到 **Anonymous** 選項
7. 點擊 **Anonymous** 進入設定
8. **啟用** 匿名登入開關
9. 點擊 **Save** 儲存

**截圖說明：**
```
Authentication > Sign-in method
┌────────────────────────────────────┐
│ Sign-in providers                  │
├────────────────────────────────────┤
│ ✅ Anonymous         [Enabled]     │  ← 確保這裡是 Enabled
│ ○  Email/Password   [Disabled]    │
│ ○  Google           [Disabled]    │
└────────────────────────────────────┘
```

---

### 2️⃣ 設定 Realtime Database 安全規則

1. 在 Firebase Console 左側選單點擊 **Realtime Database**
2. 點擊 **Get Started** 建立資料庫
3. 選擇資料庫位置: **asia-southeast1** (新加坡)
4. 選擇安全規則模式: **鎖定模式** (Locked mode) - 我們稍後會自訂規則
5. 點擊 **Enable** 啟用資料庫

**設定安全規則：**

1. 切換到 **Rules** 分頁
2. 將以下規則貼上:

```json
{
  "rules": {
    ".read": "auth != null",
    ".write": "auth != null",
    "rooms": {
      "$roomId": {
        ".read": "auth != null",
        ".write": "auth != null",
        "players": {
          "$playerId": {
            ".write": "$playerId === auth.uid || data.child('host').val() === auth.uid"
          }
        },
        "gameState": {
          ".write": "root.child('rooms').child($roomId).child('host').val() === auth.uid ||
                     root.child('rooms').child($roomId).child('players').child(auth.uid).exists()"
        }
      }
    }
  }
}
```

3. 點擊 **Publish** 發布規則

**規則說明：**
- 所有讀寫都需要認證 (即使是匿名用戶)
- 玩家只能修改自己的資料
- 房主可以修改房間的遊戲狀態
- 只有房間內的玩家可以更新遊戲狀態

---

### 3️⃣ 檢查資料庫 URL

確認你的資料庫 URL 是：
```
https://love-letter-84713-default-rtdb.asia-southeast1.firebasedatabase.app
```

這個 URL 已經在 `src/config/firebase.js` 中正確配置。

---

## ✅ 設定完成檢查清單

- [ ] Authentication > Anonymous 已啟用
- [ ] Realtime Database 已創建
- [ ] Realtime Database 規則已設定
- [ ] 資料庫區域為 asia-southeast1

---

## 🧪 測試連線

設定完成後，重新整理網頁並嘗試登入：

1. 開啟 http://localhost:5176/board-game-love-letter/
2. 點擊「快速開始（訪客）」
3. 檢查瀏覽器 Console：
   - ✅ 應該看到: `✅ Guest login successful`
   - ✅ 應該看到: `✅ Room created successfully`

---

## 🐛 常見問題

### Q1: 還是出現 `auth/configuration-not-found` 錯誤

**解決方案：**
1. 確認 Anonymous 登入已啟用並儲存
2. 清除瀏覽器快取並重新整理
3. 等待 1-2 分鐘讓 Firebase 配置生效

### Q2: 出現 `permission-denied` 錯誤

**解決方案：**
1. 檢查 Realtime Database 規則是否正確設定
2. 確認規則已發布 (Publish)
3. 檢查使用者是否已成功登入 (auth != null)

### Q3: 無法寫入資料到 Realtime Database

**解決方案：**
1. 檢查規則中的 `.write` 權限
2. 確認使用者已通過認證
3. 查看 Firebase Console > Realtime Database > Data 確認資料結構

---

## 📚 更多資源

- [Firebase Authentication 文檔](https://firebase.google.com/docs/auth)
- [Realtime Database 安全規則](https://firebase.google.com/docs/database/security)
- [Firebase Console](https://console.firebase.google.com/)

---

## 🆘 需要幫助？

如果設定過程中遇到問題：

1. 檢查 Firebase Console 中的配置
2. 查看瀏覽器 Console 的錯誤訊息
3. 確認 Firebase SDK 版本是否最新
