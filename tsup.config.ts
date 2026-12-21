import { copyFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'tsup';

const rootDir = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    vite: 'src/vite/index.ts',
    update: 'src/update/index.ts',
    'agent-bridge': 'src/agent-bridge/index.ts',
    shell: 'src/shell/index.ts',
    sync: 'src/shell/sync/index.ts',
    ai: 'src/shell/ai/index.ts',
  },
  format: ['esm'],
  dts: true,
  clean: true,
  external: ['react', 'react/jsx-runtime', 'react-dom', 'vite'],
  onSuccess: async () => {
    copyFileSync(resolve(rootDir, 'src/shell/styles.css'), resolve(rootDir, 'dist/styles.css'));
  },
});
