# Love Letter 遊戲 - 啟動指南

## 專案資訊
- **專案名稱**: Love Letter Card Game
- **技術棧**: React + Vite + Tailwind CSS + GSAP + Firebase
- **開發伺服器**: Vite
- **當前版本**: 2.0.0 (Firebase 即時連線版)

## 環境要求
- Node.js 16.0 或更高版本
- npm 或 yarn 套件管理器
- Firebase 專案（已配置）

## ⚠️ 重要：Firebase 設定 (必須完成！)

在啟動專案之前，你**必須**先完成 Firebase Console 的設定，否則會遇到 `auth/configuration-not-found` 錯誤。

### 🔥 Firebase 設定步驟（5 分鐘）

1. **前往 Firebase Console**: https://console.firebase.google.com/
2. **選擇專案**: `love-letter-84713`
3. **啟用 Authentication**:
   - 左側選單 → Authentication → Get Started
   - Sign-in method 分頁 → 啟用 **Anonymous** → Save
4. **設定 Realtime Database**:
   - 左側選單 → Realtime Database → Get Started
   - 選擇區域: **asia-southeast1** (新加坡)
   - 安全規則: 使用專案中的 `database.rules.json` 檔案
5. **發布規則**:
   - Rules 分頁 → 貼上規則 → Publish

📖 **詳細圖文教學**: 請查看 [FIREBASE_SETUP.md](./FIREBASE_SETUP.md)

✅ **設定完成檢查清單**:
- [ ] Authentication > Anonymous 已啟用
- [ ] Realtime Database 已創建
- [ ] Database 規則已設定並發布

---

## 快速啟動

### 1. 安裝依賴
```bash
npm install
```

### 2. 啟動開發伺服器
```bash
npm run dev
```

開發伺服器將會自動尋找可用的端口（通常是 5173, 5174, 5175...）

成功啟動後，您會看到類似以下訊息：
```
VITE v5.4.21  ready in xxx ms

➜  Local:   http://localhost:5176/
➜  Network: use --host to expose
```

在瀏覽器中打開顯示的 URL（例如 http://localhost:5176/）即可查看應用程式。

### 3. 其他可用指令

#### 執行測試

**單元測試（Vitest）**
```bash
npm run test          # 執行測試（監聽模式）
npm run test:ui       # 開啟測試 UI 介面
npm run test:coverage # 產生測試覆蓋率報告
```

**E2E 自動化測試（Playwright）**
```bash
npm run test:e2e         # 執行所有 E2E 測試
npm run test:e2e:ui      # UI 模式（推薦 - 可視覺化看到測試過程）
npm run test:e2e:headed  # 有頭模式（看到真實瀏覽器操作）
npm run test:e2e:report  # 查看測試報告
npm run test:e2e:codegen # 錄製測試操作（自動生成測試程式碼）
```

**測試覆蓋項目**
✅ 遊戲頁面載入和認證系統
✅ 登入/註冊表單互動
✅ 表單驗證和錯誤處理
✅ 響應式佈局（手機、平板、桌面）
✅ 無障礙性測試
✅ 效能測試（頁面載入時間）
✅ 邊界情況測試

#### 程式碼檢查
```bash
npm run lint          # 檢查程式碼品質
npm run lint:fix      # 自動修復可修復的問題
```

#### 建置生產版本
```bash
npm run build         # 建置專案
npm run preview       # 預覽建置結果
```

## 專案結構
```
board-game-love-letter/
├── src/
│   ├── components/        # React 元件
│   │   ├── auth/         # 認證相關元件
│   │   ├── game/         # 遊戲元件
│   │   └── lobby/        # 大廳元件
│   │       ├── GameLobby.jsx         # 原始版本（本地）
│   │       └── GameLobbyFirebase.jsx # Firebase 即時連線版
│   ├── config/           # 配置檔案
│   │   └── firebase.js   # Firebase 配置與初始化
│   ├── services/         # 服務層
│   │   ├── AuthService.js     # Firebase 認證服務
│   │   └── FirebaseService.js # Firebase 資料庫服務
│   ├── game/             # 遊戲邏輯
│   │   ├── Card.js       # 卡牌類別
│   │   ├── Deck.js       # 牌堆類別
│   │   ├── Player.js     # 玩家類別
│   │   ├── GameState.js  # 遊戲狀態管理
│   │   ├── cardEffects.js # 卡牌效果
│   │   ├── rules.js      # 遊戲規則
│   │   └── constants.js  # 常數定義
│   ├── styles/           # 樣式檔案
│   │   ├── index.css     # 全局樣式（含 Tailwind）
│   │   └── theme.css     # 主題配置
│   ├── utils/            # 工具函數
│   ├── __tests__/        # 測試檔案
│   ├── App.jsx           # 主應用元件
│   └── main.jsx          # 入口檔案
├── e2e/                  # E2E 測試
├── index.html            # HTML 入口
├── package.json          # 專案配置
├── database.rules.json   # Firebase 資料庫安全規則
├── FIREBASE_SETUP.md     # Firebase 設定詳細教學
├── vite.config.js        # Vite 配置
├── vitest.config.js      # Vitest 配置
├── playwright.config.js  # Playwright 配置
├── tailwind.config.js    # Tailwind 配置
└── postcss.config.js     # PostCSS 配置
```

## 開發注意事項

### 熱更新
Vite 提供快速的熱模組替換（HMR），當您修改檔案時，瀏覽器會自動更新，無需手動重新整理。

### 樣式開發
- 專案使用 **Tailwind CSS** 作為主要樣式方案
- 自訂主題配置位於 `tailwind.config.js`
- 全局樣式和 CSS 變數位於 `src/styles/theme.css`

### 動畫
- 使用 **GSAP** 進行複雜動畫
- 簡單動畫可使用 Tailwind 的動畫工具類別

### 測試
- 專案使用 **Vitest** 和 **React Testing Library**
- 測試檔案放在 `src/__tests__/` 或與元件同層的 `*.test.jsx` 檔案
- 目標測試覆蓋率：遊戲邏輯 > 80%，UI 元件 > 60%

## 常見問題

### 🔥 Firebase 相關問題

#### Q: 出現 `auth/configuration-not-found` 錯誤
**解決方案**:
1. 確認 Firebase Console 中的 Anonymous Authentication 已啟用
2. 等待 1-2 分鐘讓配置生效
3. 清除瀏覽器快取並重新整理
4. 查看 [FIREBASE_SETUP.md](./FIREBASE_SETUP.md) 詳細步驟

#### Q: 出現 `permission-denied` 錯誤
**解決方案**:
1. 檢查 Realtime Database 規則是否正確設定
2. 確認規則已經發布 (Publish)
3. 確認使用者已成功登入
4. 使用專案提供的 `database.rules.json` 規則

#### Q: 無法創建或加入房間
**解決方案**:
1. 打開瀏覽器 Console 檢查錯誤訊息
2. 確認 Firebase Realtime Database 已啟用
3. 檢查網路連線
4. 驗證 Firebase 專案 ID 是否正確

### 💻 開發相關問題

### 端口已被佔用
如果預設端口被佔用，Vite 會自動尋找下一個可用端口。您也可以手動指定端口：
```bash
npm run dev -- --port 3000
```

### 依賴安裝失敗
清除快取並重新安裝：
```bash
rm -rf node_modules package-lock.json
npm install
```

### 樣式沒有生效
確認已正確安裝 Tailwind CSS：
```bash
npm list tailwindcss
```

## 參考文檔

### 框架與工具
- [Vite 官方文檔](https://vitejs.dev/)
- [React 官方文檔](https://react.dev/)
- [Tailwind CSS 文檔](https://tailwindcss.com/)
- [GSAP 文檔](https://greensock.com/docs/)
- [Vitest 文檔](https://vitest.dev/)
- [Playwright 文檔](https://playwright.dev/)

### Firebase
- [Firebase 官方文檔](https://firebase.google.com/docs)
- [Firebase Authentication](https://firebase.google.com/docs/auth)
- [Firebase Realtime Database](https://firebase.google.com/docs/database)
- [Firebase Console](https://console.firebase.google.com/)

## 專案文檔
- `START.md` - 本檔案，啟動指南
- `FIREBASE_SETUP.md` - **Firebase 設定詳細教學（重要！）**
- `database.rules.json` - Firebase 資料庫安全規則
- `PLANNING.md` - 專案架構和設計決策
- `INITIAL.md` - 功能需求和技術規格
- `TASK.md` - 任務追蹤清單
- `CLAUDE.md` - AI 開發指南

---

**開發伺服器已啟動並運行在 http://localhost:5176/**

Happy Coding! 🎮✨
