import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/index.css';
import './styles/theme.css';

// 輸出版本號碼
console.log('🎮 Love Letter 桌遊 - v1.0.0');
console.log('📅 Build Date:', new Date().toISOString());

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
