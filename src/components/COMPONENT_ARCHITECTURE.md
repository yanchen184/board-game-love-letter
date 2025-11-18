# Love Letter 組件架構設計

## 組件層級結構

```
App.jsx
├── AuthProvider (Context)
├── GameProvider (Context)
├── Router
│   ├── PublicRoute
│   │   ├── LoginPage
│   │   ├── RegisterPage
│   │   └── LandingPage
│   └── PrivateRoute
│       ├── GameLobby
│       │   ├── RoomList
│       │   ├── CreateRoomModal
│       │   ├── PlayerProfile
│       │   └── QuickMatchButton
│       ├── GameRoom
│       │   ├── GameBoard
│       │   │   ├── DeckArea
│       │   │   ├── DiscardPile
│       │   │   └── RoundIndicator
│       │   ├── PlayerArea (x4)
│       │   │   ├── PlayerAvatar
│       │   │   ├── CardHolder
│       │   │   ├── TokenDisplay
│       │   │   └── StatusIndicator
│       │   ├── CardComponent
│       │   │   ├── CardFront
│       │   │   ├── CardBack
│       │   │   └── CardAnimation
│       │   ├── GameControls
│       │   │   ├── ActionButton
│       │   │   ├── TargetSelector
│       │   │   └── GuessPanel
│       │   └── GameChat
│       │       ├── MessageList
│       │       └── MessageInput
│       └── GameResult
│           ├── WinnerDisplay
│           ├── ScoreBoard
│           └── RematchButton
```

## 核心組件設計

### 1. Context Providers

```jsx
// AuthProvider - 管理用戶認證狀態
export const AuthContext = {
  user: null,
  login: async (credentials) => {},
  logout: async () => {},
  register: async (userData) => {},
}

// GameProvider - 管理遊戲狀態
export const GameContext = {
  gameState: {
    roomId: null,
    players: [],
    currentPlayer: null,
    deck: [],
    discardPile: [],
    round: 1,
    gamePhase: 'waiting', // waiting, playing, ended
  },
  actions: {
    createRoom: async () => {},
    joinRoom: async (roomId) => {},
    playCard: async (card, target) => {},
    leaveRoom: async () => {},
  }
}

// SocketProvider - 管理 WebSocket 連接
export const SocketContext = {
  socket: null,
  connected: false,
  emit: (event, data) => {},
  on: (event, handler) => {},
}
```

### 2. 可複用組件

```jsx
// Button 組件
<Button
  variant="primary|secondary|danger|ghost"
  size="small|medium|large"
  loading={false}
  disabled={false}
  icon={<Icon />}
  onClick={() => {}}
>
  按鈕文字
</Button>

// Card 容器組件
<Card
  elevated={true}
  bordered={false}
  className=""
>
  內容
</Card>

// Modal 組件
<Modal
  isOpen={false}
  onClose={() => {}}
  title="標題"
  size="small|medium|large"
>
  內容
</Modal>

// Avatar 組件
<Avatar
  src=""
  name="玩家名稱"
  size="small|medium|large"
  status="online|offline|playing"
  showBadge={true}
/>

// Loading 組件
<Loading
  type="spinner|dots|cards"
  text="載入中..."
  fullScreen={false}
/>

// Tooltip 組件
<Tooltip
  content="提示內容"
  position="top|bottom|left|right"
  delay={300}
>
  <button>懸浮我</button>
</Tooltip>

// AnimatedNumber 組件
<AnimatedNumber
  value={100}
  duration={1000}
  format={(n) => `${n} 分`}
/>
```

### 3. 遊戲專用組件

```jsx
// RoomCard 組件 - 房間列表項目
<RoomCard
  room={{
    id: 'room-123',
    name: '新手房',
    players: [1, 2, 3],
    maxPlayers: 4,
    status: 'waiting',
  }}
  onJoin={() => {}}
/>

// PlayerSlot 組件 - 玩家位置
<PlayerSlot
  player={{
    id: 'player-1',
    name: '玩家1',
    avatar: '/avatar.jpg',
    tokens: 3,
    cardCount: 2,
    isActive: true,
  }}
  position="top|bottom|left|right"
  isCurrentPlayer={false}
  isTurn={false}
  onSelect={() => {}}
/>

// CardHand 組件 - 手牌管理
<CardHand
  cards={[1, 5]}
  selectedCard={null}
  onCardSelect={(card) => {}}
  onCardPlay={(card) => {}}
  disabled={false}
/>

// GameLog 組件 - 遊戲紀錄
<GameLog
  entries={[
    {
      type: 'play',
      player: '玩家1',
      card: 'Guard',
      target: '玩家2',
      result: 'miss',
      timestamp: Date.now(),
    }
  ]}
  maxEntries={50}
  autoScroll={true}
/>

// Timer 組件 - 回合計時器
<Timer
  duration={30}
  onTimeout={() => {}}
  paused={false}
  warning={5}
/>
```

## 組件通訊模式

### 1. Props Drilling 避免策略
- 使用 Context API 管理全局狀態
- 使用組合模式傳遞組件而非 props
- 使用自定義 hooks 封裝邏輯

### 2. 事件處理
- 遊戲動作通過 GameContext 統一處理
- WebSocket 事件通過 SocketContext 管理
- UI 事件使用標準 React 事件處理

### 3. 狀態管理層級
- 全局狀態：用戶認證、遊戲房間、Socket 連接
- 組件狀態：UI 狀態、表單數據、動畫狀態
- 派生狀態：使用 useMemo 計算衍生數據

## 性能優化策略

1. **代碼分割**
   - 使用 React.lazy() 懶加載路由組件
   - 動態導入大型依賴（如 GSAP）

2. **渲染優化**
   - 使用 React.memo() 包裝純展示組件
   - 使用 useMemo/useCallback 優化重渲染
   - 虛擬列表處理大量數據

3. **資源優化**
   - 圖片懶加載
   - 預載入關鍵資源
   - 使用 WebP 格式圖片

4. **動畫優化**
   - 使用 CSS transform 而非 position
   - 使用 will-change 提示瀏覽器
   - 降低動畫在移動設備的複雜度