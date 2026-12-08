/**
 * 把 record.mjs 的錄影剪成成片：左邊玩家 A（桌機）、右邊玩家 B（手機）、下方字幕列。
 * 每一段用 sync.json 把牌局事件的牆鐘時間換成各自錄影的時間，兩個視角同步播放；
 * 快轉段在畫面上標明倍率。
 *
 *   node tools/vdd/compose.mjs <take 資料夾> <acceptance|promo> <輸出 mp4>
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { toVideoTime } from './sync.mjs';
import { acceptancePlan, promoPlan } from './plans.mjs';

const [dir, kind, output] = process.argv.slice(2);
if (!dir || !['acceptance', 'promo'].includes(kind) || !output) {
  console.error('用法：node tools/vdd/compose.mjs <take 資料夾> <acceptance|promo> <輸出 mp4>');
  process.exit(2);
}
const meta = JSON.parse(readFileSync(join(dir, 'events.json'), 'utf8'));
const sync = JSON.parse(readFileSync(join(dir, 'sync.json'), 'utf8'));
const work = resolve(dir, `build-${kind}`);
mkdirSync(work, { recursive: true });

const FONT = 'C\\:/Windows/Fonts/msjhbd.ttc';
const W = 1920;
const H = 1080;
const FPS = 30;
const A_BOX = { x: 60, y: 110, w: 1280, h: 720 };
const B_BOX = { x: 1440, y: 110, w: 420, h: 909 };
const BG = '0x1b1530';

let textCount = 0;
/** drawtext 的文字一律寫進檔案，避開 filter 跳脫 */
function textFile(text) {
  textCount += 1;
  const file = join(work, `t${textCount}.txt`);
  writeFileSync(file, text);
  return file.replace(/\\/g, '/').replace(':', '\\:');
}

function drawText(text, { x, y, size, color = 'white', box = false, from = null, to = null }) {
  const enable = from === null ? '' : `:enable='between(t,${from.toFixed(2)},${to.toFixed(2)})'`;
  const boxOpt = box ? ':box=1:boxcolor=0x000000@0.55:boxborderw=18' : '';
  return `drawtext=fontfile='${FONT}':textfile='${textFile(text)}':fontsize=${size}:fontcolor=${color}:x=${x}:y=${y}${boxOpt}${enable}`;
}

function run(args) {
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
}

/** 標題卡／結尾卡：純色背景加文字 */
function card(index, { lines, duration }) {
  const out = join(work, `seg${String(index).padStart(2, '0')}.mp4`);
  const filters = lines.map((line) => drawText(line.text, {
    x: '(w-text_w)/2', y: line.y, size: line.size, color: line.color ?? 'white',
  }));
  filters.push(`fade=in:st=0:d=0.4,fade=out:st=${(duration - 0.4).toFixed(2)}:d=0.4`);
  run(['-f', 'lavfi', '-i', `color=c=${BG}:s=${W}x${H}:r=${FPS}:d=${duration}`,
    '-f', 'lavfi', '-i', `anullsrc=r=48000:cl=stereo`, '-t', String(duration),
    '-vf', filters.join(','), '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-shortest', out]);
  return out;
}

/** 一段雙視角畫面：wall 時間區間 [from, to]（毫秒），speed 倍速 */
function clip(index, seg) {
  const out = join(work, `seg${String(index).padStart(2, '0')}.mp4`);
  const duration = (seg.to - seg.from) / 1000 / seg.speed;
  const inputs = [];
  const chains = [];
  ['A', 'B'].forEach((player, i) => {
    const role = seg.role?.[player] ?? seg.role ?? 'game';
    const s = sync[`${player}-${role}`];
    const v0 = Math.max(0, toVideoTime(s, seg.from));
    const v1 = Math.min(s.duration, toVideoTime(s, seg.to));
    inputs.push('-ss', v0.toFixed(3), '-t', (v1 - v0).toFixed(3), '-i', join(dir, s.file));
    const box = player === 'A' ? A_BOX : B_BOX;
    // 上緣 14px 是同步色塊，裁掉；兩支錄影各自的時間壓縮不同，各自伸縮到同一個輸出長度才會同步
    const factor = duration / Math.max(0.1, v1 - v0);
    chains.push(`[${i}:v]setpts=(PTS-STARTPTS)*${factor.toFixed(5)},fps=${FPS},crop=iw:ih-14:0:14,scale=${box.w}:-2:flags=lanczos[p${player}]`);
  });
  const layers = [
    `color=c=${BG}:s=${W}x${H}:r=${FPS}:d=${duration.toFixed(3)}[bg]`,
    ...chains,
    `[bg][pA]overlay=${A_BOX.x}:${A_BOX.y}:shortest=1[l1]`,
    `[l1][pB]overlay=${B_BOX.x}:${B_BOX.y}:shortest=1[l2]`,
  ];
  const texts = [
    drawText('玩家 A・桌機 1280×720', { x: A_BOX.x, y: 52, size: 34, color: '0xf0e6ff' }),
    drawText('玩家 B・手機 390×844', { x: B_BOX.x, y: 52, size: 34, color: '0xf0e6ff' }),
    drawText(seg.title, { x: A_BOX.x, y: 870, size: 46 }),
  ];
  if (seg.speed !== 1) {
    texts.push(drawText(`快轉 ×${seg.speed}`, { x: A_BOX.x + A_BOX.w - 300, y: 52, size: 36, color: '0xffd34d' }));
  }
  const caps = (seg.captions ?? [])
    .map((cap) => ({ ...cap, at: Math.max(0, (cap.t - seg.from) / 1000 / seg.speed - 0.2) }))
    .sort((x, y) => x.at - y.at);
  caps.forEach((cap, i) => {
    // 同一位置一次只顯示一句：下一句出現時這句就收掉
    const end = Math.min(duration, cap.at + (cap.hold ?? 2.4), caps[i + 1]?.at ?? Infinity);
    if (end - cap.at < 1) return; // 不到 1 秒讀不完，寧可不顯示
    texts.push(drawText(cap.text, { x: A_BOX.x, y: 944, size: 40, color: '0xffe9a8', from: cap.at, to: end }));
  });
  if (seg.note) texts.push(drawText(seg.note, { x: A_BOX.x, y: 1010, size: 28, color: '0xbfb3d9' }));
  const graph = `${layers.join(';')};[l2]${texts.join(',')}[v]`;
  const script = join(work, `seg${index}.filter`);
  writeFileSync(script, graph);
  run([...inputs, '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo',
    '-filter_complex_script', script, '-map', '[v]', '-map', '2:a', '-t', duration.toFixed(3),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', out]);
  return out;
}

const plan = (kind === 'acceptance' ? acceptancePlan : promoPlan)(meta);
const parts = plan.map((seg, i) => {
  console.log(`seg${i} ${seg.type} ${seg.title ?? seg.lines?.[0]?.text ?? ''} ${seg.speed ? `×${seg.speed}` : ''}`);
  return seg.type === 'card' ? card(i, seg) : clip(i, seg);
});
const list = join(work, 'list.txt');
writeFileSync(list, parts.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n'));
run(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', join(work, 'master.mp4')]);
// 成片：寬 1280、兩階段壓縮控制在 15 MB 內
const dur = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', join(work, 'master.mp4')], { encoding: 'utf8' }));
const kbps = Math.floor((13 * 8 * 1024) / dur) - 64;
const common = ['-i', join(work, 'master.mp4'), '-vf', 'scale=1280:-2:flags=lanczos', '-c:v', 'libx264', '-preset', 'slow', '-b:v', `${kbps}k`, '-pix_fmt', 'yuv420p'];
run([...common, '-pass', '1', '-passlogfile', join(work, 'pass'), '-an', '-f', 'mp4', 'NUL']);
run([...common, '-pass', '2', '-passlogfile', join(work, 'pass'), '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', output]);
console.log(`done ${output} ${dur.toFixed(1)}s ${kbps}kbps`);
