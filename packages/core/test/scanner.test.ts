import { describe, expect, it } from 'vitest';
import { createTempRepo } from '@axiomap/test-utils';
import {
  DEFAULT_TEST_PATTERNS,
  classifyFile,
  createTestMatcher,
  detectLanguage,
  discoverFiles,
} from '../src/index.js';

const include = ['src/**/*.{ts,tsx,js,jsx}'];

describe('detectLanguage', () => {
  it('maps extensions to languages', () => {
    expect(detectLanguage('.ts')).toBe('typescript');
    expect(detectLanguage('.tsx')).toBe('typescript');
    expect(detectLanguage('.mts')).toBe('typescript');
    expect(detectLanguage('.js')).toBe('javascript');
    expect(detectLanguage('.cjs')).toBe('javascript');
    expect(detectLanguage('.json')).toBe('unknown');
  });
});

describe('classifyFile', () => {
  const matcher = createTestMatcher(DEFAULT_TEST_PATTERNS);

  it('classifies tests, configs, generated and source files', () => {
    expect(classifyFile('src/order.test.ts', matcher)).toBe('test');
    expect(classifyFile('src/__tests__/order.ts', matcher)).toBe('test');
    expect(classifyFile('vite.config.ts', matcher)).toBe('config');
    expect(classifyFile('src/api.generated.ts', matcher)).toBe('generated');
    expect(classifyFile('docs/guide.md', matcher)).toBe('documentation');
    expect(classifyFile('src/domain/order.ts', matcher)).toBe('source');
  });
});

describe('discoverFiles', () => {
  it('includes matching source files and excludes heavy/sensitive dirs', () => {
    const repo = createTempRepo({
      'src/domain/order.ts': 'export const order = 1;',
      'src/http/server.ts': 'export const server = 1;',
      'src/order.test.ts': 'export const t = 1;',
      'node_modules/pkg/index.ts': 'export const x = 1;',
      'dist/bundle.js': 'export const y = 1;',
      '.env': 'SECRET=1',
      'secrets/token.ts': 'export const s = 1;',
    });
    try {
      const files = discoverFiles({
        rootPath: repo.root,
        include,
        testPatterns: DEFAULT_TEST_PATTERNS,
        respectGitignore: false,
      });
      const paths = files.map((f) => f.relativePath);

      expect(paths).toContain('src/domain/order.ts');
      expect(paths).toContain('src/http/server.ts');
      expect(paths).toContain('src/order.test.ts');

      expect(paths).not.toContain('node_modules/pkg/index.ts');
      expect(paths).not.toContain('dist/bundle.js');
      expect(paths).not.toContain('.env');
      expect(paths).not.toContain('secrets/token.ts');
    } finally {
      repo.cleanup();
    }
  });

  it('returns files sorted by relative path with correct metadata', () => {
    const repo = createTempRepo({
      'src/b.ts': 'export const b = 1;',
      'src/a.ts': 'export const a = 1;',
    });
    try {
      const files = discoverFiles({ rootPath: repo.root, include });
      expect(files.map((f) => f.relativePath)).toEqual(['src/a.ts', 'src/b.ts']);
      const first = files[0]!;
      expect(first.language).toBe('typescript');
      expect(first.kind).toBe('source');
      expect(first.sizeBytes).toBeGreaterThan(0);
      expect(first.imports).toEqual([]);
    } finally {
      repo.cleanup();
    }
  });

  it('respects .gitignore when enabled', () => {
    const repo = createTempRepo({
      'src/keep.ts': 'export const k = 1;',
      'src/ignored.ts': 'export const i = 1;',
      '.gitignore': 'src/ignored.ts\n',
    });
    try {
      const files = discoverFiles({
        rootPath: repo.root,
        include,
        respectGitignore: true,
      });
      const paths = files.map((f) => f.relativePath);
      expect(paths).toContain('src/keep.ts');
      expect(paths).not.toContain('src/ignored.ts');
    } finally {
      repo.cleanup();
    }
  });

  it('honors custom exclude globs', () => {
    const repo = createTempRepo({
      'src/keep.ts': 'export const k = 1;',
      'src/legacy/old.ts': 'export const o = 1;',
    });
    try {
      const files = discoverFiles({
        rootPath: repo.root,
        include,
        exclude: ['**/legacy/**'],
        respectGitignore: false,
      });
      const paths = files.map((f) => f.relativePath);
      expect(paths).toContain('src/keep.ts');
      expect(paths).not.toContain('src/legacy/old.ts');
    } finally {
      repo.cleanup();
    }
  });
});
