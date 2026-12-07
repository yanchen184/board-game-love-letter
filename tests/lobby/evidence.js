/**
 * 端對端實測的資料庫證據：把查詢與查出的列排成截圖；讀 wrangler dev 本機保存的 LoveHub storage。
 */
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { deserialize } from 'node:v8';
import { GAME_STATE } from './lobbyTarget.js';

const esc = (v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : String(v ?? 'NULL'))
  .replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

export function section(query, rows) {
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const body = rows.length
    ? `<table><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>${rows.map((r) => `<tr>${cols.map((c) => `<td>${esc(r[c])}</td>`).join('')}</tr>`).join('')}</table>`
    : '<p class="count">(0 列)</p>';
  return `<section><pre>${esc(query)}</pre>${body}<p class="count">${rows.length} 列</p></section>`;
}

export async function dbShot(browser, path, title, note, sections) {
  const html = `<!doctype html><meta charset="utf-8"><style>
body{font:14px/1.5 system-ui,"Microsoft JhengHei",sans-serif;background:#0f172a;color:#e2e8f0;margin:0;padding:28px}
h1{font-size:20px;margin:0 0 4px}p.note{color:#94a3b8;margin:0 0 20px}
section{background:#1e293b;border:1px solid #334155;border-radius:10px;padding:14px 16px;margin-bottom:16px}
pre{background:#020617;color:#7dd3fc;padding:10px 12px;border-radius:6px;margin:0 0 10px;white-space:pre-wrap;font:13px/1.45 Consolas,monospace}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #334155;padding:6px 8px;text-align:left;font:13px Consolas,"Microsoft JhengHei",monospace;word-break:break-all}
th{background:#334155}.count{color:#94a3b8;margin:8px 0 0;font-size:12px}</style>
<h1>${esc(title)}</h1><p class="note">${esc(note)}</p>${sections.join('')}`;
  const page = await browser.newPage({ viewport: { width: 1400, height: 400 } });
  await page.setContent(html);
  await page.screenshot({ path, fullPage: true });
  await page.close();
}

function sqliteFiles(dir) {
  const found = [];
  const walk = (current) => {
    for (const name of readdirSync(current)) {
      const path = join(current, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name.endsWith('.sqlite')) found.push(path);
    }
  };
  walk(dir);
  return found;
}

/** Durable Object 的 KV storage 存在 _cf_KV 表，值是 V8 序列化格式 */
function decodeValue(blob) {
  try {
    return deserialize(Buffer.from(blob));
  } catch {
    return null;
  }
}

function summarize(key, value) {
  if (key.startsWith('room:') && value) return `${value.name}｜${value.status}｜玩家 ${Object.keys(value.players ?? {}).length}`;
  if (key.startsWith('jti:')) return `已使用，到期 ${value}`;
  return JSON.stringify(value)?.slice(0, 80) ?? null;
}

export function readGameStorage() {
  const sql = 'SELECT key, value FROM _cf_KV ORDER BY key';
  for (const file of sqliteFiles(GAME_STATE)) {
    const db = new DatabaseSync(file, { readOnly: true });
    const hasKv = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = '_cf_KV'").get();
    if (hasKv) {
      const rows = db.prepare(sql).all().map(({ key, value }) => {
        const decoded = decodeValue(value);
        return { key, value: decoded, summary: summarize(key, decoded) };
      });
      db.close();
      return { file, sql, rows };
    }
    db.close();
  }
  throw new Error(`${GAME_STATE} 裡找不到 LoveHub 的 _cf_KV 表`);
}
