import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@qozara/pwa-kit/vite': path.resolve(__dirname, 'src/vite/index.ts'),
      '@qozara/pwa-kit/update': path.resolve(__dirname, 'src/update/index.ts'),
      '@qozara/pwa-kit/agent-bridge': path.resolve(__dirname, 'src/agent-bridge/index.ts'),
      '@qozara/pwa-kit/sync': path.resolve(__dirname, 'src/shell/sync/index.ts'),
      '@qozara/pwa-kit/ai': path.resolve(__dirname, 'src/shell/ai/index.ts'),
      '@qozara/pwa-kit/shell': path.resolve(__dirname, 'src/shell/index.ts'),
      '@qozara/pwa-kit': path.resolve(__dirname, 'src/index.ts'),
    },
  },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
  },
});
