/**
 * 用左上角同步色塊校正錄影時間。色塊以 8 階灰度編碼「本頁第幾次 click」（mod 64），
 * 每個 click 找到錄影中第一次出現該編碼的影格，得到（牆鐘秒數, 影片秒數）配對，
 * 之後用分段線性內插把任何牆鐘時間換成影片時間。結果寫進 <take>/sync.json。
 *
 *   node tools/vdd/sync.mjs <take 資料夾>
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const LEVEL = 36;

function decode(dir, file) {
  const frames = [];
  for (const [index, x] of [[0, 3], [1, 15]].map(([i, left]) => [i, left])) {
    const out = execFileSync('ffmpeg', ['-v', 'error', '-i', join(dir, file), '-vf',
      `crop=6:6:${x}:3,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-`, '-f', 'null', '-'],
    { encoding: 'utf8', maxBuffer: 1 << 28 });
    let t = 0;
    let n = 0;
    for (const line of out.split('\n')) {
      const pts = line.match(/pts_time:([\d.]+)/);
      if (pts) t = Number(pts[1]);
      const y = line.match(/YAVG=([\d.]+)/);
      if (y) {
        // 錄影是 limited range（16–235），換回 0–255 再量化
        const full = Math.min(255, Math.max(0, (Number(y[1]) - 16) * (255 / 219)));
        frames[n] = frames[n] ?? { t, code: 0 };
        frames[n].code += Math.min(7, Math.round(full / LEVEL)) * (index ? 8 : 1);
        n += 1;
      }
    }
  }
  return frames;
}

export function toVideoTime(sync, wallMs) {
  const s = (wallMs - sync.start) / 1000;
  const p = sync.pairs;
  if (!p.length) return s;
  if (s <= p[0][0]) return s + (p[0][1] - p[0][0]);
  for (let i = 1; i < p.length; i += 1) {
    if (s <= p[i][0]) {
      const [x0, y0] = p[i - 1];
      const [x1, y1] = p[i];
      return y0 + ((s - x0) * (y1 - y0)) / (x1 - x0 || 1);
    }
  }
  return s + (p.at(-1)[1] - p.at(-1)[0]);
}

function main(dir) {
  const meta = JSON.parse(readFileSync(join(dir, 'events.json'), 'utf8'));
  const result = {};
  for (const video of meta.videos) {
    const id = `${video.player}-${video.role}`;
    const frames = decode(dir, video.file);
    const pairs = [];
    let from = 0;
    let offset = 0;
    for (const click of meta.clicks.filter((c) => c.page === id)) {
      const code = click.count % 64;
      const wall = (click.t - video.start) / 1000;
      // 只在上一個配對推得的位置前後 4 秒內找，編碼 mod 64 繞回時才不會配到下一圈；同一編碼需連續 2 格才算，避開卡頓雜訊
      const lo = wall + offset - 4;
      const hi = wall + offset + 4;
      const idx = frames.findIndex((f, i) => i >= from && f.t >= lo && f.t <= hi
        && f.code === code && frames[i + 1]?.code === code);
      if (idx < 0) continue;
      pairs.push([wall, frames[idx].t]);
      offset = frames[idx].t - wall;
      from = idx + 1;
    }
    const clicks = meta.clicks.filter((c) => c.page === id).length;
    const offsets = pairs.map(([w, v]) => v - w);
    result[id] = { file: video.file, start: video.start, duration: frames.at(-1)?.t ?? 0, clicks, matched: pairs.length, pairs };
    console.log(id, `clicks=${clicks} matched=${pairs.length}`,
      `offset ${offsets[0]?.toFixed(2)} → ${offsets.at(-1)?.toFixed(2)}`,
      `maxStep ${Math.max(0, ...offsets.slice(1).map((o, i) => Math.abs(o - offsets[i]))).toFixed(2)}`);
  }
  writeFileSync(join(dir, 'sync.json'), `${JSON.stringify(result, null, 2)}\n`);
}

if (process.argv[1]?.endsWith('sync.mjs')) main(process.argv[2]);
