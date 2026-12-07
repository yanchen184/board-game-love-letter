import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import PropTypes from 'prop-types';

/**
 * CreateRoomModal component - modal for creating a new game room
 * Allows users to set room name, max players, and privacy settings
 */
const CreateRoomModal = ({ onClose, onCreate }) => {
  const [roomName, setRoomName] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [isPrivate, setIsPrivate] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || !roomName.trim()) return;
    setSubmitting(true);
    try {
      await onCreate({ name: roomName.trim(), maxPlayers, isPrivate });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        transition={{ type: "spring", duration: 0.5 }}
        className="bg-parchment rounded-3xl p-8 max-w-md w-full shadow-2xl border-2 border-royal-gold/30"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-display text-3xl text-royal-purple">創建房間</h2>
          <motion.button
            whileHover={{ scale: 1.1, rotate: 90 }}
            whileTap={{ scale: 0.9 }}
            onClick={onClose}
            className="p-2 hover:bg-royal-cream rounded-full transition-colors"
          >
            <svg className="w-6 h-6 text-ink" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </motion.button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Room Name */}
          <div>
            <label className="block font-body text-ink mb-2">
              房間名稱
            </label>
            <input
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border-2 border-royal-gold/30 bg-white
                       focus:outline-none focus:border-royal-purple focus:ring-2 focus:ring-royal-purple/20
                       transition-all duration-300 font-body"
              placeholder="輸入房間名稱"
              required
              maxLength={30}
            />
            <p className="text-xs text-ink/60 mt-1">
              {roomName.length}/30 字元
            </p>
          </div>

          {/* Max Players */}
          <div>
            <label className="block font-body text-ink mb-3">
              最大玩家數: <span className="font-display text-royal-purple text-lg">{maxPlayers}</span>
            </label>
            <div className="flex space-x-2">
              {[2, 3, 4].map((num) => (
                <motion.button
                  key={num}
                  type="button"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setMaxPlayers(num)}
                  className={`
                    flex-1 py-3 rounded-lg font-display text-lg transition-all duration-300
                    ${maxPlayers === num
                      ? 'bg-gradient-to-r from-primary-500 to-royal-purple text-white shadow-lg'
                      : 'bg-royal-cream text-ink hover:bg-royal-gold/20'
                    }
                  `}
                >
                  {num} 人
                </motion.button>
              ))}
            </div>
            <p className="text-xs text-ink/60 mt-2">
              情書遊戲支援 2-4 人遊玩
            </p>
          </div>

          {/* Privacy Setting */}
          <div>
            <label className="flex items-center justify-between p-4 rounded-lg bg-royal-cream/50 cursor-pointer hover:bg-royal-cream/70 transition-colors">
              <div className="flex items-center space-x-3">
                <svg className="w-6 h-6 text-royal-purple" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                <div>
                  <p className="font-body text-ink font-semibold">私人房間</p>
                  <p className="text-xs text-ink/60">需要邀請碼才能加入</p>
                </div>
              </div>
              <motion.div
                className={`
                  w-14 h-8 rounded-full p-1 transition-colors duration-300 cursor-pointer
                  ${isPrivate ? 'bg-royal-purple' : 'bg-gray-300'}
                `}
                onClick={() => setIsPrivate(!isPrivate)}
              >
                <motion.div
                  className="w-6 h-6 bg-white rounded-full shadow-md"
                  animate={{ x: isPrivate ? 24 : 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                />
              </motion.div>
            </label>
          </div>

          {/* Submit Buttons */}
          <div className="flex space-x-3 pt-4">
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={onClose}
              className="flex-1 py-3 px-6 bg-royal-cream text-ink font-display rounded-lg
                       hover:bg-royal-gold/20 transition-all duration-300 border border-royal-gold/30"
            >
              取消
            </motion.button>
            <motion.button
              type="submit"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              disabled={!roomName.trim() || submitting}
              className={`
                flex-1 py-3 px-6 font-display rounded-lg shadow-lg transition-all duration-300
                ${roomName.trim() && !submitting
                  ? 'bg-gradient-to-r from-primary-500 to-royal-purple text-white hover:shadow-xl'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                }
              `}
            >
              {submitting ? '建立中…' : '創建房間'}
            </motion.button>
          </div>
        </form>

        {/* Decorative Element */}
        <div className="mt-6 pt-6 border-t border-royal-gold/20">
          <div className="flex items-center justify-center space-x-2 text-ink/60">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
            <p className="text-xs font-body">
              創建房間後，您將自動成為房主
            </p>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

CreateRoomModal.propTypes = {
  onClose: PropTypes.func.isRequired,
  onCreate: PropTypes.func.isRequired,
};

export default CreateRoomModal;
