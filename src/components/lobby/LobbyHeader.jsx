import React from 'react';
import PropTypes from 'prop-types';

/** 大廳頂部導航：標題、玩家名稱、帳號類型與登出 */
const LobbyHeader = ({ playerName, isLobbyAccount, onLogout }) => (
  <header className="lobby-header bg-white/80 backdrop-blur-lg shadow-lg sticky top-0 z-40">
    <div className="container mx-auto px-6 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <h1 className="font-display text-3xl text-royal-purple">情書</h1>
          <span className="text-ink/60 font-japanese">Love Letter</span>
        </div>

        <nav className="flex items-center space-x-6">
          <div className="flex items-center space-x-3 ml-6 pl-6 border-l border-royal-gold/30">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-400 to-royal-purple flex items-center justify-center text-white font-display text-lg">
              {(playerName || 'G')[0].toUpperCase()}
            </div>
            <span className="font-body text-ink" data-testid="header-player-name">{playerName}</span>
            <span
              data-testid="account-badge"
              className={`px-2 py-0.5 rounded-full text-xs font-body ${
                isLobbyAccount ? 'bg-royal-purple text-white' : 'bg-ink/10 text-ink/70'
              }`}
            >
              {isLobbyAccount ? '大廳帳號' : '訪客'}
            </span>
            <button
              type="button"
              data-testid="logout-button"
              onClick={onLogout}
              className="ml-4 px-4 py-2 text-sm font-body text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-all"
            >
              登出
            </button>
          </div>
        </nav>
      </div>
    </div>
  </header>
);

LobbyHeader.propTypes = {
  playerName: PropTypes.string,
  isLobbyAccount: PropTypes.bool,
  onLogout: PropTypes.func.isRequired,
};

LobbyHeader.defaultProps = {
  playerName: '',
  isLobbyAccount: false,
};

export default LobbyHeader;
