import React, { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { hostOf } from '../../services/onlineRoom';
import { currentPlayerId, normalizeState, tokensToWin } from '../../services/onlineRound';
import ActionError from './ActionError';
import CardComponent from './CardComponent';
import CardTracker from './CardTracker';
import GameOver from './GameOver';
import PlayControls from './PlayControls';
import PlayerArea from './PlayerArea';
import RoundSummary from './RoundSummary';
import TableHeader from './TableHeader';

const cardNames = (cards) => cards.map((c) => c.name).join('、');

/** 進行中或已結束的牌桌 */
const GameTable = ({
  room, uid, error, onDraw, onPlay, onLeave, onExit, onRematch,
}) => {
  const state = useMemo(() => normalizeState(room.gameState), [room.gameState]);
  const [selected, setSelected] = useState(null);
  const me = state.players[uid];
  const turnId = currentPlayerId(state);
  const isOver = state.phase === 'end' || room.status === 'finished';
  const isMyTurn = turnId === uid && !isOver;
  const canPlay = isMyTurn && state.phase === 'play';
  const selectedCard = canPlay && selected !== null ? me?.hand[selected] : null;
  const opponents = state.currentPlayerIds.filter((id) => id !== uid).map((id) => state.players[id]);

  useEffect(() => setSelected(null), [canPlay, state.round]);

  const play = async (target, guess) => {
    if (await onPlay(selected, target, guess)) setSelected(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-royal-dark via-royal-purple/90 to-primary-700 p-4">
      <div className="max-w-5xl lg:max-w-6xl mx-auto flex flex-col gap-4">
        <TableHeader state={state} goal={tokensToWin(state.currentPlayerIds.length)} isMyTurn={isMyTurn} onLeave={onLeave} />

        <ActionError message={error} />

        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
          <div className="flex flex-col gap-4 min-w-0">
            <section aria-label="對手" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {opponents.map((p) => (
                <PlayerArea
                  key={p.id}
                  player={{
                    ...p,
                    cards: Array.from({ length: p.handCount ?? p.hand.length }),
                    tokens: p.score,
                    isActive: p.isAlive,
                    isOnline: room.players?.[p.id]?.isOnline,
                  }}
                  isProtected={p.isProtected}
                  isCurrentPlayer={turnId === p.id}
                />
              ))}
            </section>

            {state.faceUpCards.length > 0 && (
              <p className="text-center text-royal-cream/90 text-lg font-bold">公開移除：{cardNames(state.faceUpCards)}</p>
            )}

            {state.lastRound && !isOver && (
              <RoundSummary key={state.lastRound.round} summary={state.lastRound} players={state.players} />
            )}

            <section aria-label="我的手牌" className="bg-parchment/10 backdrop-blur-md rounded-3xl p-4 sm:p-8 border-2 border-royal-gold/30 shadow-2xl">
              <h3 className="text-center font-display font-bold text-3xl sm:text-4xl text-royal-cream">{me?.name ?? '觀戰中'}</h3>
              <p className="text-center text-royal-cream/80 text-lg mb-4">
                {me && !me.isAlive ? '你已被淘汰，等待本輪結束' : `你的手牌・代幣 ${me?.score ?? 0}`}
                {me?.isProtected ? '・侍女保護中' : ''}
              </p>
              {me?.peek && (
                <p className="text-center text-royal-gold mb-4">
                  你看到 {me.peek.targetName} 的手牌：{me.peek.card.name}
                </p>
              )}
              <div className="flex justify-center items-center gap-4 min-h-[170px]">
                {me?.hand.map((card, index) => (
                  <CardComponent
                    key={`${state.round}-${index}-${card.value}`}
                    cardType={card.value}
                    isSelected={selected === index}
                    onPlay={canPlay ? () => setSelected(index) : undefined}
                  />
                ))}
              </div>
              {me && me.discardPile.length > 0 && (
                <p className="text-center text-royal-cream/70 text-sm mt-3">我的棄牌：{cardNames(me.discardPile)}</p>
              )}
              <div className="mt-4 flex justify-center">
                {isMyTurn && state.phase === 'draw' && (
                  <button
                    type="button"
                    onClick={onDraw}
                    className="min-h-[52px] px-16 sm:px-14 py-3 bg-gradient-to-r from-primary-500 to-royal-purple text-white font-display font-bold text-2xl rounded-xl shadow-lg hover:shadow-xl active:scale-95 transition"
                  >
                    抽牌
                  </button>
                )}
                {canPlay && !selectedCard && <p className="text-royal-cream/80">點選一張手牌</p>}
              </div>
              {selectedCard && (
                <PlayControls key={selected} state={state} uid={uid} card={selectedCard} onPlay={play} />
              )}
            </section>
          </div>

          {/* Reason: 桌機把記牌表放右欄，1280x720 第一屏不用捲動就看得到 */}
          <aside aria-label="牌桌資訊" className="flex flex-col gap-4 lg:sticky lg:top-4">
            <CardTracker state={state} uid={uid} />

            <section aria-label="遊戲紀錄" className="bg-black/30 backdrop-blur rounded-xl p-4 max-h-40 overflow-y-auto">
              {state.log.slice(-5).reverse().map((entry, i) => (
                <p key={`${entry.timestamp}-${i}`} className="text-royal-cream text-sm mb-1">{entry.message}</p>
              ))}
            </section>
          </aside>
        </div>
      </div>
      {isOver && (
        <GameOver state={state} uid={uid} isHost={hostOf(room) === uid} onExit={onExit} onRematch={onRematch} />
      )}
    </div>
  );
};

GameTable.propTypes = {
  room: PropTypes.shape({
    status: PropTypes.string,
    hostId: PropTypes.string,
    gameState: PropTypes.object.isRequired,
  }).isRequired,
  uid: PropTypes.string,
  error: PropTypes.string,
  onDraw: PropTypes.func.isRequired,
  onPlay: PropTypes.func.isRequired,
  onLeave: PropTypes.func.isRequired,
  onExit: PropTypes.func.isRequired,
  onRematch: PropTypes.func.isRequired,
};

GameTable.defaultProps = {
  uid: undefined,
  error: null,
};

export default GameTable;
