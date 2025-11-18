import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import gsap from 'gsap';
import RoomCard from './RoomCard';
import CreateRoomModal from './CreateRoomModal';
import PlayerStats from './PlayerStats';

const GameLobby = () => {
  const [rooms, setRooms] = useState([
    { id: 1, name: '新手訓練場', players: 2, maxPlayers: 4, status: 'waiting', host: '玩家A' },
    { id: 2, name: '高手對決', players: 3, maxPlayers: 4, status: 'playing', host: '玩家B' },
    { id: 3, name: '歡樂時光', players: 1, maxPlayers: 4, status: 'waiting', host: '玩家C' },
    { id: 4, name: '情書之夜', players: 4, maxPlayers: 4, status: 'playing', host: '玩家D' },
  ]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');

  useEffect(() => {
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
  }, []);

  const filteredRooms = rooms.filter(room => {
    if (filterStatus === 'all') return true;
    return room.status === filterStatus;
  });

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
              <button className="font-body text-ink hover:text-royal-purple transition-colors">
                排行榜
              </button>
              <button className="font-body text-ink hover:text-royal-purple transition-colors">
                規則說明
              </button>
              <button className="font-body text-ink hover:text-royal-purple transition-colors">
                商店
              </button>
              <div className="flex items-center space-x-3 ml-6 pl-6 border-l border-royal-gold/30">
                <img src="/avatar.jpg" alt="Avatar" className="w-10 h-10 rounded-full border-2 border-royal-gold" />
                <span className="font-body text-ink">玩家名稱</span>
              </div>
            </nav>
          </div>
        </div>
      </header>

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
                      等待中 ({rooms.filter(r => r.status === 'waiting').length})
                    </button>
                    <button
                      onClick={() => setFilterStatus('playing')}
                      className={`px-4 py-2 rounded-md font-body text-sm transition-all ${
                        filterStatus === 'playing' ? 'bg-royal-purple text-white shadow-md' : 'text-ink/70 hover:text-ink'
                      }`}
                    >
                      遊戲中 ({rooms.filter(r => r.status === 'playing').length})
                    </button>
                  </div>
                </div>

                <div className="flex space-x-3">
                  <motion.button
                    data-testid="create-room-button"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setShowCreateModal(true)}
                    className="px-6 py-3 bg-gradient-to-r from-primary-500 to-royal-purple
                             text-white font-display rounded-lg shadow-lg
                             hover:shadow-xl transition-all duration-300"
                  >
                    創建房間
                  </motion.button>

                  <motion.button
                    data-testid="quick-match-button"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="px-6 py-3 bg-gradient-to-r from-royal-gold to-primary-400
                             text-white font-display rounded-lg shadow-lg
                             hover:shadow-xl transition-all duration-300"
                  >
                    快速匹配
                  </motion.button>
                </div>
              </div>
            </div>

            {/* 房間列表 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4" data-testid="room-list">
              <AnimatePresence mode="popLayout">
                {filteredRooms.map((room) => (
                  <motion.div
                    key={room.id}
                    className="room-card"
                    data-testid={`room-card-${room.id}`}
                    layout
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{ duration: 0.3 }}
                  >
                    <RoomCard room={room} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            {filteredRooms.length === 0 && (
              <div className="bg-white/60 backdrop-blur rounded-2xl p-12 text-center">
                <div className="text-6xl mb-4">🎴</div>
                <p className="font-body text-ink/60 text-lg">暫無符合條件的房間</p>
                <p className="font-body text-ink/40 mt-2">創建一個新房間開始遊戲吧！</p>
              </div>
            )}
          </div>

          {/* 右側邊欄 */}
          <aside className="lobby-sidebar w-80 space-y-6">
            {/* 玩家統計 */}
            <PlayerStats />

            {/* 好友列表 */}
            <div className="bg-white/60 backdrop-blur rounded-2xl p-6 shadow-card">
              <h3 className="font-display text-xl text-ink mb-4">在線好友</h3>
              <div className="space-y-3">
                {[1, 2, 3].map((friend) => (
                  <div key={friend} className="flex items-center justify-between p-3 bg-royal-cream/50 rounded-lg hover:bg-royal-cream/70 transition-colors">
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 bg-gradient-to-br from-primary-400 to-primary-600 rounded-full" />
                      <div>
                        <p className="font-body text-sm text-ink">好友{friend}</p>
                        <p className="text-xs text-ink/60">遊戲中</p>
                      </div>
                    </div>
                    <button className="text-royal-purple hover:text-primary-600 transition-colors">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
              <button className="w-full mt-4 py-2 text-center text-royal-purple font-body text-sm hover:text-primary-600 transition-colors">
                查看全部好友
              </button>
            </div>

            {/* 快速提示 */}
            <div className="bg-gradient-to-br from-primary-100 to-royal-purple/10 rounded-2xl p-6 border border-primary-300/30">
              <h3 className="font-display text-lg text-ink mb-2">遊戲提示</h3>
              <p className="font-body text-sm text-ink/70">
                衛兵是最常見的卡牌，善用它可以快速淘汰對手。記住已出過的牌能大幅提高勝率！
              </p>
            </div>
          </aside>
        </div>
      </div>

      {/* 創建房間模態框 */}
      <AnimatePresence>
        {showCreateModal && (
          <CreateRoomModal onClose={() => setShowCreateModal(false)} />
        )}
      </AnimatePresence>
    </div>
  );
};

export default GameLobby;