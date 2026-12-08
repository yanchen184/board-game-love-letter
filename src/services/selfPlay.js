/**
 * 電腦玩家自我對戰：走與伺服器相同的房間函式（onlineRoom），每位玩家只拿到自己視角的牌局。
 * 測試與平衡指標共用。
 */

import {
  createRoomData, drawData, joinRoomData, playData, startGameData, toggleReadyData,
} from './onlineRoom';
import { currentPlayerId } from './onlineRound';
import { splitRoom, viewRoom } from './onlineTable';

const STEP_LIMIT = 5000;

/** 建立已開局的房間；玩家 ID 為 p0、p1…，座位順序即出牌順序 */
export function startedRoom(playerCount, random) {
  let room = createRoomData({ uid: 'p0', roomName: 'sim', maxPlayers: playerCount, playerName: 'p0', now: 0 });
  for (let i = 1; i < playerCount; i += 1) {
    room = toggleReadyData(joinRoomData(room, `p${i}`, `p${i}`, i), `p${i}`);
  }
  return startGameData(room, 'p0', 0, random);
}

/** 玩家視角：公開資料加自己的手牌（與伺服器推給玩家的 TABLE 相同） */
export function viewFor(room, uid) {
  const table = splitRoom(room);
  return viewRoom(table.public, table.hands[uid] ?? null, uid, {}).gameState;
}

/**
 * 打完一整場
 * @param {{playerCount: number, bots: Function[], random: Function, onStep?: Function}} options
 *   bots[i] 是座位 i 的出牌函式 (view, uid, random) => move；onStep(prev, next, event) 每一步後呼叫
 * @returns {{winner: string, rounds: Object[], plays: Object[]}}
 */
export function playGame({ playerCount, bots, random, onStep = () => {} }) {
  let room = startedRoom(playerCount, random);
  const rounds = [];
  const plays = [];
  let roundStart = { round: 1, starter: currentPlayerId(room.gameState), plays: 0 };

  for (let step = 0; step < STEP_LIMIT && room.status === 'playing'; step += 1) {
    const state = room.gameState;
    const uid = currentPlayerId(state);
    const prev = room;
    if (state.phase === 'draw') {
      room = drawData(room, uid, step);
      onStep(prev, room, { type: 'draw', uid });
    } else {
      const seatIndex = Number(uid.slice(1));
      const move = bots[seatIndex](viewFor(room, uid), uid, random);
      const card = state.players[uid].hand[move.cardIndex];
      room = playData(room, uid, step, move, random);
      plays.push({ uid, card: card.value, guess: move.guess, targetId: move.targetId });
      roundStart.plays += 1;
      onStep(prev, room, { type: 'play', uid, move });
      const summary = room.gameState.lastRound;
      if (summary && summary.round === roundStart.round) {
        rounds.push({ ...roundStart, winners: summary.winnerIds, reason: summary.reason });
        roundStart = { round: summary.round + 1, starter: currentPlayerId(room.gameState), plays: 0 };
      }
    }
  }
  if (room.status !== 'finished') throw new Error('自我對戰沒有在步數上限內結束');
  return { winner: room.gameState.winner, rounds, plays, room };
}
