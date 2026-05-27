import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

/**
 * A throwaway directory tree on disk, used by integration tests to exercise
 * filesystem-facing code against a real (but disposable) repository layout.
 */
export interface TempRepo {
  /** Absolute path to the root of the temporary repository. */
  readonly root: string;
  /** Absolute path for a repo-relative path. */
  path(relativePath: string): string;
  /** Writes a file, creating parent directories as needed. */
  writeFile(relativePath: string, contents: string): void;
  /** Recursively removes the temporary repository. */
  cleanup(): void;
}

/**
 * Creates a temporary repository pre-populated with the given files.
 *
 * @param files - map of POSIX-style relative paths to file contents.
 */
export function createTempRepo(files: Record<string, string> = {}): TempRepo {
  const root = mkdtempSync(join(tmpdir(), 'axiomap-'));

  const repo: TempRepo = {
    root,
    path: (relativePath) => join(root, relativePath),
    writeFile: (relativePath, contents) => {
      const absolute = join(root, relativePath);
      mkdirSync(dirname(absolute), { recursive: true });
      writeFileSync(absolute, contents, 'utf8');
    },
    cleanup: () => {
      rmSync(root, { recursive: true, force: true });
    },
  };

  for (const [relativePath, contents] of Object.entries(files)) {
    repo.writeFile(relativePath, contents);
  }

  return repo;
}
