import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@qozara/pwa-update': path.resolve(__dirname, 'packages/pwa-update/src/index.ts'),
      '@qozara/pwa-vite': path.resolve(__dirname, 'packages/pwa-vite/src/index.ts'),
      '@qozara/pwa-agent-bridge': path.resolve(__dirname, 'packages/pwa-agent-bridge/src/index.ts'),
      '@qozara/pwa-shell/sync': path.resolve(__dirname, 'packages/pwa-shell/src/sync/index.ts'),
      '@qozara/pwa-shell/ai': path.resolve(__dirname, 'packages/pwa-shell/src/ai/index.ts'),
      '@qozara/pwa-shell': path.resolve(__dirname, 'packages/pwa-shell/src/index.ts'),
    },
  },
  test: {
    include: ['packages/*/tests/**/*.test.{ts,tsx}'],
  },
});
