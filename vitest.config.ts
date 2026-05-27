import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const resolvePkg = (relativePath: string): string =>
  fileURLToPath(new URL(relativePath, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@axiomap/core': resolvePkg('./packages/core/src/index.ts'),
      '@axiomap/analyzer-typescript': resolvePkg(
        './packages/analyzer-typescript/src/index.ts',
      ),
      '@axiomap/analyzer-python': resolvePkg(
        './packages/analyzer-python/src/index.ts',
      ),
      '@axiomap/analyzer-java': resolvePkg('./packages/analyzer-java/src/index.ts'),
      '@axiomap/ai': resolvePkg('./packages/ai/src/index.ts'),
      '@axiomap/test-utils': resolvePkg('./packages/test-utils/src/index.ts'),
    },
  },
  test: {
    globals: false,
    include: ['packages/**/*.{test,spec}.ts'],
    exclude: ['**/dist/**', '**/node_modules/**'],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**/*.ts'],
      exclude: ['**/*.test.ts', '**/index.ts'],
    },
  },
});
