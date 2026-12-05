import { readFile } from 'node:fs/promises';
import { NAMESPACE } from './owner.js';

const RULES_FILE = new URL('../../database.rules.json', import.meta.url);
const RULES_ENDPOINT = `http://127.0.0.1:9672/.settings/rules.json?ns=${NAMESPACE}`;

/** 把 repo 的 database.rules.json 載入本機模擬器 */
export default async function loadRules() {
  const response = await fetch(RULES_ENDPOINT, {
    method: 'PUT',
    headers: { Authorization: 'Bearer owner' },
    body: await readFile(RULES_FILE, 'utf8'),
  });
  if (!response.ok) throw new Error(`載入規則失敗：${response.status} ${await response.text()}`);
}
