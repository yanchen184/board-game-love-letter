/**
 * 登入狀態：身分只有遊戲王大廳帳號。對局伺服器驗大廳票證後回傳 uid（lobby-<大廳帳號 id>）。
 */

import gameClient from './gameClient';
import { lobbyLogout, lobbySession } from './lobby';

class AuthService {
  constructor() {
    this.currentUser = null;
  }

  /**
   * 用大廳帳號連上對局伺服器
   * @returns {Promise<{uid: string, displayName: string, roomId: string|null}>}
   */
  async signInWithLobby() {
    const { user, roomId } = await gameClient.connect();
    this.currentUser = { uid: user.uid, displayName: user.name };
    return { ...this.currentUser, roomId };
  }

  /**
   * 頁面載入時：已登入大廳就直接連上，回傳使用者與所在房間；沒登入回 null
   * @returns {Promise<{uid: string, displayName: string, roomId: string|null}|null>}
   */
  async restore() {
    if (!(await lobbySession())) return null;
    return this.signInWithLobby();
  }

  /** 登出對局伺服器與大廳，避免回到登入頁又被自動帶回同一個帳號 */
  async signOut() {
    gameClient.close();
    this.currentUser = null;
    await lobbyLogout().catch((error) => console.warn('大廳登出失敗', error));
  }

  getCurrentUser() {
    return this.currentUser;
  }

  isAuthenticated() {
    return Boolean(this.currentUser);
  }
}

const authService = new AuthService();

export default authService;
