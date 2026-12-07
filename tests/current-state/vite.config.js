import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { firebaseAlias, repoRoot } from './alias.js';

export default defineConfig({
  root: repoRoot,
  cacheDir: 'node_modules/.cache/current-state-vite',
  plugins: [react()],
  resolve: { alias: [firebaseAlias] },
});
