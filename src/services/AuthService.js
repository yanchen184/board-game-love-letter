/**
 * Authentication Service
 * Handles Firebase Authentication operations
 */

import { auth, functions } from '../config/firebase';
import {
  signInAnonymously,
  signInWithCustomToken,
  signOut,
  onAuthStateChanged,
  updateProfile
} from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { isLobbyUid, lobbyLogout, lobbyTicket } from './lobby';

class AuthService {
  constructor() {
    this.currentUser = null;
    this.authStateListeners = [];
  }

  /**
   * 匿名登入
   * @param {string} displayName - 玩家顯示名稱
   */
  async signInAnonymous(displayName) {
    try {
      const userCredential = await signInAnonymously(auth);
      const user = userCredential.user;

      // 更新顯示名稱
      await updateProfile(user, {
        displayName: displayName
      });

      this.currentUser = {
        uid: user.uid,
        displayName: displayName,
        isAnonymous: user.isAnonymous
      };

      console.log('✅ Anonymous sign in successful:', this.currentUser);
      return this.currentUser;
    } catch (error) {
      console.error('❌ Anonymous sign in failed:', error);
      throw error;
    }
  }

  /**
   * 用遊戲王大廳帳號登入：向大廳要票證 → 伺服器驗票換自訂 token → 登入 Firebase
   * uid 為 lobby-<大廳帳號 id>，換電腦或登出再登入都是同一個身分
   */
  async signInWithLobby() {
    const ticket = await lobbyTicket();
    const { data } = await httpsCallable(functions, 'lobbyLogin')({ ticket });
    const { user } = await signInWithCustomToken(auth, data.token);
    this.currentUser = { uid: user.uid, displayName: data.name, isAnonymous: false };
    return this.currentUser;
  }

  isLobbyUser() {
    return isLobbyUid(auth.currentUser?.uid);
  }

  /**
   * 登出；大廳帳號同時登出大廳，避免回到登入頁又被自動帶回同一個帳號
   */
  async signOut() {
    try {
      if (this.isLobbyUser()) {
        await lobbyLogout().catch((error) => console.warn('大廳登出失敗', error));
      }
      await signOut(auth);
      this.currentUser = null;
      console.log('✅ Sign out successful');
    } catch (error) {
      console.error('❌ Sign out failed:', error);
      throw error;
    }
  }

  /**
   * 監聽認證狀態變化
   * @param {Function} callback - 回調函數
   */
  onAuthStateChange(callback) {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        this.currentUser = {
          uid: user.uid,
          displayName: user.displayName,
          isAnonymous: user.isAnonymous
        };
      } else {
        this.currentUser = null;
      }
      callback(this.currentUser);
    });

    this.authStateListeners.push(unsubscribe);
    return unsubscribe;
  }

  /**
   * 獲取當前用戶
   */
  getCurrentUser() {
    return this.currentUser || auth.currentUser;
  }

  /**
   * 檢查是否已登入
   */
  isAuthenticated() {
    return !!this.currentUser || !!auth.currentUser;
  }

  /**
   * 清理所有認證監聽器
   */
  cleanup() {
    this.authStateListeners.forEach(unsubscribe => unsubscribe());
    this.authStateListeners = [];
  }
}

// 創建單例實例
const authService = new AuthService();

export default authService;
