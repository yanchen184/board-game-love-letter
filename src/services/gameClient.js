/**
 * 對局伺服器（love.yanchen.app/ws，Cloudflare Durable Object）的 WebSocket 客戶端。
 * 每次連線都向大廳要一張新票證送 AUTH；斷線後自動重連並恢復正在看的房間。
 */

import { lobbyTicket } from './lobby';

/** 伺服器回覆的錯誤，訊息可直接顯示給玩家 */
export class ServerError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ServerError';
  }
}

const REQUEST_TIMEOUT_MS = 15_000;
const PING_INTERVAL_MS = 25_000;
const RECONNECT_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 10_000];
const AUTH_REJECTED = 4401;

/** 預設連到同網域的 /ws；開發時 Vite 會把 /ws 轉給 wrangler dev */
export function defaultServerUrl(location = globalThis.location) {
  const configured = import.meta.env?.VITE_GAME_SERVER_URL;
  if (configured) return configured;
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
}

export class GameClient {
  /**
   * @param {{ url?: () => string, getTicket?: () => Promise<string>, WebSocketImpl?: typeof WebSocket,
   *           setTimer?: typeof setTimeout, clearTimer?: typeof clearTimeout }} [options]
   */
  constructor({
    url = () => defaultServerUrl(), getTicket = lobbyTicket, WebSocketImpl = globalThis.WebSocket,
    setTimer = (...args) => setTimeout(...args), clearTimer = (id) => clearTimeout(id),
  } = {}) {
    Object.assign(this, { url, getTicket, WebSocketImpl, setTimer, clearTimer });
    this.ws = null;
    this.user = null;
    this.seq = 0;
    this.pending = new Map();
    this.listeners = { lobby: new Set(), table: new Set(), status: new Set() };
    this.rooms = null;
    this.watching = null;
    this.wanted = false;
    this.attempt = 0;
    this.reconnectTimer = null;
    this.pingTimer = null;
  }

  /**
   * 連線並以大廳帳號登入
   * @returns {Promise<{user: {uid: string, name: string}, roomId: string|null}>}
   */
  async connect() {
    this.wanted = true;
    const ticket = await this.getTicket();
    const ws = await this.open();
    try {
      const result = await this.send(ws, 'AUTH', { ticket });
      this.user = result.user;
      this.attempt = 0;
      this.emit('status', 'online');
      if (this.watching) this.send(ws, 'WATCH', { roomId: this.watching }).catch(() => {});
      return result;
    } catch (error) {
      if (this.ws === ws) this.detach();
      throw error;
    }
  }

  open() {
    this.detach();
    return new Promise((resolve, reject) => {
      const ws = new this.WebSocketImpl(this.url());
      this.ws = ws;
      ws.onopen = () => resolve(ws);
      ws.onmessage = (event) => this.handle(event.data);
      ws.onclose = (event) => {
        if (this.ws !== ws) return;
        reject(new ServerError('無法連到對局伺服器，請稍後再試'));
        this.onDropped(event.code);
      };
    });
  }

  detach() {
    const { ws } = this;
    this.ws = null;
    this.clearTimer(this.pingTimer);
    this.pingTimer = null;
    if (ws) {
      ws.onopen = null;
      ws.onmessage = null;
      ws.onclose = null;
      if (ws.readyState <= 1) ws.close(1000, 'bye');
    }
    this.failPending('連線中斷，請稍候再試');
  }

  onDropped(code) {
    this.detach();
    if (!this.wanted || !this.user) return;
    if (code === AUTH_REJECTED) {
      this.emit('status', 'offline');
      return;
    }
    this.emit('status', 'reconnecting');
    const delay = RECONNECT_DELAYS_MS[Math.min(this.attempt, RECONNECT_DELAYS_MS.length - 1)];
    this.attempt += 1;
    this.clearTimer(this.reconnectTimer);
    this.reconnectTimer = this.setTimer(() => {
      this.connect().catch((error) => {
        console.warn('重新連線失敗', error);
        if (!this.ws) this.onDropped();
      });
    }, delay);
  }

  failPending(message) {
    this.pending.forEach(({ reject, timer }) => {
      this.clearTimer(timer);
      reject(new ServerError(message));
    });
    this.pending.clear();
  }

  handle(raw) {
    let message;
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }
    if (message.type === 'REPLY') {
      const entry = this.pending.get(message.id);
      if (!entry) return;
      this.pending.delete(message.id);
      this.clearTimer(entry.timer);
      if (message.ok) entry.resolve(message.data);
      else entry.reject(new ServerError(message.error));
    } else if (message.type === 'LOBBY') {
      this.rooms = message.rooms;
      this.emit('lobby', message.rooms);
    } else if (message.type === 'TABLE') {
      this.emit('table', message);
    }
  }

  send(ws, type, data = {}) {
    if (!ws || ws.readyState !== 1) return Promise.reject(new ServerError('連線中斷，請稍候再試'));
    this.seq += 1;
    const id = this.seq;
    return new Promise((resolve, reject) => {
      const timer = this.setTimer(() => {
        this.pending.delete(id);
        reject(new ServerError('伺服器沒有回應，請稍後再試'));
      }, REQUEST_TIMEOUT_MS);
      this.pending.set(id, { resolve, reject, timer });
      ws.send(JSON.stringify({ id, type, ...data }));
      this.schedulePing(ws);
    });
  }

  schedulePing(ws) {
    this.clearTimer(this.pingTimer);
    this.pingTimer = this.setTimer(() => {
      if (this.ws !== ws || ws.readyState !== 1) return;
      ws.send(JSON.stringify({ type: 'PING' }));
      this.schedulePing(ws);
    }, PING_INTERVAL_MS);
  }

  /** 已登入後的請求 */
  request(type, data = {}) {
    if (!this.user) return Promise.reject(new ServerError('請先登入'));
    return this.send(this.ws, type, data);
  }

  /** 開始或停止接收某個房間的即時畫面（null 停止） */
  watch(roomId) {
    this.watching = roomId;
    return this.request('WATCH', { roomId });
  }

  on(event, callback) {
    this.listeners[event].add(callback);
    return () => this.listeners[event].delete(callback);
  }

  emit(event, payload) {
    this.listeners[event].forEach((callback) => callback(payload));
  }

  close() {
    this.wanted = false;
    this.user = null;
    this.rooms = null;
    this.watching = null;
    this.clearTimer(this.reconnectTimer);
    this.detach();
  }
}

const gameClient = new GameClient();

export default gameClient;
