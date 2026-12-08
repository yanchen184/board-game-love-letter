/**
 * L4 平衡指標：範圍定義見 docs/ACCEPTANCE.md G-1～G-5。
 * 用 npm run sim 執行時把報告寫到 docs/balance.json。
 */
import { writeFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { balanceReport } from '../services/balanceMetrics';

let report;

beforeAll(() => {
  report = balanceReport(200);
  if (process.env.npm_lifecycle_event === 'sim') writeFileSync('docs/balance.json', `${JSON.stringify(report, null, 2)}\n`);
}, 300_000);

describe('L4 平衡指標（每組 200 場，固定種子）', () => {
  it('G-1 每輪出牌數中位數：2 人 4–10、4 人 6–14，沒有 0 出牌的輪', () => {
    const two = report.random[2].playsPerRound;
    const four = report.random[4].playsPerRound;
    expect(two.median).toBeGreaterThanOrEqual(4);
    expect(two.median).toBeLessThanOrEqual(10);
    expect(four.median).toBeGreaterThanOrEqual(6);
    expect(four.median).toBeLessThanOrEqual(14);
    [2, 3, 4].forEach((n) => expect(report.random[n].playsPerRound.min).toBeGreaterThan(0));
  });

  it('G-2 記牌玩家對隨機玩家勝率 ≥ 65%', () => {
    expect(report.smartVsRandom.smartWinRate).toBeGreaterThanOrEqual(0.65);
  });

  it('G-3 2 人局本輪先手勝率 45%–60%', () => {
    expect(report.random[2].starterWinRate).toBeGreaterThanOrEqual(0.45);
    expect(report.random[2].starterWinRate).toBeLessThanOrEqual(0.6);
  });

  it('G-4 每種牌都被打出，衛兵猜測 2–8 都出現', () => {
    [2, 3, 4].forEach((n) => {
      expect(Object.keys(report.random[n].cardPlays).sort()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
      expect(Object.keys(report.random[n].guesses).sort()).toEqual(['2', '3', '4', '5', '6', '7', '8']);
    });
  });

  it('G-5 2 人整場輪數中位數 8–16', () => {
    expect(report.random[2].roundsPerGame).toBeGreaterThanOrEqual(8);
    expect(report.random[2].roundsPerGame).toBeLessThanOrEqual(16);
  });
});
