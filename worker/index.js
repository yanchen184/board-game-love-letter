/**
 * 情書正式環境（Cloudflare Worker，love.yanchen.app）
 *
 * - 靜態檔：Vite 建置的 .site/（wrangler.toml 的 [assets]）
 * - /ws、/health：轉給單一 Durable Object（LoveHub）。房間、玩家所在房間、用過的票證 jti 都存在它的 storage。
 *   WebSocket 用 Hibernation API，連線的身分存在 attachment，DO 休眠後醒來仍認得。
 */

/* global WebSocketPair */
import { DurableObject } from 'cloudflare:workers';
import { createLobbyVerifier, DEFAULT_LOBBY_ORIGIN } from './lobbyTicket.js';
import { createLoveServer } from './loveServer.js';
import { withRange } from './rangeResponse.js';

const SWEEP_INTERVAL_MS = 60_000;

/** 瀏覽器帶的 Origin 必須和 Worker 同網域；沒有 Origin 的非瀏覽器客戶端仍要過票證驗證 */
function sameOrigin(request) {
  const origin = request.headers.get('Origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export class LoveHub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.server = createLoveServer({
      storage: ctx.storage,
      verify: createLobbyVerifier({ origin: env.LOBBY_ORIGIN || DEFAULT_LOBBY_ORIGIN }),
      sockets: {
        all: () => ctx.getWebSockets().map((ws) => ({ ws, session: ws.deserializeAttachment() })),
        send: (ws, message) => {
          try {
            ws.send(JSON.stringify(message));
          } catch {
            // 連線已關閉，關閉事件會另外處理
          }
        },
        setSession: (ws, session) => ws.serializeAttachment(session),
        close: (ws, code, reason) => {
          try {
            ws.close(code, reason);
          } catch {
            // 已關閉
          }
        },
      },
    });
  }

  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === '/health') return json(200, { status: 'ok' });
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return json(426, { error: 'Expected WebSocket upgrade' });
    if (!sameOrigin(request)) return json(403, { error: 'Origin not allowed' });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ connectedAt: Date.now() });
    await this.scheduleSweep();
    return new Response(null, { status: 101, webSocket: client });
  }

  async scheduleSweep() {
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + SWEEP_INTERVAL_MS);
  }

  async alarm() {
    if (await this.server.sweep()) await this.ctx.storage.setAlarm(Date.now() + SWEEP_INTERVAL_MS);
  }

  async webSocketMessage(ws, message) {
    await this.server.receive(ws, ws.deserializeAttachment(), message);
  }

  async webSocketClose(ws) {
    await this.server.disconnect(ws, ws.deserializeAttachment());
  }

  async webSocketError(ws) {
    await this.server.disconnect(ws, ws.deserializeAttachment());
  }
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/ws' || pathname === '/health') {
      return env.LOVE_HUB.get(env.LOVE_HUB.idFromName('global')).fetch(request);
    }
    if (pathname.startsWith('/media/')) return withRange(request, await env.ASSETS.fetch(request));
    return env.ASSETS.fetch(request);
  },
};
