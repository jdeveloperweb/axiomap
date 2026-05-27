import picomatch from 'picomatch';
import type { FileKind, Language } from '../domain/types.js';

const TS_EXTENSIONS = new Set(['.ts', '.tsx', '.mts', '.cts']);
const JS_EXTENSIONS = new Set(['.js', '.jsx', '.mjs', '.cjs']);
const PYTHON_EXTENSIONS = new Set(['.py', '.pyi']);

/** Maps a file extension (including the dot) to a {@link Language}. */
export function detectLanguage(extension: string): Language {
  const ext = extension.toLowerCase();
  if (TS_EXTENSIONS.has(ext)) return 'typescript';
  if (JS_EXTENSIONS.has(ext)) return 'javascript';
  if (PYTHON_EXTENSIONS.has(ext)) return 'python';
  if (ext === '.go') return 'go';
  if (ext === '.rs') return 'rust';
  if (ext === '.java') return 'java';
  return 'unknown';
}

const CONFIG_FILE_RE = /\.config\.[cm]?[jt]sx?$/i;
const GENERATED_FILE_RE = /\.generated\.[cm]?[jt]sx?$/i;

/**
 * Classifies a file by its repo-relative POSIX path using deterministic
 * heuristics (TDD §17.4). Test patterns come from configuration so projects
 * can override the defaults.
 */
export function classifyFile(
  relativePath: string,
  testMatcher: (path: string) => boolean,
): FileKind {
  if (testMatcher(relativePath) || relativePath.includes('/__tests__/')) {
    return 'test';
  }
  if (CONFIG_FILE_RE.test(relativePath)) {
    return 'config';
  }
  if (GENERATED_FILE_RE.test(relativePath) || relativePath.includes('/generated/')) {
    return 'generated';
  }
  if (
    relativePath.endsWith('.md') ||
    relativePath.startsWith('docs/') ||
    relativePath.includes('/docs/')
  ) {
    return 'documentation';
  }
  return 'source';
}

/** Compiles test glob patterns into a single matcher function. */
export function createTestMatcher(patterns: readonly string[]): (path: string) => boolean {
  if (patterns.length === 0) return () => false;
  return picomatch([...patterns]);
}
