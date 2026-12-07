/**
 * 遊戲王大廳帳號：載入大廳 SDK（/sdk/yc-game-auth.js），並整理錯誤訊息。
 */

/** 大廳 games.json 的遊戲 id，也是票證的 aud；與 worker/lobbyTicket.js 的 LOBBY_AUDIENCE 一致 */
export const LOBBY_GAME_ID = 'love-letter';
export const DEFAULT_LOBBY_ORIGIN = 'https://game.yanchen.app';

export function lobbyOrigin(configured) {
  const origin = String(configured ?? '').trim().replace(/\/+$/, '');
  return origin || DEFAULT_LOBBY_ORIGIN;
}

/** 對局伺服器拒絕時回傳伺服器的原因（例如「票證不是給這款遊戲的」），其餘錯誤給通用訊息 */
export function describeLobbyError(error) {
  if (error?.name === 'ServerError') return error.message;
  // 大廳 SDK 的錯誤帶 HTTP status，message 是大廳給的中文原因
  if (error instanceof Error && typeof error.status === 'number') return error.message;
  return '無法連到遊戲王大廳，請稍後再試';
}

export const LOBBY_ORIGIN = lobbyOrigin(import.meta.env?.VITE_LOBBY_ORIGIN);

let sdkPromise = null;

function loadSdk() {
  sdkPromise ??= import(/* @vite-ignore */ `${LOBBY_ORIGIN}/sdk/yc-game-auth.js`).catch((error) => {
    sdkPromise = null;
    throw error;
  });
  return sdkPromise;
}

/** 目前登入大廳的玩家 { id, name }；沒登入回 null，連不上大廳時丟出錯誤 */
export async function lobbySession() {
  return (await (await loadSdk()).session()).user;
}

/** 向大廳要一張給情書的短效票證 */
export async function lobbyTicket() {
  return (await (await loadSdk()).ticket(LOBBY_GAME_ID)).ticket;
}

/** 轉到大廳登入頁，登入後回到目前網址 */
export async function goToLobbyLogin() {
  window.location.assign((await loadSdk()).loginUrl(window.location.href));
}

export async function lobbyLogout() {
  await (await loadSdk()).logout();
}
