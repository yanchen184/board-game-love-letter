import { fileURLToPath } from 'node:url';

// 用測試專用的 Firebase 模組取代連到正式專案的 src/config/firebase.js
export const firebaseAlias = {
  find: /^(\.\.\/)+config\/firebase$/,
  replacement: fileURLToPath(new URL('./firebase.js', import.meta.url)),
};

export const repoRoot = fileURLToPath(new URL('../../', import.meta.url));
