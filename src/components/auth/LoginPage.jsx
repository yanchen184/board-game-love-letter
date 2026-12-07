import React, { useEffect } from 'react';
import PropTypes from 'prop-types';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import LobbyAccountPanel from './LobbyAccountPanel';

/** 登入頁：情書統一由遊戲王大廳帳號登入 */
const LoginPage = ({ onLogin }) => {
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

          <LobbyAccountPanel onLogin={onLogin} />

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

LoginPage.propTypes = {
  onLogin: PropTypes.func.isRequired,
};

export default LoginPage;