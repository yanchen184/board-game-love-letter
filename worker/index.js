/**
 * 情書正式環境（Cloudflare Worker，love.yanchen.app）
 *
 * - 靜態檔：Vite 建置的 .site/（wrangler.toml 的 [assets]）
 * - /ws、/health：轉給單一 Durable Object（LoveHub）。房間、玩家所在房間、用過的票證 jti 都存在它的 storage。
 *   WebSocket 用 Hibernation API，連線的身分存在 attachment，DO 休眠後醒來仍認得。
 */

import { DurableObject } from 'cloudflare:workers';
import { createLobbyVerifier, DEFAULT_LOBBY_ORIGIN } from './lobbyTicket.js';
import { createLoveServer } from './loveServer.js';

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
    if (pathname === '/health') return json(200, { status: 'ok', connections: this.ctx.getWebSockets().length });
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return json(426, { error: 'Expected WebSocket upgrade' });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(null);
    return new Response(null, { status: 101, webSocket: client });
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
    return env.ASSETS.fetch(request);
  },
};
