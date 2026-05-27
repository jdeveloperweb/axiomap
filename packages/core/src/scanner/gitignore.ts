import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ignore from 'ignore';

/** Predicate that returns true when a repo-relative path should be kept. */
export type KeepFilter = (relativePosixPath: string) => boolean;

/**
 * Builds a filter that drops files ignored by the repository's root
 * `.gitignore`. When no `.gitignore` exists, all files are kept.
 */
export function createGitignoreFilter(rootPath: string): KeepFilter {
  const gitignorePath = join(rootPath, '.gitignore');
  if (!existsSync(gitignorePath)) {
    return () => true;
  }

  const ig = ignore().add(readFileSync(gitignorePath, 'utf8'));
  return (relativePosixPath) => {
    // `ignore` rejects empty/absolute paths; guard defensively.
    if (relativePosixPath === '' || relativePosixPath.startsWith('/')) return true;
    return !ig.ignores(relativePosixPath);
  };
}
