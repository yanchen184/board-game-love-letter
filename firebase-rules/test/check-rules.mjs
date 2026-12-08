/**
 * Emulator check for the deny-all rules in ../database.rules.json and ../firestore.rules.
 * Run from the repo root: npm run test:rules
 *
 * Each service runs a control step first: rules that allow only uid `player-1` are loaded,
 * the user token must pass them and must still be refused elsewhere. This shows the token is
 * read as that user (not as admin, not as anonymous), so the later "user is denied" results
 * come from the deny-all rules.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const projectId = process.env.GCLOUD_PROJECT;
const dbHost = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
const fsHost = process.env.FIRESTORE_EMULATOR_HOST;
assert.ok(projectId && dbHost && fsHost, 'run inside firebase emulators:exec (database + firestore)');

const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const userToken = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
  iss: `https://securetoken.google.com/${projectId}`,
  aud: projectId,
  sub: 'player-1',
  user_id: 'player-1',
  iat: now,
  exp: now + 3600,
  auth_time: now,
  firebase: { sign_in_provider: 'anonymous', identities: {} },
})}.`;

const OWNER = { authorization: 'Bearer owner' };
const USER = { authorization: `Bearer ${userToken}` };

const results = [];
async function check(name, fn) {
  await fn();
  results.push(name);
  console.log(`PASS ${name}`);
}

async function req(url, { method = 'GET', headers = {}, body } = {}) {
  const res = await fetch(url, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, text: await res.text() };
}

// ---------- Realtime Database ----------
const ns = `${projectId}-default-rtdb`;
// RTDB emulator treats any Authorization header as admin; a user token goes in `auth=`.
const rtdb = (p, token) => `http://${dbHost}/${p}.json?ns=${ns}${token ? `&auth=${token}` : ''}`;
const rtdbRules = (rules) => req(rtdb('.settings/rules'), { method: 'PUT', headers: OWNER, body: rules });
const denyRtdb = JSON.parse(fs.readFileSync(path.join(root, 'database.rules.json'), 'utf8'));

await check('RTDB control: user token is read as player-1, not as admin', async () => {
  const onlyPlayer1 = { rules: { rooms: { '.read': "auth.uid === 'player-1'", '.write': "auth.uid === 'player-1'" } } };
  assert.equal((await rtdbRules(onlyPlayer1)).status, 200);
  assert.equal((await req(rtdb('rooms/r1', userToken), { method: 'PUT', body: { v: 1 } })).status, 200);
  assert.equal((await req(rtdb('rooms/r1', userToken))).status, 200);
  assert.equal((await req(rtdb('', userToken))).status, 401);
  assert.equal((await req(rtdb('rooms/r1'))).status, 401);
});

await check('RTDB deny-all rules loaded', async () => {
  assert.equal((await rtdbRules(denyRtdb)).status, 200);
  const got = await req(rtdb('.settings/rules'), { headers: OWNER });
  assert.deepEqual(JSON.parse(got.text), denyRtdb);
});

for (const [who, token] of [['anonymous', undefined], ['signed-in user', userToken]]) {
  await check(`RTDB ${who}: read root denied`, async () => {
    assert.equal((await req(rtdb('', token))).status, 401);
  });
  await check(`RTDB ${who}: read existing room denied`, async () => {
    assert.equal((await req(rtdb('rooms/r1', token))).status, 401);
  });
  await check(`RTDB ${who}: write denied`, async () => {
    assert.equal((await req(rtdb('rooms/r2', token), { method: 'PUT', body: { v: 2 } })).status, 401);
  });
}

// ---------- Firestore ----------
const fsBase = `http://${fsHost}/v1/projects/${projectId}/databases/(default)/documents`;
const fsRules = (source) => req(`http://${fsHost}/emulator/v1/projects/${projectId}:securityRules`, {
  method: 'PUT',
  body: { rules: { files: [{ name: 'firestore.rules', content: source }] } },
});
const doc = { fields: { v: { integerValue: '1' } } };

await check('Firestore control: user token is read as player-1, not as admin', async () => {
  const onlyPlayer1 = "rules_version = '2';\nservice cloud.firestore { match /databases/{d}/documents { match /rooms/{r} { allow read, write: if request.auth.uid == 'player-1'; } } }";
  assert.equal((await fsRules(onlyPlayer1)).status, 200);
  assert.equal((await req(`${fsBase}/rooms?documentId=r1`, { method: 'POST', headers: USER, body: doc })).status, 200);
  assert.equal((await req(`${fsBase}/rooms/r1`, { headers: USER })).status, 200);
  assert.equal((await req(`${fsBase}/other/x`, { headers: USER })).status, 403);
  assert.equal((await req(`${fsBase}/rooms/r1`)).status, 403);
});

await check('Firestore deny-all rules loaded', async () => {
  assert.equal((await fsRules(fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8'))).status, 200);
});

for (const [who, headers] of [['anonymous', {}], ['signed-in user', USER]]) {
  await check(`Firestore ${who}: read existing doc denied`, async () => {
    assert.equal((await req(`${fsBase}/rooms/r1`, { headers })).status, 403);
  });
  await check(`Firestore ${who}: list denied`, async () => {
    assert.equal((await req(`${fsBase}/rooms`, { headers })).status, 403);
  });
  await check(`Firestore ${who}: create denied`, async () => {
    const res = await req(`${fsBase}/rooms?documentId=r2`, { method: 'POST', headers, body: doc });
    assert.equal(res.status, 403);
  });
}

console.log(`\n${results.length} checks passed`);
