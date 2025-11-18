import React from 'react';
import { motion } from 'framer-motion';

/**
 * PlayerStats component - displays player statistics in the lobby
 * Shows wins, losses, win rate, and ranking
 */
const PlayerStats = () => {
  // Mock data - will be replaced with real data from Firebase
  const stats = {
    wins: 42,
    losses: 28,
    winRate: 60,
    rank: 'Gold',
    totalGames: 70,
    tokens: 127,
  };

  const getRankColor = (rank) => {
    const colors = {
      Bronze: 'from-amber-700 to-amber-900',
      Silver: 'from-gray-400 to-gray-600',
      Gold: 'from-yellow-400 to-yellow-600',
      Platinum: 'from-cyan-400 to-cyan-600',
      Diamond: 'from-blue-400 to-blue-600',
    };
    return colors[rank] || colors.Bronze;
  };

  const getRankIcon = (rank) => {
    const icons = {
      Bronze: '🥉',
      Silver: '🥈',
      Gold: '🥇',
      Platinum: '💎',
      Diamond: '💠',
    };
    return icons[rank] || '🏅';
  };

  return (
    <div className="bg-white/60 backdrop-blur rounded-2xl p-6 shadow-card">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h3 className="font-display text-xl text-ink">玩家統計</h3>
        <motion.button
          whileHover={{ rotate: 180 }}
          transition={{ duration: 0.3 }}
          className="text-royal-purple hover:text-primary-600"
          title="刷新"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </motion.button>
      </div>

      {/* Rank Badge */}
      <div className={`
        bg-gradient-to-br ${getRankColor(stats.rank)}
        rounded-xl p-4 mb-6 shadow-lg
      `}>
        <div className="flex items-center justify-between text-white">
          <div>
            <p className="text-sm opacity-90 font-body">當前段位</p>
            <p className="text-2xl font-display">{stats.rank}</p>
          </div>
          <div className="text-5xl">
            {getRankIcon(stats.rank)}
          </div>
        </div>
        {/* Progress Bar */}
        <div className="mt-3 bg-white/20 rounded-full h-2 overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: '65%' }}
            transition={{ duration: 1, delay: 0.5 }}
            className="h-full bg-white rounded-full"
          />
        </div>
        <p className="text-xs text-white/80 mt-1 font-body">65% 升至 Platinum</p>
      </div>

      {/* Win/Loss Stats */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-green-100 rounded-xl p-4 border border-green-200">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-body text-green-700">勝場</span>
            <svg className="w-4 h-4 text-green-600" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
          </div>
          <p className="text-2xl font-display text-green-800">{stats.wins}</p>
        </div>

        <div className="bg-red-100 rounded-xl p-4 border border-red-200">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-body text-red-700">敗場</span>
            <svg className="w-4 h-4 text-red-600" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
          </div>
          <p className="text-2xl font-display text-red-800">{stats.losses}</p>
        </div>
      </div>

      {/* Additional Stats */}
      <div className="space-y-3">
        {/* Win Rate */}
        <div className="flex items-center justify-between p-3 bg-royal-cream/50 rounded-lg">
          <span className="font-body text-sm text-ink/70">勝率</span>
          <div className="flex items-center space-x-2">
            <div className="w-24 bg-gray-200 rounded-full h-2">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${stats.winRate}%` }}
                transition={{ duration: 1 }}
                className="bg-gradient-to-r from-primary-500 to-royal-purple h-full rounded-full"
              />
            </div>
            <span className="font-display text-royal-purple">{stats.winRate}%</span>
          </div>
        </div>

        {/* Total Games */}
        <div className="flex items-center justify-between p-3 bg-royal-cream/50 rounded-lg">
          <span className="font-body text-sm text-ink/70">總場次</span>
          <span className="font-display text-ink">{stats.totalGames}</span>
        </div>

        {/* Love Tokens */}
        <div className="flex items-center justify-between p-3 bg-gradient-to-r from-primary-100 to-royal-purple/10 rounded-lg border border-primary-200">
          <div className="flex items-center space-x-2">
            <span className="text-xl">❤</span>
            <span className="font-body text-sm text-ink/70">愛情代幣</span>
          </div>
          <span className="font-display text-primary-600 text-lg">{stats.tokens}</span>
        </div>
      </div>

      {/* View Full Profile */}
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        className="w-full mt-4 py-3 bg-gradient-to-r from-primary-500 to-royal-purple
                 text-white font-display rounded-lg shadow-lg
                 hover:shadow-xl transition-all duration-300"
      >
        查看完整資料
      </motion.button>
    </div>
  );
};

export default PlayerStats;
