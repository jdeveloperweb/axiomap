import { statSync } from 'node:fs';
import { extname, join } from 'node:path';
import fg from 'fast-glob';
import type { SourceFile } from '../domain/types.js';
import { ScanError } from '../errors.js';
import { toPosix } from '../paths.js';
import { classifyFile, createTestMatcher, detectLanguage } from './classify.js';
import { createGitignoreFilter } from './gitignore.js';

/**
 * Globs that are always excluded regardless of configuration, to protect
 * secrets and avoid scanning heavy/irrelevant directories (TDD §26.2).
 */
export const ALWAYS_IGNORE = [
  '**/.git/**',
  '**/node_modules/**',
  '**/dist/**',
  '**/build/**',
  '**/out/**',
  '**/.next/**',
  '**/target/**',
  '**/vendor/**',
  '**/.venv/**',
  '**/__pycache__/**',
  '**/coverage/**',
  '**/.env',
  '**/.env.*',
  '**/*.pem',
  '**/*.key',
  '**/secrets/**',
] as const;

export interface DiscoverFilesOptions {
  /** Absolute path to the repository root. */
  rootPath: string;
  /** Include globs (POSIX). */
  include: readonly string[];
  /** Exclude globs (POSIX), merged with {@link ALWAYS_IGNORE}. */
  exclude?: readonly string[];
  /** Test classification patterns. */
  testPatterns?: readonly string[];
  /** Whether to drop files ignored by the repo's root `.gitignore`. Default true. */
  respectGitignore?: boolean;
}

/**
 * Discovers source files under `rootPath` matching `include`, honoring
 * `exclude`, the always-on sensitive ignores and (optionally) `.gitignore`.
 *
 * Returns lightweight {@link SourceFile} records (with empty `imports`); the
 * language analyzer populates import edges in a later step. Results are sorted
 * by relative path for deterministic output.
 */
export function discoverFiles(options: DiscoverFilesOptions): SourceFile[] {
  const {
    rootPath,
    include,
    exclude = [],
    testPatterns = [],
    respectGitignore = true,
  } = options;

  let matches: string[];
  try {
    matches = fg.sync([...include], {
      // fast-glob requires a POSIX-style cwd; an absolute Windows path with
      // backslashes silently matches nothing.
      cwd: toPosix(rootPath),
      ignore: [...exclude, ...ALWAYS_IGNORE],
      onlyFiles: true,
      dot: false,
      followSymbolicLinks: false,
      unique: true,
    });
  } catch (error) {
    throw new ScanError(`Failed to discover files under ${toPosix(rootPath)}.`, {
      cause: error,
    });
  }

  const keep = respectGitignore ? createGitignoreFilter(rootPath) : () => true;
  const testMatcher = createTestMatcher(testPatterns);

  const files: SourceFile[] = [];
  for (const match of matches) {
    const relativePath = toPosix(match);
    if (!keep(relativePath)) continue;

    const absolutePath = join(rootPath, relativePath);
    const extension = extname(relativePath);

    files.push({
      id: relativePath,
      absolutePath,
      relativePath,
      extension,
      language: detectLanguage(extension),
      kind: classifyFile(relativePath, testMatcher),
      sizeBytes: safeSize(absolutePath),
      imports: [],
      tags: [],
    });
  }

  files.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  return files;
}

function safeSize(absolutePath: string): number {
  try {
    return statSync(absolutePath).size;
  } catch {
    return 0;
  }
}
