import { defineConfig } from 'vitest/config';
import { firebaseAlias, repoRoot } from './alias.js';

export default defineConfig({
  root: repoRoot,
  resolve: { alias: [firebaseAlias] },
  test: {
    environment: 'node',
    include: ['tests/current-state/*.check.js'],
    globalSetup: ['tests/current-state/loadRules.js'],
    testTimeout: 30000,
    fileParallelism: false,
  },
});
