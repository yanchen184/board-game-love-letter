/**
 * 用大廳票證換 Firebase 自訂登入 token。大廳帳號對應的 Firebase uid 是「lobby-<大廳帳號 id>」。
 */

import { TicketError } from './lobbyAuth.js';

export const LOBBY_UID_PREFIX = 'lobby-';
const LOBBY_ID_PATTERN = /^[A-Za-z0-9-]{1,64}$/;

export class LobbyLoginError extends Error {
  constructor(message) {
    super(message);
    this.name = 'LobbyLoginError';
  }
}

// 票證沒有 email_verified: true 時不把 email 寫進 Firebase 帳號，避免冒用他人 email 取得對應身分。
async function ensureUser(auth, uid, { name, email, emailVerified }) {
  try {
    return await auth.getUser(uid);
  } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error;
  }
  if (!email || !emailVerified) return auth.createUser({ uid, displayName: name });
  try {
    return await auth.createUser({ uid, displayName: name, email, emailVerified: true });
  } catch (error) {
    if (error.code !== 'auth/email-already-exists') throw error;
    return auth.createUser({ uid, displayName: name });
  }
}

/**
 * @param {{ ticket?: unknown }} data
 * @param {{
 *   verifier: { verify: (ticket: string) => Promise<{ id: string, name: string, email: string | null, emailVerified: boolean, jti: string, exp: number }> },
 *   auth: object,
 *   consumeTicket: (ticket: { jti: string, exp: number }) => Promise<boolean>,
 * }} deps - consumeTicket 第一次見到該 jti 時回傳 true，用過的回傳 false
 * @returns {Promise<{ token: string, uid: string, name: string }>}
 */
export async function lobbyLogin(data, { verifier, auth, consumeTicket }) {
  const ticket = data && data.ticket;
  if (typeof ticket !== 'string' || ticket === '') throw new LobbyLoginError('缺少大廳票證');

  let account;
  try {
    account = await verifier.verify(ticket);
  } catch (error) {
    if (error instanceof TicketError) throw new LobbyLoginError(error.message);
    throw error;
  }
  if (!LOBBY_ID_PATTERN.test(account.id)) throw new LobbyLoginError('票證帳號格式不符');
  if (!(await consumeTicket({ jti: account.jti, exp: account.exp }))) throw new LobbyLoginError('票證已使用過');

  const uid = `${LOBBY_UID_PREFIX}${account.id}`;
  const user = await ensureUser(auth, uid, account);
  if (user.displayName !== account.name) await auth.updateUser(uid, { displayName: account.name });
  const token = await auth.createCustomToken(uid, { lobby: true, lobbyName: account.name });
  return { token, uid, name: account.name };
}

/** 大廳帳號登入的請求用伺服器記下的大廳暱稱，不採用客戶端送來的名字。 */
export function playerNameFor(request, clientName) {
  const token = request.auth?.token;
  if (token?.lobby === true && typeof token.lobbyName === 'string' && token.lobbyName !== '') return token.lobbyName;
  return clientName;
}
