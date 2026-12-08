import React, { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { CARD_DATA, CARD_TYPES } from '../../game/constants';
import { validTargets } from '../../services/onlinePlay';

const GUESSES = [2, 3, 4, 5, 6, 7, 8];

const Choice = ({ selected, onClick, children }) => (
  <button
    type="button"
    aria-pressed={selected}
    onClick={onClick}
    className={`min-h-[44px] min-w-[44px] px-3 py-2 rounded-lg text-sm font-body transition active:scale-95 ${
      selected ? 'bg-royal-gold text-ink ring-2 ring-white' : 'bg-white/15 text-royal-cream hover:bg-white/25'
    }`}
  >
    {children}
  </button>
);

Choice.propTypes = {
  selected: PropTypes.bool.isRequired,
  onClick: PropTypes.func.isRequired,
  children: PropTypes.node.isRequired,
};

/**
 * 選好手牌後的出牌面板：需要時選目標、衛兵再選猜測
 * @param {Object} props.state - 已 normalize 的牌局
 * @param {string} props.uid - 自己的玩家 ID
 * @param {Object} props.card - 要打出的牌
 * @param {Function} props.onPlay - (targetId, guess) => Promise
 */
const PlayControls = ({ state, uid, card, onPlay }) => {
  const [target, setTarget] = useState(null);
  const [guess, setGuess] = useState(null);
  const [busy, setBusy] = useState(false);
  const rules = CARD_DATA[card.value];
  const targets = useMemo(
    () => (rules.requiresTarget ? validTargets(state, uid, card.value) : []),
    [state, uid, card.value, rules.requiresTarget],
  );
  const needsTarget = targets.length > 0;
  const needsGuess = card.value === CARD_TYPES.GUARD && needsTarget;
  const ready = (!needsTarget || target) && (!needsGuess || guess);

  const submit = async () => {
    setBusy(true);
    await onPlay(needsTarget ? target : null, needsGuess ? guess : null);
    setBusy(false);
  };

  return (
    <div className="mt-4 space-y-3 text-center">
      {rules.requiresTarget && !needsTarget && (
        <p className="text-royal-cream/80 text-sm">沒有可指定的玩家，效果不發生</p>
      )}
      {needsTarget && (
        <div role="group" aria-label="選擇目標">
          <p className="text-royal-cream/80 text-sm mb-2">選擇目標</p>
          <div className="flex flex-wrap justify-center gap-2">
            {targets.map((id) => (
              <Choice key={id} selected={target === id} onClick={() => setTarget(id)}>
                {id === uid ? '自己' : state.players[id].name}
              </Choice>
            ))}
          </div>
        </div>
      )}
      {needsGuess && (
        <div role="group" aria-label="猜測手牌">
          <p className="text-royal-cream/80 text-sm mb-2">猜對方的手牌</p>
          <div className="flex flex-wrap justify-center gap-2">
            {GUESSES.map((value) => (
              <Choice key={value} selected={guess === value} onClick={() => setGuess(value)}>
                {value} {CARD_DATA[value].name}
              </Choice>
            ))}
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={submit}
        disabled={!ready || busy}
        className="min-h-[44px] px-8 py-3 bg-gradient-to-r from-green-500 to-green-600 text-white font-display text-lg rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-xl active:scale-95 transition"
      >
        打出{rules.name}
      </button>
    </div>
  );
};

PlayControls.propTypes = {
  state: PropTypes.shape({ players: PropTypes.object.isRequired }).isRequired,
  uid: PropTypes.string.isRequired,
  card: PropTypes.shape({ value: PropTypes.number.isRequired }).isRequired,
  onPlay: PropTypes.func.isRequired,
};

export default PlayControls;
