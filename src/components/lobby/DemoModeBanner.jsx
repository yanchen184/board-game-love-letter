import React from 'react';
import PropTypes from 'prop-types';

/** Firebase 無法使用時的展示模式提示 */
const DemoModeBanner = ({ message }) => (
  <div className="container mx-auto px-6 pt-6">
    <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-lg shadow-md">
      <div className="flex items-start">
        <div className="flex-shrink-0">
          <svg className="h-6 w-6 text-yellow-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <div className="ml-3 flex-1">
          <p className="text-sm font-medium text-yellow-800">⚠️ 展示模式</p>
          <p className="mt-1 text-sm text-yellow-700">{message}</p>
          <div className="mt-2">
            <a
              href="https://github.com/yanchen184/board-game-love-letter/blob/main/FIREBASE_SETUP.md"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-yellow-800 hover:text-yellow-900 underline"
            >
              📖 查看設定教學 →
            </a>
          </div>
        </div>
      </div>
    </div>
  </div>
);

DemoModeBanner.propTypes = {
  message: PropTypes.string.isRequired,
};

export default DemoModeBanner;
