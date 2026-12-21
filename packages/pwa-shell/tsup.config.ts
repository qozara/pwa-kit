import { copyFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'tsup';

const packageDir = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    sync: 'src/sync/index.ts',
    ai: 'src/ai/index.ts',
  },
  format: ['esm'],
  dts: true,
  clean: true,
  external: ['react', 'react/jsx-runtime', 'react-dom'],
  onSuccess: async () => {
    copyFileSync(resolve(packageDir, 'src/styles.css'), resolve(packageDir, 'dist/styles.css'));
  },
});
