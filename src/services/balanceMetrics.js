/**
 * L4 平衡指標：用電腦玩家自我對戰量出輪長、勝率、先手優勢與出牌多樣性。
 */

import { randomBot, smartBot } from './bots';
import { playGame } from './selfPlay';

export function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const median = (xs) => {
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

const rate = (hits, total) => Math.round((hits / total) * 1000) / 1000;

function summarize(results) {
  const rounds = results.flatMap((r) => r.rounds);
  const plays = results.flatMap((r) => r.plays);
  const cardCounts = plays.reduce((m, p) => ({ ...m, [p.card]: (m[p.card] ?? 0) + 1 }), {});
  const guesses = plays.filter((p) => p.guess !== null)
    .reduce((m, p) => ({ ...m, [p.guess]: (m[p.guess] ?? 0) + 1 }), {});
  const lengths = rounds.map((r) => r.plays);
  return {
    games: results.length,
    rounds: rounds.length,
    playsPerRound: { min: Math.min(...lengths), median: median(lengths), max: Math.max(...lengths) },
    roundsPerGame: median(results.map((r) => r.rounds.length)),
    starterWinRate: rate(rounds.filter((r) => r.winners.includes(r.starter)).length, rounds.length),
    showdownRate: rate(rounds.filter((r) => r.reason === 'showdown').length, rounds.length),
    cardPlays: cardCounts,
    guesses,
  };
}

function run(games, playerCount, botsFor, seed) {
  return Array.from({ length: games }, (_, g) => playGame({
    playerCount, bots: botsFor(g), random: seeded(seed + g),
  }));
}

/**
 * @param {number} games - 每組對局場數
 * @returns {Object} 指標報告
 */
export function balanceReport(games = 200) {
  const byPlayers = Object.fromEntries([2, 3, 4].map((n) => [n, summarize(
    run(games, n, () => Array(n).fill(randomBot), 10_000 * n),
  )]));
  // Reason: 記牌玩家輪流坐先手與後手，排除座位影響
  const duel = run(games, 2, (g) => (g % 2 === 0 ? [smartBot, randomBot] : [randomBot, smartBot]), 90_000);
  const smartWins = duel.filter((r, g) => r.winner === (g % 2 === 0 ? 'p0' : 'p1')).length;
  const mirror = summarize(run(games, 2, () => [smartBot, smartBot], 70_000));
  return {
    random: byPlayers,
    smartVsRandom: { games, smartWinRate: rate(smartWins, games) },
    smartMirror2p: mirror,
  };
}
