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

/** A `test`/`tests`/`__tests__` directory segment, anywhere in the path. */
const TEST_DIR_RE = /(?:^|\/)(?:tests?|__tests__)\//;
/** Per-language test file conventions (Java/Kotlin, Python, Go, Ruby). */
const TEST_FILE_RE = /(?:Test|Tests|IT|Spec)\.(?:java|kt)$|(?:^|\/)test_[^/]+\.py$|_test\.(?:py|go)$/;

/** True when a file is a test by config patterns or built-in conventions. */
function isTestFile(
  relativePath: string,
  testMatcher: (path: string) => boolean,
): boolean {
  return (
    testMatcher(relativePath) ||
    TEST_DIR_RE.test(relativePath) ||
    TEST_FILE_RE.test(relativePath)
  );
}

/**
 * Classifies a file by its repo-relative POSIX path using deterministic
 * heuristics (TDD §17.4). Test detection combines the configured patterns with
 * built-in directory/file conventions (`src/test/**`, `*Test.java`, `test_*.py`,
 * `*_test.go`, `__tests__`), so tests are recognized across languages.
 */
export function classifyFile(
  relativePath: string,
  testMatcher: (path: string) => boolean,
): FileKind {
  if (isTestFile(relativePath, testMatcher)) {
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
