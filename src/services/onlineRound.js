/**
 * 線上牌局的發牌、輪轉與結算（純函式，不碰儲存與網路）
 * 規則依 Love Letter 2012 AEG 版 16 張牌。
 */

import { CARD_DATA } from '../game/constants';

const LOG_LIMIT = 50;
const TOKENS_TO_WIN = { 2: 7, 3: 5, 4: 4 };

/** 依玩家數回傳勝利所需代幣 */
export function tokensToWin(playerCount) {
  return TOKENS_TO_WIN[playerCount] ?? 4;
}

/** 依 CARD_DATA 建立 16 張牌 */
export function createDeck() {
  return Object.entries(CARD_DATA).flatMap(([value, data]) =>
    Array.from({ length: data.count }, () => ({
      value: Number(value),
      name: data.name,
      nameEn: data.nameEn,
    })),
  );
}

export function shuffle(cards, random = Math.random) {
  const result = [...cards];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * 複製牌局並補回 RTDB 不會儲存的空陣列與 null
 * @param {Object} state - 從資料庫讀出的 gameState
 * @returns {Object} 可安全修改的牌局
 */
export function normalizeState(state) {
  const copy = JSON.parse(JSON.stringify(state));
  copy.deck = copy.deck || [];
  copy.log = copy.log || [];
  copy.faceUpCards = copy.faceUpCards || [];
  copy.removedCard = copy.removedCard || null;
  copy.winner = copy.winner || null;
  copy.currentPlayerIds = copy.currentPlayerIds || Object.keys(copy.players || {});
  copy.players = copy.players || {};
  Object.values(copy.players).forEach((p) => {
    p.hand = p.hand || [];
    p.discardPile = p.discardPile || [];
    p.score = p.score || 0;
    p.isAlive = Boolean(p.isAlive);
    p.isProtected = Boolean(p.isProtected);
  });
  return copy;
}

export function addLog(state, type, message, extra = {}) {
  state.log = [...state.log, { type, message, timestamp: Date.now(), ...extra }].slice(-LOG_LIMIT);
}

export function currentPlayerId(state) {
  return state.currentPlayerIds[state.currentPlayerIndex];
}

export function alivePlayerIds(state) {
  return state.currentPlayerIds.filter((id) => state.players[id]?.isAlive);
}

/** 淘汰玩家：手牌面朝上棄掉 */
export function eliminate(state, playerId, reason) {
  const player = state.players[playerId];
  player.isAlive = false;
  player.isProtected = false;
  player.discardPile = [...player.discardPile, ...player.hand];
  player.hand = [];
  addLog(state, 'eliminate', reason, { playerId });
}

/**
 * 洗牌發牌開始一輪；2 人局另外移除 3 張面朝上的牌
 * @param {Object} state - 會被修改的牌局
 * @param {string} startPlayerId - 本輪先手
 * @param {Function} random - 亂數來源
 */
export function dealRound(state, startPlayerId, random = Math.random) {
  const deck = shuffle(createDeck(), random);
  const ids = state.currentPlayerIds;
  state.removedCard = deck.pop();
  state.faceUpCards = ids.length === 2 ? deck.splice(-3) : [];
  ids.forEach((id) => {
    const player = state.players[id];
    player.hand = [deck.pop()];
    player.discardPile = [];
    player.isAlive = true;
    player.isProtected = false;
    delete player.peek;
  });
  state.deck = deck;
  state.currentPlayerIndex = Math.max(ids.indexOf(startPlayerId), 0);
  state.phase = 'draw';
  addLog(state, 'round_start', `第 ${state.round} 輪開始！`);
}

/**
 * 建立新牌局
 * @param {Array<{id: string, name: string}>} players - 依出牌順序排列
 */
export function createGameState(players, random = Math.random) {
  const state = {
    players: Object.fromEntries(players.map((p) => [p.id, {
      id: p.id, name: p.name, hand: [], discardPile: [], isAlive: true, isProtected: false, score: 0,
    }])),
    deck: [],
    removedCard: null,
    faceUpCards: [],
    currentPlayerIds: players.map((p) => p.id),
    currentPlayerIndex: 0,
    round: 1,
    phase: 'draw',
    winner: null,
    log: [],
  };
  addLog(state, 'game_start', '遊戲開始！');
  dealRound(state, players[0].id, random);
  return state;
}

/** 輪到下一位存活玩家 */
export function advanceTurn(state) {
  const ids = state.currentPlayerIds;
  let index = state.currentPlayerIndex;
  for (let step = 0; step < ids.length; step += 1) {
    index = (index + 1) % ids.length;
    if (state.players[ids[index]].isAlive) break;
  }
  state.currentPlayerIndex = index;
  state.phase = 'draw';
}

const discardTotal = (player) => player.discardPile.reduce((sum, card) => sum + card.value, 0);

/**
 * 牌堆抽完時比牌：手牌最大者勝，同點比棄牌總和
 * @returns {string[]} 本輪勝者；兩項都同分時全部列入
 */
export function showdownWinners(state) {
  const best = (ids, score) => {
    const top = Math.max(...ids.map(score));
    return ids.filter((id) => score(id) === top);
  };
  const byHand = best(alivePlayerIds(state), (id) => state.players[id].hand[0]?.value ?? 0);
  return byHand.length === 1 ? byHand : best(byHand, (id) => discardTotal(state.players[id]));
}

/**
 * 本輪結算紀錄：比牌時公開存活者手牌與棄牌總和；只剩一人時勝者不必亮牌
 * @returns {{round: number, reason: string, winnerIds: string[], reveals: Object[], removedCard: Object|null}}
 */
function roundSummary(state, winnerIds) {
  const alive = alivePlayerIds(state);
  const isShowdown = alive.length > 1;
  return {
    round: state.round,
    reason: isShowdown ? 'showdown' : 'last-standing',
    winnerIds,
    reveals: isShowdown ? alive.map((id) => {
      const player = state.players[id];
      return { playerId: id, name: player.name, card: player.hand[0] ?? null, discardTotal: discardTotal(player) };
    }) : [],
    removedCard: state.removedCard ?? null,
  };
}

/**
 * 結算本輪：發代幣、判斷整場勝負，未分勝負就由本輪勝者先手開下一輪
 * @param {Object} state - 會被修改的牌局
 * @param {string[]} winnerIds - 本輪勝者
 * @returns {boolean} 整場遊戲是否結束
 */
export function finishRound(state, winnerIds, random = Math.random) {
  state.lastRound = roundSummary(state, winnerIds);
  winnerIds.forEach((id) => {
    const player = state.players[id];
    player.score += 1;
    addLog(state, 'round_end', `${player.name} 贏得本輪！目前分數：${player.score}`, { playerId: id });
  });
  state.roundWinners = winnerIds;
  const goal = tokensToWin(state.currentPlayerIds.length);
  const champion = winnerIds.find((id) => state.players[id].score >= goal);
  if (champion) {
    state.winner = champion;
    state.phase = 'end';
    addLog(state, 'game_end', `🎉 ${state.players[champion].name} 贏得遊戲！`, { playerId: champion });
    return true;
  }
  state.round += 1;
  dealRound(state, winnerIds[0] ?? currentPlayerId(state), random);
  return false;
}

/** 本次出牌後若只剩一人或牌堆空了就結算，否則換人 */
export function endTurn(state, random = Math.random) {
  const alive = alivePlayerIds(state);
  if (alive.length <= 1) return finishRound(state, alive, random);
  if (state.deck.length === 0) return finishRound(state, showdownWinners(state), random);
  advanceTurn(state);
  return false;
}
