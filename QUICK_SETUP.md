# 🚀 Firebase 快速設定（3 分鐘完成）

## ⚡ 方法一：自動化部署（推薦）

### 步驟 1：安裝 Firebase CLI
```bash
npm install -g firebase-tools
```

### 步驟 2：登入 Firebase
```bash
firebase login
```
會打開瀏覽器，使用你的 Google 帳號登入。

### 步驟 3：部署資料庫規則
```bash
firebase deploy --only database
```

### 步驟 4：啟用 Anonymous Authentication（⚠️ 必須手動）
**這是唯一需要手動的步驟**（Firebase CLI 不支援自動啟用）

1. 打開 https://console.firebase.google.com/project/love-letter-84713/authentication/providers
2. 找到 **Anonymous** 選項
3. 點擊進入，切換開關到**啟用**
4. 點擊**儲存**

✅ **完成！** 重新整理網頁即可使用即時連線功能。

---

## 🖱️ 方法二：純手動設定（5 分鐘）

### 1. 啟用 Anonymous Authentication
1. 前往 https://console.firebase.google.com/project/love-letter-84713/authentication/providers
2. 點擊 **Anonymous**
3. **啟用**開關 → **儲存**

### 2. 設定 Realtime Database
1. 前往 https://console.firebase.google.com/project/love-letter-84713/database
2. 如果資料庫不存在，點擊**建立資料庫**
3. 選擇位置：**asia-southeast1**
4. 安全規則：選擇**鎖定模式**

### 3. 設定資料庫規則
1. 切換到 **Rules** 分頁
2. 複製以下規則並貼上：

```json
{
  "rules": {
    ".read": "auth != null",
    ".write": "auth != null",
    "rooms": {
      "$roomId": {
        ".read": "auth != null",
        ".write": "auth != null",
        ".validate": "newData.hasChildren(['name', 'host', 'status', 'createdAt'])",
        "players": {
          "$playerId": {
            ".write": "$playerId === auth.uid || data.parent().parent().child('host').val() === auth.uid",
            ".validate": "newData.hasChildren(['id', 'name', 'isOnline'])"
          }
        },
        "gameState": {
          ".write": "root.child('rooms').child($roomId).child('host').val() === auth.uid || root.child('rooms').child($roomId).child('players').child(auth.uid).exists()"
        }
      }
    }
  }
}
```

3. 點擊 **Publish** 發布規則

✅ **完成！**

---

## 🔍 驗證設定是否成功

設定完成後：

1. **清除瀏覽器快取**（Ctrl + Shift + Delete 或 Ctrl + F5）
2. **重新載入頁面**
3. **點擊「快速開始（訪客）」**
4. **檢查 Console**：

✅ 成功訊息：
```
✅ Firebase initialized successfully
✅ Firebase Guest login successful
📡 Rooms updated
```

❌ 如果還是看到錯誤：
```
auth/configuration-not-found  → Anonymous Auth 未啟用
permission-denied            → Database 規則未設定
```

---

## 📦 可用的 Firebase CLI 指令

```bash
# 登入 Firebase
firebase login

# 查看當前專案
firebase projects:list

# 部署資料庫規則
firebase deploy --only database

# 部署 Hosting（GitHub Pages）
firebase deploy --only hosting

# 部署所有設定
firebase deploy

# 登出
firebase logout
```

---

## 🆘 常見問題

### Q: 執行 `firebase deploy` 出現權限錯誤
**解決：**
1. 確認已用正確的 Google 帳號登入
2. 確認該帳號有 `love-letter-84713` 專案的權限
3. 重新登入：`firebase logout` → `firebase login`

### Q: 無法安裝 firebase-tools
**解決：**
```bash
# Windows (以管理員身份執行)
npm install -g firebase-tools --force

# Mac/Linux
sudo npm install -g firebase-tools
```

### Q: Anonymous Auth 已啟用，但還是顯示未設定
**解決：**
1. 清除瀏覽器快取（Ctrl + Shift + Delete）
2. 等待 1-2 分鐘讓 Firebase 配置生效
3. 確認在正確的 Firebase 專案中啟用

---

## ⏱️ 預計時間

| 方法 | 時間 | 難度 |
|------|------|------|
| 自動化部署 | 3 分鐘 | ⭐ 簡單 |
| 純手動設定 | 5 分鐘 | ⭐⭐ 中等 |

---

## 🎯 下一步

設定完成後，你將擁有：

✅ 真正的即時多人連線遊戲
✅ 玩家即時加入/離開通知
✅ 房間列表即時更新
✅ 遊戲狀態即時同步
✅ 斷線自動處理

**準備好了嗎？選擇一個方法開始設定吧！** 🚀
