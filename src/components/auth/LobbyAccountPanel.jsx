import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import authService from '../../services/AuthService';
import { describeLobbyError, goToLobbyLogin, lobbySession } from '../../services/lobby';

/**
 * 遊戲王大廳帳號登入區：已登入大廳時一鍵進入，未登入時轉到大廳登入頁，連不上大廳時提示稍後再試
 */
const LobbyAccountPanel = ({ onLogin, disabled }) => {
  const [status, setStatus] = useState('checking'); // checking | signed-in | signed-out | unreachable
  const [lobbyUser, setLobbyUser] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    lobbySession()
      .then((user) => {
        if (!active) return;
        setLobbyUser(user);
        setStatus(user ? 'signed-in' : 'signed-out');
      })
      .catch((err) => {
        console.warn('無法取得大廳登入狀態', err);
        if (active) setStatus('unreachable');
      });
    return () => {
      active = false;
    };
  }, []);

  const enterWithLobby = async () => {
    setBusy(true);
    setError('');
    try {
      const user = await authService.signInWithLobby();
      onLogin(user.displayName);
    } catch (err) {
      console.error('大廳帳號登入失敗', err);
      setError(describeLobbyError(err));
      setBusy(false);
    }
  };

  const goLogin = async () => {
    setBusy(true);
    setError('');
    try {
      await goToLobbyLogin();
    } catch (err) {
      setError(describeLobbyError(err));
      setBusy(false);
    }
  };

  const buttonClass = `w-full py-3 px-6 rounded-xl font-display text-lg text-white shadow-lg
    bg-gradient-to-r from-royal-purple to-primary-600 border border-white/30
    transition-transform duration-100 active:scale-[0.97]
    disabled:opacity-60 disabled:cursor-not-allowed`;

  return (
    <section
      data-testid="lobby-account-panel"
      data-status={status}
      className="mb-4 p-4 rounded-2xl bg-white/10 border border-white/25 backdrop-blur-md text-royal-cream"
    >
      <p className="text-sm text-primary-100 mb-3">遊戲王大廳帳號：戰績與身分跨裝置保留</p>

      {status === 'checking' && <p role="status" className="text-sm">正在確認大廳登入狀態…</p>}

      {status === 'signed-in' && (
        <button type="button" data-testid="lobby-enter-button" className={buttonClass} onClick={enterWithLobby} disabled={busy || disabled}>
          {busy ? '登入中…' : `以大廳帳號「${lobbyUser.name}」進入`}
        </button>
      )}

      {status === 'signed-out' && (
        <button type="button" data-testid="lobby-login-button" className={buttonClass} onClick={goLogin} disabled={busy || disabled}>
          登入遊戲王大廳
        </button>
      )}

      {status === 'unreachable' && (
        <p data-testid="lobby-unreachable" className="text-sm">暫時連不到遊戲王大廳，請稍後重新整理再試。</p>
      )}

      {error && (
        <p data-testid="lobby-error" role="alert" className="mt-3 p-2 rounded-lg bg-red-100 text-red-700 text-sm">
          {error}
        </p>
      )}
    </section>
  );
};

LobbyAccountPanel.propTypes = {
  onLogin: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
};

LobbyAccountPanel.defaultProps = {
  disabled: false,
};

export default LobbyAccountPanel;
