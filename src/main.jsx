import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/index.css';
import './styles/theme.css';

// 輸出版本號碼
console.log('🎮 Love Letter 桌遊 - v2.0.0 (Firebase 即時連線版)');
console.log('📅 Build Date:', new Date().toISOString());
console.log('🔥 Firebase Realtime Multiplayer Enabled');

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
