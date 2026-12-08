/**
 * 對局伺服器（love.yanchen.app/ws，Cloudflare Durable Object）的 WebSocket 客戶端。
 * 每次連線都向大廳要一張新票證送 AUTH；斷線後自動重連並恢復正在看的房間。
 * 連線嘗試超過 CONNECT_TIMEOUT_MS 視為失敗；PING 送出後 PONG_TIMEOUT_MS 內沒有任何訊息視為斷線。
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
const CONNECT_TIMEOUT_MS = 10_000;
const PING_INTERVAL_MS = 25_000;
const PONG_TIMEOUT_MS = 10_000;
const RECONNECT_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 10_000];
const AUTH_REJECTED = 4401;
const CONNECTION_LOST = '連線中斷，請稍候再試';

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
    this.listeners = {
      lobby: new Set(), table: new Set(), status: new Set(), resumed: new Set(),
    };
    this.rooms = null;
    this.watching = null;
    this.wanted = false;
    this.attempt = 0;
    this.reconnectTimer = null;
    this.pingTimer = null;
    this.ready = false;
    this.awaitingPong = false;
    this.generation = 0;
  }

  /**
   * 連線並以大廳帳號登入；取票證加開連線超過 CONNECT_TIMEOUT_MS 視為失敗
   * @returns {Promise<{user: {uid: string, name: string}, roomId: string|null}>}
   */
  async connect() {
    this.wanted = true;
    this.cancelReconnect();
    this.generation += 1;
    const { generation } = this;
    let deadline;
    const expired = new Promise((_, reject) => {
      deadline = this.setTimer(() => reject(new ServerError('連不上對局伺服器，請稍後再試')), CONNECT_TIMEOUT_MS);
    });
    try {
      const ticket = await Promise.race([this.getTicket(), expired]);
      if (generation !== this.generation) throw new ServerError(CONNECTION_LOST);
      const ws = await Promise.race([this.open(), expired]);
      this.clearTimer(deadline);
      const result = await this.send(ws, 'AUTH', { ticket });
      this.user = result.user;
      this.ready = true;
      this.attempt = 0;
      this.emit('status', 'online');
      if (this.watching) this.send(ws, 'WATCH', { roomId: this.watching }).catch(() => {});
      return result;
    } catch (error) {
      this.clearTimer(deadline);
      if (generation === this.generation) this.detach();
      throw error;
    }
  }

  open() {
    this.detach();
    return new Promise((resolve, reject) => {
      const ws = new this.WebSocketImpl(this.url());
      this.ws = ws;
      ws.onopen = () => resolve(ws);
      ws.onmessage = (event) => {
        this.awaitingPong = false;
        this.handle(event.data);
      };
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
    this.ready = false;
    this.awaitingPong = false;
    this.clearTimer(this.pingTimer);
    this.pingTimer = null;
    if (ws) {
      ws.onopen = null;
      ws.onmessage = null;
      ws.onclose = null;
      if (ws.readyState <= 1) ws.close(1000, 'bye');
    }
    this.failPending(CONNECTION_LOST);
  }

  onDropped(code) {
    this.detach();
    if (!this.wanted || !this.user) return;
    if (code === AUTH_REJECTED) {
      this.emit('status', 'offline');
      return;
    }
    this.scheduleReconnect();
  }

  scheduleReconnect() {
    this.emit('status', 'reconnecting');
    const delay = RECONNECT_DELAYS_MS[Math.min(this.attempt, RECONNECT_DELAYS_MS.length - 1)];
    this.attempt += 1;
    this.cancelReconnect();
    this.reconnectTimer = this.setTimer(() => {
      this.reconnectTimer = null;
      this.reconnect();
    }, delay);
  }

  cancelReconnect() {
    this.clearTimer(this.reconnectTimer);
    this.reconnectTimer = null;
  }

  /** 重連成功後發 resumed（帶伺服器記得的所在房間），失敗則照退避時間再排一次 */
  reconnect() {
    const attempt = this.connect();
    const { generation } = this;
    attempt
      .then((result) => this.emit('resumed', result))
      .catch((error) => {
        if (generation !== this.generation) return;
        console.warn('重新連線失敗', error);
        if (this.wanted && !this.ws && this.reconnectTimer === null) this.scheduleReconnect();
      });
  }

  /** 網路恢復或分頁回到前景：等待重連中就立刻重連，連線中就送 PING 確認還活著 */
  wake() {
    if (!this.wanted || !this.user) return;
    if (this.reconnectTimer !== null) {
      this.cancelReconnect();
      this.attempt = 0;
      this.reconnect();
    } else if (this.ready && !this.awaitingPong) {
      this.ping(this.ws);
    }
  }

  /**
   * 監聽瀏覽器的 online 與 visibilitychange，觸發 wake()
   * @returns {() => void} 取消監聽
   */
  listenToEnvironment(win, doc) {
    const onOnline = () => this.wake();
    const onVisible = () => {
      if (doc.visibilityState === 'visible') this.wake();
    };
    win.addEventListener('online', onOnline);
    doc.addEventListener('visibilitychange', onVisible);
    return () => {
      win.removeEventListener('online', onOnline);
      doc.removeEventListener('visibilitychange', onVisible);
    };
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
    if (!ws || ws.readyState !== 1) return Promise.reject(new ServerError(CONNECTION_LOST));
    this.seq += 1;
    const id = this.seq;
    return new Promise((resolve, reject) => {
      const timer = this.setTimer(() => {
        this.pending.delete(id);
        reject(new ServerError('伺服器沒有回應，請稍後再試'));
      }, REQUEST_TIMEOUT_MS);
      this.pending.set(id, { resolve, reject, timer });
      ws.send(JSON.stringify({ id, type, ...data }));
      if (!this.awaitingPong) this.schedulePing(ws);
    });
  }

  schedulePing(ws) {
    this.clearTimer(this.pingTimer);
    this.pingTimer = this.setTimer(() => this.ping(ws), PING_INTERVAL_MS);
  }

  /** 送 PING；PONG_TIMEOUT_MS 內沒收到任何訊息就當作斷線重連 */
  ping(ws) {
    if (this.ws !== ws || ws.readyState !== 1) return;
    this.awaitingPong = true;
    ws.send(JSON.stringify({ type: 'PING' }));
    this.clearTimer(this.pingTimer);
    this.pingTimer = this.setTimer(() => {
      if (this.ws !== ws) return;
      if (this.awaitingPong) this.onDropped();
      else this.schedulePing(ws);
    }, PONG_TIMEOUT_MS);
  }

  /** 已登入後的請求；重連中送出的請求等連回來再送，最多等 REQUEST_TIMEOUT_MS */
  async request(type, data = {}) {
    if (!this.user) throw new ServerError('請先登入');
    if (!this.ready && this.wanted) await this.whenOnline();
    return this.send(this.ws, type, data);
  }

  whenOnline() {
    return new Promise((resolve, reject) => {
      let off = () => {};
      const timer = this.setTimer(() => {
        off();
        reject(new ServerError(CONNECTION_LOST));
      }, REQUEST_TIMEOUT_MS);
      off = this.on('status', (status) => {
        if (status === 'reconnecting') return;
        off();
        this.clearTimer(timer);
        if (status === 'online') resolve();
        else reject(new ServerError('與對局伺服器的連線已中斷，請重新整理頁面'));
      });
    });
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
    this.cancelReconnect();
    this.detach();
  }
}

const gameClient = new GameClient();

if (typeof window !== 'undefined' && typeof document !== 'undefined') gameClient.listenToEnvironment(window, document);

export default gameClient;
