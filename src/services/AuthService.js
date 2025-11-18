/**
 * Authentication Service
 * Handles Firebase Authentication operations
 */

import { auth } from '../config/firebase';
import {
  signInAnonymously,
  signOut,
  onAuthStateChanged,
  updateProfile
} from 'firebase/auth';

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
   * 登出
   */
  async signOut() {
    try {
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
