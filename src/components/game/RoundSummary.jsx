import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import PropTypes from 'prop-types';

const REASON_TEXT = { showdown: '牌堆抽完，比手牌', 'last-standing': '只剩一位玩家' };

/**
 * 上一輪結算：誰得代幣、為什麼、比牌時各家的手牌與開局蓋掉的牌。
 * 不擋操作（非對話框），可收起；新的一輪結算出現時重新展開（由 key 重建）。
 */
const RoundSummary = ({ summary, players }) => {
  const [open, setOpen] = useState(true);
  const reduce = useReducedMotion();
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }, [reduce]);
  if (!open) return null;
  const nameOf = (id) => players[id]?.name ?? id;
  const reveals = summary.reveals ?? [];

  return (
    <motion.section
      ref={ref}
      role="status"
      aria-label="上一輪結算"
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', bounce: 0, duration: 0.4 }}
      className="relative rounded-2xl bg-white/95 p-4 pr-14 text-ink shadow-xl"
    >
      <p className="text-base sm:text-sm text-ink/60">
        第 {summary.round} 輪結束・{REASON_TEXT[summary.reason] ?? ''}
      </p>
      <p className="font-display font-bold text-xl sm:text-2xl text-royal-purple">
        {summary.winnerIds.map(nameOf).join('、')} 獲得代幣
      </p>
      {reveals.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2 text-sm">
          {reveals.map((r) => (
            <li
              key={r.playerId}
              className={`rounded-lg px-3 py-1 ${summary.winnerIds.includes(r.playerId) ? 'bg-royal-gold/40' : 'bg-royal-cream'}`}
            >
              {r.name}：{r.card?.name ?? '—'}（棄牌合計 {r.discardTotal}）
            </li>
          ))}
        </ul>
      )}
      {summary.removedCard && (
        <p className="mt-1 text-base font-medium text-ink/80">開局蓋掉的牌：{summary.removedCard.name}</p>
      )}
      <button
        type="button"
        onClick={() => setOpen(false)}
        aria-label="收起結算"
        className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full text-xl text-ink/60 hover:bg-ink/5 active:scale-95 transition"
      >
        ×
      </button>
    </motion.section>
  );
};

RoundSummary.propTypes = {
  summary: PropTypes.shape({
    round: PropTypes.number.isRequired,
    reason: PropTypes.string,
    winnerIds: PropTypes.arrayOf(PropTypes.string).isRequired,
    reveals: PropTypes.arrayOf(PropTypes.shape({
      playerId: PropTypes.string.isRequired,
      name: PropTypes.string,
      card: PropTypes.shape({ name: PropTypes.string }),
      discardTotal: PropTypes.number,
    })),
    removedCard: PropTypes.shape({ name: PropTypes.string }),
  }).isRequired,
  players: PropTypes.object.isRequired,
};

export default RoundSummary;
