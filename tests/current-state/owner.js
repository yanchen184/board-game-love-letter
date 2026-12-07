import { mergeTable, splitRoom } from '../../src/services/onlineTable.js';

export const NAMESPACE = 'demo-love-letter';
const BASE = 'http://127.0.0.1:9672';

/** 以模擬器 owner 身分（略過安全規則）讀寫資料庫，只用來布置與檢查測試資料 */
export async function ownerFetch(path, { method = 'GET', body, auth = 'owner' } = {}) {
  const headers = auth ? { Authorization: `Bearer ${auth}` } : {};
  const response = await fetch(`${BASE}/${path}.json?ns=${NAMESPACE}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${method} ${path} 失敗：${response.status} ${await response.text()}`);
  return response.json();
}

/** 完整房間（含所有手牌與牌堆） */
export async function readRoom(roomId) {
  const table = await ownerFetch(`games/${roomId}`);
  return table ? mergeTable(table) : null;
}

export const writeRoom = (roomId, room) => ownerFetch(`games/${roomId}`, { method: 'PUT', body: splitRoom(room) });

function setPath(target, path, value) {
  const keys = path.split('/');
  const last = keys.pop();
  const parent = keys.reduce((node, key) => {
    if (node[key] === null || typeof node[key] !== 'object') node[key] = {};
    return node[key];
  }, target);
  if (value === null) delete parent[last];
  else parent[last] = value;
}

/**
 * 依 "gameState/players/uid/hand" 這類路徑改寫完整房間後寫回
 * @param {string} roomId
 * @param {Object<string, *>} updates - 值為 null 表示刪除
 */
export async function patchRoom(roomId, updates) {
  const room = structuredClone(await readRoom(roomId));
  Object.entries(updates).forEach(([path, value]) => setPath(room, path, value));
  await writeRoom(roomId, room);
}
