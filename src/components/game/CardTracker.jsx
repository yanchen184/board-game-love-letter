import React, { useMemo } from 'react';
import PropTypes from 'prop-types';
import { CARD_DATA } from '../../game/constants';
import { unseenCounts } from '../../services/cardCount';

/**
 * 記牌表：每種牌還沒現身幾張（還在牌堆、對手手上或開局蓋掉）。
 * 只用玩家看得到的資訊：公開移除、所有棄牌、自己的手牌。
 */
const CardTracker = ({ state, uid }) => {
  const counts = useMemo(() => unseenCounts(state, uid), [state, uid]);

  return (
    <section aria-label="記牌" className="rounded-xl bg-black/30 backdrop-blur p-3">
      <p className="mb-2 text-xs text-royal-cream/70">還沒現身的牌（牌堆、對手手牌、蓋掉的牌）</p>
      <ul className="grid grid-cols-4 sm:grid-cols-8 lg:grid-cols-4 gap-2">
        {Object.entries(CARD_DATA).map(([value, data]) => (
          <li
            key={value}
            aria-label={`${data.name} 剩 ${counts[value]} 張`}
            className={`rounded-lg px-2 py-1 text-center ${counts[value] === 0 ? 'bg-white/5 text-royal-cream/40' : 'bg-white/15 text-royal-cream'}`}
          >
            <span className="block text-[11px] leading-tight">{value} {data.name}</span>
            <span className="font-display text-lg tabular-nums">
              {counts[value]}
              <span className="text-xs text-royal-cream/60">/{data.count}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};

CardTracker.propTypes = {
  state: PropTypes.shape({ players: PropTypes.object.isRequired }).isRequired,
  uid: PropTypes.string,
};

CardTracker.defaultProps = { uid: undefined };

export default CardTracker;
