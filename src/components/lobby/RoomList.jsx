import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { motion } from 'framer-motion';
import RoomCard from './RoomCard';

const FILTERS = [
  { key: 'all', label: '全部' },
  { key: 'waiting', label: '等待中' },
  { key: 'playing', label: '進行中' },
];

const primaryButton = 'px-6 py-3 bg-gradient-to-r from-primary-500 to-royal-purple text-white font-display rounded-lg shadow-lg hover:shadow-xl transition-all';

const EmptyRooms = ({ filter, onCreate }) => (
  <div className="bg-white/60 backdrop-blur rounded-2xl p-12 text-center shadow-card">
    <div className="text-6xl mb-4">🎴</div>
    <h3 className="font-display text-2xl text-ink mb-2">暫無房間</h3>
    <p className="font-body text-ink/60 mb-6">
      {filter.key === 'all' ? '目前還沒有任何房間，創建一個開始遊戲吧！' : `目前沒有${filter.label}的房間`}
    </p>
    {filter.key === 'all' && (
      <button type="button" onClick={onCreate} className={primaryButton}>創建第一個房間</button>
    )}
  </div>
);

EmptyRooms.propTypes = {
  filter: PropTypes.shape({ key: PropTypes.string, label: PropTypes.string }).isRequired,
  onCreate: PropTypes.func.isRequired,
};

/** 房間列表：狀態篩選、創建按鈕與房間卡片 */
const RoomList = ({ rooms, loading, onCreate, onJoin }) => {
  const [filter, setFilter] = useState(FILTERS[0]);
  const countOf = (key) => (key === 'all' ? rooms.length : rooms.filter((r) => r.status === key).length);
  const visible = filter.key === 'all' ? rooms : rooms.filter((r) => r.status === filter.key);

  let content;
  if (loading) {
    content = (
      <div className="flex justify-center items-center py-20">
        <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-royal-purple" />
      </div>
    );
  } else if (visible.length === 0) {
    content = <EmptyRooms filter={filter} onCreate={onCreate} />;
  } else {
    content = (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {visible.map((room) => (
          <motion.div key={room.id} className="room-card" whileHover={{ y: -5 }}>
            <RoomCard
              room={{ ...room, players: room.playerCount ?? 0 }}
              onJoin={() => onJoin(room.id)}
            />
          </motion.div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex-1">
      <div className="bg-white/60 backdrop-blur rounded-2xl p-4 sm:p-6 mb-6 shadow-card">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
            <h2 className="font-display text-2xl text-ink whitespace-nowrap">遊戲房間</h2>
            <div className="flex bg-royal-cream rounded-lg p-1">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f)}
                  aria-pressed={filter.key === f.key}
                  className={`flex-1 sm:flex-none min-h-[44px] px-3 sm:px-4 rounded-md font-body text-sm whitespace-nowrap transition-all ${
                    filter.key === f.key ? 'bg-royal-purple text-white shadow-md' : 'text-ink/70 hover:text-ink'
                  }`}
                >
                  {f.label} ({countOf(f.key)})
                </button>
              ))}
            </div>
          </div>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={onCreate}
            className={`${primaryButton} min-h-[44px] whitespace-nowrap`}
          >
            創建房間
          </motion.button>
        </div>
      </div>
      {content}
    </div>
  );
};

RoomList.propTypes = {
  rooms: PropTypes.arrayOf(PropTypes.shape({ id: PropTypes.string.isRequired, status: PropTypes.string })).isRequired,
  loading: PropTypes.bool.isRequired,
  onCreate: PropTypes.func.isRequired,
  onJoin: PropTypes.func.isRequired,
};

export default RoomList;
