import React from 'react';
import PropTypes from 'prop-types';

const PHASE_TEXT = { draw: '抽牌', play: '出牌', end: '已結束' };

const Stat = ({ label, value }) => (
  <div>
    <p className="text-xs sm:text-sm text-ink/60">{label}</p>
    <p className="text-lg sm:text-2xl font-display text-royal-purple tabular-nums">{value}</p>
  </div>
);

Stat.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
};

/** 牌桌頂列：回合、牌堆、階段、目標代幣，輪到自己時的提示與離開按鈕 */
const TableHeader = ({ state, goal, isMyTurn, onLeave }) => (
  <header className="bg-white/90 backdrop-blur rounded-xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
    <div className="flex items-center gap-4 sm:gap-6">
      <Stat label="回合" value={state.round} />
      <Stat label="牌堆" value={state.deckCount ?? state.deck.length} />
      <Stat label="階段" value={PHASE_TEXT[state.phase] ?? state.phase} />
      <Stat label="勝利需" value={`${goal} 枚`} />
    </div>
    {isMyTurn && (
      <div role="status" className="px-4 py-2 bg-gradient-to-r from-primary-500 to-royal-purple text-white font-display rounded-lg">
        輪到你了！
      </div>
    )}
    <button
      type="button"
      onClick={onLeave}
      className="min-h-[44px] px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 active:scale-95 transition"
    >
      離開遊戲
    </button>
  </header>
);

TableHeader.propTypes = {
  state: PropTypes.shape({
    round: PropTypes.number,
    deckCount: PropTypes.number,
    deck: PropTypes.array,
    phase: PropTypes.string,
  }).isRequired,
  goal: PropTypes.number.isRequired,
  isMyTurn: PropTypes.bool.isRequired,
  onLeave: PropTypes.func.isRequired,
};

export default TableHeader;
