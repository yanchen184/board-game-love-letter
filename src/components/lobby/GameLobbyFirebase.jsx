import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import gsap from 'gsap';
import firebaseService from '../../services/FirebaseService';
import authService from '../../services/AuthService';
import RoomCard from './RoomCard';
import CreateRoomModal from './CreateRoomModal';
import PlayerStats from './PlayerStats';

const GameLobby = ({ playerName, onJoinGame, onLogout }) => {
  const [rooms, setRooms] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [firebaseError, setFirebaseError] = useState(null);

  useEffect(() => {
    // 獲取當前用戶
    const user = authService.getCurrentUser();
    setCurrentUser(user);

    // 如果沒有用戶（Firebase 未設定），顯示提示
    if (!user) {
      console.warn('⚠️ Firebase not configured, running in demo mode');
      setFirebaseError('Firebase 未設定，目前為展示模式。請按照 FIREBASE_SETUP.md 完成設定以啟用即時連線功能。');
      setLoading(false);
      return;
    }

    // 監聽房間列表變化
    let unsubscribe;
    try {
      unsubscribe = firebaseService.onRoomsChange((updatedRooms) => {
        console.log('📡 Rooms updated:', updatedRooms);
        setRooms(updatedRooms);
        setLoading(false);
        setFirebaseError(null);
      });
    } catch (error) {
      console.error('❌ Failed to listen to rooms:', error);
      setFirebaseError('無法連接到 Firebase。請檢查網路連線或 Firebase 設定。');
      setLoading(false);
    }

    // 大廳進入動畫
    const tl = gsap.timeline();
    tl.from('.lobby-header', {
      y: -100,
      opacity: 0,
      duration: 0.8,
      ease: 'power3.out',
    })
    .from('.room-card', {
      scale: 0,
      opacity: 0,
      duration: 0.5,
      stagger: 0.1,
      ease: 'back.out(1.7)',
    }, '-=0.4')
    .from('.lobby-sidebar', {
      x: 100,
      opacity: 0,
      duration: 0.6,
      ease: 'power3.out',
    }, '-=0.3');

    // 清理函數
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  // 創建房間
  const handleCreateRoom = async (roomData) => {
    try {
      const roomId = `room_${Date.now()}`;
      const newRoom = {
        name: roomData.name,
        maxPlayers: roomData.maxPlayers || 4,
        players: {
          [currentUser.uid]: {
            id: currentUser.uid,
            name: playerName || currentUser.displayName,
            isHost: true,
            isReady: true,
            isOnline: true
          }
        },
        host: currentUser.uid,
        hostName: playerName || currentUser.displayName,
        status: 'waiting',
        settings: {
          isPrivate: roomData.isPrivate || false,
          password: roomData.password || null,
        }
      };

      await firebaseService.createRoom(roomId, newRoom);
      console.log('✅ Room created successfully:', roomId);
      setShowCreateModal(false);

      // 自動加入剛創建的房間
      onJoinGame(roomId);
    } catch (error) {
      console.error('❌ Failed to create room:', error);
      alert('創建房間失敗，請稍後再試');
    }
  };

  // 加入房間
  const handleJoinRoom = async (roomId) => {
    try {
      const room = await firebaseService.getRoom(roomId);

      if (!room) {
        alert('房間不存在');
        return;
      }

      const playerCount = room.players ? Object.keys(room.players).length : 0;

      if (playerCount >= room.maxPlayers) {
        alert('房間已滿');
        return;
      }

      if (room.status === 'playing') {
        alert('遊戲進行中，無法加入');
        return;
      }

      // 加入房間
      await firebaseService.joinRoom(roomId, {
        id: currentUser.uid,
        name: playerName || currentUser.displayName,
        isHost: false,
        isReady: false,
      });

      console.log('✅ Joined room successfully:', roomId);
      onJoinGame(roomId);
    } catch (error) {
      console.error('❌ Failed to join room:', error);
      alert('加入房間失敗，請稍後再試');
    }
  };

  // 登出
  const handleLogout = async () => {
    try {
      await authService.signOut();
      firebaseService.removeAllListeners();
      onLogout();
    } catch (error) {
      console.error('❌ Logout failed:', error);
    }
  };

  // 過濾房間
  const filteredRooms = rooms.filter(room => {
    if (filterStatus === 'all') return true;
    return room.status === filterStatus;
  });

  // 計算各狀態房間數量
  const waitingCount = rooms.filter(r => r.status === 'waiting').length;
  const playingCount = rooms.filter(r => r.status === 'playing').length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-royal-cream to-parchment">
      {/* 背景裝飾 */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-20 left-10 w-64 h-64 bg-primary-200 rounded-full filter blur-3xl opacity-20 animate-float" />
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-royal-purple rounded-full filter blur-3xl opacity-20 animate-float" style={{ animationDelay: '2s' }} />
      </div>

      {/* 頂部導航欄 */}
      <header className="lobby-header bg-white/80 backdrop-blur-lg shadow-lg sticky top-0 z-40">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <h1 className="font-display text-3xl text-royal-purple">情書</h1>
              <span className="text-ink/60 font-japanese">Love Letter</span>
            </div>

            <nav className="flex items-center space-x-6">
              <div className="flex items-center space-x-3 ml-6 pl-6 border-l border-royal-gold/30">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-400 to-royal-purple flex items-center justify-center text-white font-display text-lg">
                  {(playerName || 'G')[0].toUpperCase()}
                </div>
                <span className="font-body text-ink">{playerName}</span>
                <button
                  onClick={handleLogout}
                  className="ml-4 px-4 py-2 text-sm font-body text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-all"
                >
                  登出
                </button>
              </div>
            </nav>
          </div>
        </div>
      </header>

      {/* Firebase 錯誤提示橫幅 */}
      {firebaseError && (
        <div className="container mx-auto px-6 pt-6">
          <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-lg shadow-md">
            <div className="flex items-start">
              <div className="flex-shrink-0">
                <svg className="h-6 w-6 text-yellow-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div className="ml-3 flex-1">
                <p className="text-sm font-medium text-yellow-800">
                  ⚠️ 展示模式
                </p>
                <p className="mt-1 text-sm text-yellow-700">
                  {firebaseError}
                </p>
                <div className="mt-2">
                  <a
                    href="https://github.com/yanchen184/board-game-love-letter/blob/main/FIREBASE_SETUP.md"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-medium text-yellow-800 hover:text-yellow-900 underline"
                  >
                    📖 查看設定教學 →
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 主要內容區 */}
      <div className="container mx-auto px-6 py-8">
        <div className="flex gap-8">
          {/* 左側房間列表 */}
          <div className="flex-1">
            {/* 過濾器和操作欄 */}
            <div className="bg-white/60 backdrop-blur rounded-2xl p-6 mb-6 shadow-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <h2 className="font-display text-2xl text-ink">遊戲房間</h2>
                  <div className="flex bg-royal-cream rounded-lg p-1">
                    <button
                      onClick={() => setFilterStatus('all')}
                      className={`px-4 py-2 rounded-md font-body text-sm transition-all ${
                        filterStatus === 'all' ? 'bg-royal-purple text-white shadow-md' : 'text-ink/70 hover:text-ink'
                      }`}
                    >
                      全部 ({rooms.length})
                    </button>
                    <button
                      onClick={() => setFilterStatus('waiting')}
                      className={`px-4 py-2 rounded-md font-body text-sm transition-all ${
                        filterStatus === 'waiting' ? 'bg-royal-purple text-white shadow-md' : 'text-ink/70 hover:text-ink'
                      }`}
                    >
                      等待中 ({waitingCount})
                    </button>
                    <button
                      onClick={() => setFilterStatus('playing')}
                      className={`px-4 py-2 rounded-md font-body text-sm transition-all ${
                        filterStatus === 'playing' ? 'bg-royal-purple text-white shadow-md' : 'text-ink/70 hover:text-ink'
                      }`}
                    >
                      進行中 ({playingCount})
                    </button>
                  </div>
                </div>

                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setShowCreateModal(true)}
                  className="px-6 py-3 bg-gradient-to-r from-primary-500 to-royal-purple text-white font-display rounded-lg shadow-lg hover:shadow-xl transition-all"
                >
                  創建房間
                </motion.button>
              </div>
            </div>

            {/* 房間列表 */}
            {loading ? (
              <div className="flex justify-center items-center py-20">
                <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-royal-purple"></div>
              </div>
            ) : filteredRooms.length === 0 ? (
              <div className="bg-white/60 backdrop-blur rounded-2xl p-12 text-center shadow-card">
                <div className="text-6xl mb-4">🎴</div>
                <h3 className="font-display text-2xl text-ink mb-2">暫無房間</h3>
                <p className="font-body text-ink/60 mb-6">
                  {filterStatus === 'all' ? '目前還沒有任何房間，創建一個開始遊戲吧！' : `目前沒有${filterStatus === 'waiting' ? '等待中' : '進行中'}的房間`}
                </p>
                {filterStatus === 'all' && (
                  <button
                    onClick={() => setShowCreateModal(true)}
                    className="px-6 py-3 bg-gradient-to-r from-primary-500 to-royal-purple text-white font-display rounded-lg shadow-lg hover:shadow-xl transition-all"
                  >
                    創建第一個房間
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredRooms.map((room) => {
                  const playerCount = room.players ? Object.keys(room.players).length : 0;
                  return (
                    <motion.div
                      key={room.id}
                      className="room-card"
                      whileHover={{ y: -5 }}
                    >
                      <RoomCard
                        room={{
                          ...room,
                          players: playerCount,
                        }}
                        onJoin={() => handleJoinRoom(room.id)}
                      />
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 右側玩家資訊 */}
          <div className="lobby-sidebar w-80">
            <PlayerStats playerName={playerName} />
          </div>
        </div>
      </div>

      {/* 創建房間模態框 */}
      <AnimatePresence>
        {showCreateModal && (
          <CreateRoomModal
            onClose={() => setShowCreateModal(false)}
            onCreate={handleCreateRoom}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default GameLobby;
