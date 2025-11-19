# 🔥 啟用 Firebase Anonymous Authentication（1 分鐘）

## ⚡ 這是唯一需要手動的步驟！

你的 Firebase 連線資訊已經正確配置，現在只需要**啟用一個開關**。

---

## 📍 步驟 1：打開設定頁面

**點擊下面這個連結：**

👉 **https://console.firebase.google.com/project/love-letter-84713/authentication/providers**

這會直接帶你到 Authentication 設定頁面。

---

## 📍 步驟 2：找到 Anonymous 選項

在 **Sign-in providers** 列表中，你會看到：

```
Sign-in providers
┌─────────────────────────────┐
│ Anonymous      [Disabled]   │  ← 找到這一行
│ Email/Password [Disabled]   │
│ Google         [Disabled]   │
└─────────────────────────────┘
```

**點擊 Anonymous 這一行**

---

## 📍 步驟 3：啟用開關

彈出視窗中：

1. 找到 **Enable** 開關
2. 切換到 **ON**（藍色/綠色）
3. 點擊 **Save** 儲存

```
┌─────────────────────────────┐
│ Anonymous                   │
│                             │
│ Enable  [●────] OFF → ON   │  ← 切換這個
│                             │
│ [Cancel]  [Save]           │  ← 點擊 Save
└─────────────────────────────┘
```

---

## ✅ 完成！驗證設定

1. **回到遊戲頁面**（http://localhost:5179/board-game-love-letter/）
2. **清除快取**（Ctrl + F5 或 Ctrl + Shift + R）
3. **點擊「快速開始（訪客）」**

### 成功訊息（Console）：
```
✅ Firebase initialized successfully
✅ Firebase Guest login successful: {uid: "...", displayName: "訪客_xxxx"}
📡 Rooms updated: []
```

### 失敗訊息（如果還是不行）：
```
❌ Firebase: Error (auth/configuration-not-found)
```

**如果還是失敗：**
- 等待 1-2 分鐘讓 Firebase 配置生效
- 確認在正確的專案中（love-letter-84713）
- 確認 Anonymous 開關是**綠色/藍色**（ON）
- 重新登入 Firebase Console 試試

---

## 🎯 為什麼只能手動？

Firebase CLI 和 API 都**不支援**自動啟用 Authentication 方法，這是 Firebase 的安全設計。

所以即使有連線資訊，也必須到 Console 手動啟用一次。

---

## 🆘 還是不行？

### 檢查清單：
- [ ] 已登入 Google 帳號（有 love-letter-84713 專案權限）
- [ ] Anonymous 開關已切換到 **ON**
- [ ] 點擊了 **Save** 儲存
- [ ] 已等待 1-2 分鐘
- [ ] 已清除瀏覽器快取（Ctrl + F5）

### 替代方案：
如果實在無法啟用，可以暫時使用**本地模式**：
- 遊戲仍可正常使用
- 只是沒有即時多人連線功能
- 可以查看和測試所有 UI

---

## 📸 視覺參考

### 設定前（Disabled）：
```
Anonymous  ⭕ Disabled  [設定]
```

### 設定後（Enabled）：
```
Anonymous  ✅ Enabled   [設定]
```

---

**準備好了嗎？點擊連結開始設定吧！**

👉 https://console.firebase.google.com/project/love-letter-84713/authentication/providers
