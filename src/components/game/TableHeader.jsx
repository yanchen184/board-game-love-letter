import React from 'react';
import PropTypes from 'prop-types';

const PHASE_TEXT = { draw: '抽牌', play: '出牌', end: '已結束' };

const Stat = ({ label, value }) => (
  <div className="text-center sm:text-left">
    <p className="text-base text-ink/60">{label}</p>
    <p className="text-4xl sm:text-3xl whitespace-nowrap font-display font-bold text-royal-purple tabular-nums">{value}</p>
  </div>
);

Stat.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
};

/** 牌桌頂列：回合、牌堆、階段、目標代幣，輪到自己時的提示與離開按鈕 */
const TableHeader = ({ state, goal, isMyTurn, onLeave }) => (
  <header className="bg-white/90 backdrop-blur rounded-xl p-3 sm:px-4 sm:py-3.5 flex flex-wrap items-center justify-between gap-3">
    <div className="w-full sm:w-auto flex items-center justify-between sm:justify-start sm:gap-6">
      <Stat label="回合" value={state.round} />
      <Stat label="牌堆" value={state.deckCount ?? state.deck.length} />
      <Stat label="階段" value={PHASE_TEXT[state.phase] ?? state.phase} />
      <Stat label="勝利需" value={`${goal} 枚`} />
    </div>
    {isMyTurn && (
      <div role="status" className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[52px] flex items-center justify-center px-6 sm:px-9 bg-gradient-to-r from-primary-500 to-royal-purple text-white font-display font-bold text-xl sm:text-lg rounded-xl shadow-lg">
        輪到你了！
      </div>
    )}
    <button
      type="button"
      onClick={onLeave}
      className="min-h-[44px] sm:min-h-[52px] px-5 sm:px-7 py-2 bg-red-500 text-white font-bold text-xl sm:text-lg rounded-xl hover:bg-red-600 active:scale-95 transition"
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
