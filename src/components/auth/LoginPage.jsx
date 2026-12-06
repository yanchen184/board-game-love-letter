import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import gsap from 'gsap';
import authService from '../../services/AuthService';
import LobbyAccountPanel from './LobbyAccountPanel';

const LoginPage = ({ onLogin }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    username: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // 生成隨機訪客名稱
  const generateGuestName = () => {
    const randomId = Math.floor(Math.random() * 9999) + 1;
    return `訪客_${randomId.toString().padStart(4, '0')}`;
  };

  // 訪客登入 - 使用 Firebase Anonymous Auth (帶降級方案)
  const handleGuestLogin = async () => {
    setLoading(true);
    setError('');

    try {
      const guestName = generateGuestName();

      // 嘗試使用 Firebase 認證
      try {
        const user = await authService.signInAnonymous(guestName);
        console.log('✅ Firebase Guest login successful:', user);
        onLogin(user.displayName);
      } catch (firebaseErr) {
        // Firebase 認證失敗，使用本地模式降級
        console.warn('⚠️ Firebase authentication failed, using local mode:', firebaseErr.code);

        if (firebaseErr.code === 'auth/configuration-not-found' ||
            firebaseErr.code === 'auth/operation-not-allowed') {
          console.log('🔄 Falling back to local mode (Firebase not configured)');
          console.log('💡 提示：請按照 FIREBASE_SETUP.md 完成 Firebase 設定以啟用即時連線功能');

          // 直接使用本地模式登入
          onLogin(guestName);
        } else {
          // 其他錯誤，顯示給用戶
          throw firebaseErr;
        }
      }
    } catch (err) {
      console.error('❌ Guest login failed:', err);
      setError('訪客登入失敗，請稍後再試');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // GSAP 櫻花飄落動畫
    gsap.to('.sakura-petal', {
      y: '100vh',
      x: 'random(-100, 100)',
      rotation: 360,
      duration: 'random(8, 15)',
      repeat: -1,
      ease: 'none',
      stagger: {
        each: 0.5,
        from: 'random',
      },
    });

    // 背景光暈動畫
    gsap.to('.glow-orb', {
      scale: 'random(1.2, 1.5)',
      opacity: 'random(0.3, 0.7)',
      duration: 'random(3, 5)',
      repeat: -1,
      yoyo: true,
      ease: 'power1.inOut',
      stagger: {
        each: 0.3,
      },
    });
  }, []);

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-royal-dark via-royal-purple to-primary-600">
      {/* 背景裝飾 */}
      <div className="absolute inset-0">
        {/* 櫻花花瓣 */}
        {[...Array(15)].map((_, i) => (
          <div
            key={i}
            className="sakura-petal absolute w-3 h-3 bg-primary-300 rounded-full opacity-60"
            style={{
              left: `${Math.random() * 100}%`,
              top: `-20px`,
            }}
          />
        ))}

        {/* 光暈效果 */}
        <div className="glow-orb absolute top-1/4 left-1/4 w-64 h-64 bg-primary-400 rounded-full filter blur-3xl opacity-30" />
        <div className="glow-orb absolute bottom-1/4 right-1/4 w-96 h-96 bg-royal-gold rounded-full filter blur-3xl opacity-20" />
      </div>

      {/* 主要內容 */}
      <div className="relative z-10 flex items-center justify-center min-h-screen p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="w-full max-w-md"
        >
          {/* Logo 和標題 */}
          <div className="text-center mb-8" data-testid="login-header">
            <motion.h1
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2, duration: 0.5 }}
              className="font-display text-5xl text-royal-cream mb-2"
              data-testid="game-title"
            >
              情書
            </motion.h1>
            <p className="font-japanese text-lg text-primary-200" data-testid="game-subtitle">
              Love Letter
            </p>
          </div>

          {/* 錯誤訊息 */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded-lg text-sm"
            >
              {error}
            </motion.div>
          )}

          <LobbyAccountPanel onLogin={onLogin} disabled={loading} />

          {/* 訪客快速登入 */}
          <motion.button
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.5 }}
            whileHover={{ scale: loading ? 1 : 1.05, boxShadow: loading ? "0 10px 25px rgba(225, 77, 127, 0.2)" : "0 20px 40px rgba(225, 77, 127, 0.4)" }}
            whileTap={{ scale: loading ? 1 : 0.95 }}
            onClick={handleGuestLogin}
            disabled={loading}
            data-testid="guest-login-button"
            className={`w-full py-4 px-6 mb-6 bg-gradient-to-r from-pink-500 via-primary-500 to-royal-purple
                     text-white font-display text-xl rounded-xl shadow-2xl
                     hover:shadow-3xl transform transition-all duration-300
                     border-2 border-white/30 backdrop-blur-sm
                     flex items-center justify-center gap-3
                     ${loading ? 'opacity-75 cursor-not-allowed' : ''}`}
          >
            {loading ? (
              <>
                <svg className="animate-spin h-6 w-6" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>登入中...</span>
              </>
            ) : (
              <>
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                <span>快速開始（訪客）</span>
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </>
            )}
          </motion.button>

          {/* 登入卡片 */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="bg-parchment/95 backdrop-blur-xl rounded-2xl shadow-2xl p-8 border border-royal-gold/30"
          >
            {/* 標籤切換 */}
            <div className="flex mb-6 bg-royal-cream rounded-lg p-1">
              <button
                data-testid="login-tab"
                onClick={() => setIsLogin(true)}
                className={`flex-1 py-2 px-4 rounded-md font-body text-sm transition-all duration-300 ${
                  isLogin
                    ? 'bg-royal-purple text-white shadow-lg'
                    : 'text-ink hover:text-royal-purple'
                }`}
              >
                登入
              </button>
              <button
                data-testid="register-tab"
                onClick={() => setIsLogin(false)}
                className={`flex-1 py-2 px-4 rounded-md font-body text-sm transition-all duration-300 ${
                  !isLogin
                    ? 'bg-royal-purple text-white shadow-lg'
                    : 'text-ink hover:text-royal-purple'
                }`}
              >
                註冊
              </button>
            </div>

            {/* 表單 */}
            <AnimatePresence mode="wait">
              <motion.form
                key={isLogin ? 'login' : 'register'}
                initial={{ opacity: 0, x: isLogin ? -20 : 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: isLogin ? 20 : -20 }}
                transition={{ duration: 0.3 }}
                className="space-y-4"
              >
                {!isLogin && (
                  <div className="group">
                    <label className="block text-sm font-body text-ink mb-1">
                      玩家暱稱
                    </label>
                    <input
                      data-testid="username-input"
                      type="text"
                      value={formData.username}
                      onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                      className="w-full px-4 py-3 rounded-lg border border-royal-gold/30 bg-white/50 backdrop-blur
                               focus:outline-none focus:border-royal-purple focus:ring-2 focus:ring-royal-purple/20
                               transition-all duration-300 font-body"
                      placeholder="輸入您的暱稱"
                    />
                  </div>
                )}

                <div className="group">
                  <label className="block text-sm font-body text-ink mb-1">
                    電子郵件
                  </label>
                  <input
                    data-testid="email-input"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-4 py-3 rounded-lg border border-royal-gold/30 bg-white/50 backdrop-blur
                             focus:outline-none focus:border-royal-purple focus:ring-2 focus:ring-royal-purple/20
                             transition-all duration-300 font-body"
                    placeholder="your@email.com"
                  />
                </div>

                <div className="group">
                  <label className="block text-sm font-body text-ink mb-1">
                    密碼
                  </label>
                  <input
                    data-testid="password-input"
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full px-4 py-3 rounded-lg border border-royal-gold/30 bg-white/50 backdrop-blur
                             focus:outline-none focus:border-royal-purple focus:ring-2 focus:ring-royal-purple/20
                             transition-all duration-300 font-body"
                    placeholder="••••••••"
                  />
                </div>

                <motion.button
                  data-testid="submit-button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="submit"
                  className="w-full py-3 px-6 bg-gradient-to-r from-primary-500 to-royal-purple
                           text-white font-display text-lg rounded-lg shadow-lg
                           hover:shadow-xl transform transition-all duration-300
                           hover:from-primary-600 hover:to-royal-purple"
                >
                  {isLogin ? '進入遊戲' : '創建帳號'}
                </motion.button>
              </motion.form>
            </AnimatePresence>

            {/* 分隔線 */}
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-royal-gold/20"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-parchment/95 text-ink/60 font-body">或使用帳號登入</span>
              </div>
            </div>
          </motion.div>

          {/* 裝飾性印章 */}
          <motion.div
            initial={{ opacity: 0, rotate: -180 }}
            animate={{ opacity: 1, rotate: 0 }}
            transition={{ delay: 0.6, duration: 0.8 }}
            className="absolute -bottom-10 -right-10 w-32 h-32"
          >
            <div className="w-full h-full bg-waxSeal rounded-full shadow-2xl flex items-center justify-center">
              <span className="font-display text-royal-cream text-2xl">愛</span>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
};

export default LoginPage;