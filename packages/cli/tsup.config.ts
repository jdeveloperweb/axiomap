import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  dts: false,
  clean: true,
  sourcemap: true,
  target: 'node20',
  // Keep workspace and third-party deps external; each package resolves its
  // own dependencies at runtime. Avoids bundling CJS deps (yaml, fast-glob)
  // into the ESM binary, which breaks their dynamic `require` interop.
  banner: {
    js: '#!/usr/bin/env node',
  },
});
